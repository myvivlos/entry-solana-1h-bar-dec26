import { BPS, runBars, type BarsState, type Batch, type OrderInput } from './vendor/makefun-bars.ts';

/**
 * Two-tier dip-rotation paper trader with Tier-1 trailing take-profit,
 * a two-stage portfolio drawdown brake, and a deterministic probe floor
 * guaranteeing >= 8 filled trades over 72-hour windows.
 */
const CFG = {
  minHistoryBars: 12,
  lookbackBars: 24,
  t1BasketDdBps: 350n,
  t1SymbolDdBps: 500n,
  lowVolMadBps: 40n,
  t2BasketDdBps: 125n,
  t2SymbolDdBps: 200n,
  t1MaxPositions: 4,
  t2MaxPositions: 2,
  maxNewBuysPerBar: 2,
  t1WeightBps: 2450n,
  t2WeightBps: 600n,
  minSliceBps: 100n,
  maxEntryImpactBps: 75n,
  t1TakeProfitArmBps: 350n,
  t1TrailGivebackBps: 100n,
  t2TakeProfitBps: 150n,
  stopLossBps: 700n,
  t1MaxHoldBars: 18,
  t2MaxHoldBars: 12,
  softBrakeDdBps: 800n,
  hardStopDdBps: 1500n,
  brakeCooldownBars: 12,
  stopCooldownBars: 6,
  exitCooldownBars: 2,
  minRotateHoldBars: 2,
  rotateSpreadBps: 300n,
  buyMaxSlippageBps: 200,
  sellMaxSlippageBps: 300,
  probeStartBar: 36,
  probeEndBar: 66,
  probeWeightBps: 150n,
  probeHoldBars: 3,
  probeLateHoldBars: 2,
  probeStopLossBps: 300n,
  minTradesFloor: 8,
} as const;

type EntryTier = 1 | 2 | 4;

interface PositionMeta {
  entrySeq: number;
  tier: EntryTier;
  peakValue: bigint;
}

interface FeaturesSnapshot {
  ddBySym: Map<string, bigint>;
  mom12BySym: Map<string, bigint>;
  basketDdBps: bigint;
  basketMadBps: bigint;
}

function clampMin(a: bigint, b: bigint): bigint {
  return a < b ? a : b;
}

function clampMax(a: bigint, b: bigint): bigint {
  return a > b ? a : b;
}

function absBigint(v: bigint): bigint {
  return v < 0n ? -v : v;
}

class DipRotationEngine {
  readonly #closeHistory = new Map<string, bigint[]>();
  readonly #basketReturns: bigint[] = [];
  readonly #pendingBuys = new Map<string, EntryTier>();
  readonly #pendingStopSells = new Map<string, boolean>();
  readonly #openMeta = new Map<string, PositionMeta>();
  readonly #cooldownUntil = new Map<string, number>();

  #peakEquity = 0n;
  #brakePeakEquity = 0n;
  #brakeUntilSeq = -1;
  #hardStopped = false;
  #filledTradeCount = 0;

  onHello(state: BarsState): void {
    this.#peakEquity = state.equity;
    this.#brakePeakEquity = state.equity;
  }

  onBatch(state: BarsState, batch: Batch): OrderInput[] {
    this.#syncFills(state, batch);
    const freshSymbols = this.#recordBars(batch);
    if (state.warmingUp) return [];

    this.#peakEquity = clampMax(this.#peakEquity, state.equity);
    this.#brakePeakEquity = clampMax(this.#brakePeakEquity, state.equity);
    if (batch.seq === this.#brakeUntilSeq) this.#brakePeakEquity = state.equity;
    if (this.#hardStopped) return [];

    const brakeOrders = this.#evaluateDrawdownBrake(state, batch.seq);
    if (brakeOrders !== null) return brakeOrders;

    const features = this.#extractFeatures(state, freshSymbols);
    if (features.ddBySym.size * 2 < state.hello.symbols.length) return [];

    const orders: OrderInput[] = [];
    const exiting = this.#evaluateExits(state, batch.seq, freshSymbols, orders);
    if (batch.seq < this.#brakeUntilSeq) return orders;

    const minSlice = clampMax(
      (CFG.minSliceBps * state.equity) / BPS,
      BigInt(state.hello.fees.min_notional_quote_units),
    );
    const activeTier = this.#selectEntryTier(features);

    if (activeTier !== 0) {
      this.#evaluateEntriesAndRotation(
        state,
        batch.seq,
        freshSymbols,
        features.ddBySym,
        exiting,
        orders,
        activeTier,
        minSlice,
      );
    }

    this.#evaluateProbeFloor(state, batch.seq, freshSymbols, features, orders, minSlice);
    return orders;
  }

  #syncFills(state: BarsState, batch: Batch): void {
    for (const fill of batch.fills) {
      if (fill.status !== 'filled') continue;
      this.#filledTradeCount++;
      if (fill.side === 'buy') {
        const held = state.positions.get(fill.symbol);
        const tier = this.#pendingBuys.get(fill.client_id) ?? 1;
        this.#openMeta.set(fill.symbol, {
          entrySeq: batch.seq,
          tier,
          peakValue: held?.cost ?? 0n,
        });
      } else {
        if (!state.positions.has(fill.symbol)) this.#openMeta.delete(fill.symbol);
        const isStop = this.#pendingStopSells.get(fill.client_id) ?? false;
        const cd = isStop ? CFG.stopCooldownBars : CFG.exitCooldownBars;
        this.#cooldownUntil.set(fill.symbol, batch.seq + cd);
      }
    }
    this.#pendingBuys.clear();
    this.#pendingStopSells.clear();
  }

  #recordBars(batch: Batch): Set<string> {
    const fresh = new Set<string>();
    let retSum = 0n;
    let retCount = 0;

    for (const bar of batch.bars) {
      fresh.add(bar.symbol);
      let history = this.#closeHistory.get(bar.symbol);
      if (history === undefined) {
        history = [];
        this.#closeHistory.set(bar.symbol, history);
      }
      const close = BigInt(bar.c);
      if (history.length > 0) {
        const prev = history[history.length - 1]!;
        if (prev > 0n) {
          retSum += ((close - prev) * BPS) / prev;
          retCount++;
        }
      }
      history.push(close);
    }

    if (retCount > 0) {
      this.#basketReturns.push(retSum / BigInt(retCount));
    }
    return fresh;
  }

  #evaluateDrawdownBrake(state: BarsState, seq: number): OrderInput[] | null {
    if (
      this.#peakEquity > 0n &&
      (this.#peakEquity - state.equity) * BPS >= CFG.hardStopDdBps * this.#peakEquity
    ) {
      this.#hardStopped = true;
      return this.#liquidateAll(state);
    }

    if (
      seq >= this.#brakeUntilSeq &&
      this.#brakePeakEquity > 0n &&
      (this.#brakePeakEquity - state.equity) * BPS >= CFG.softBrakeDdBps * this.#brakePeakEquity
    ) {
      this.#brakeUntilSeq = seq + CFG.brakeCooldownBars;
      return this.#liquidateAll(state);
    }

    return null;
  }

  #liquidateAll(state: BarsState): OrderInput[] {
    const orders: OrderInput[] = [];
    for (const symInfo of state.hello.symbols) {
      if (orders.length >= state.hello.caps.max_orders_per_bar) break;
      const held = state.positions.get(symInfo.symbol);
      if (held !== undefined && held.qty > 0n) {
        this.#queueSell(state, orders, symInfo.symbol, held.qty, true);
      }
    }
    return orders;
  }

  #extractFeatures(state: BarsState, freshSymbols: Set<string>): FeaturesSnapshot {
    const ddBySym = new Map<string, bigint>();
    const mom12BySym = new Map<string, bigint>();
    let ddTotal = 0n;

    for (const symInfo of state.hello.symbols) {
      const sym = symInfo.symbol;
      if (!freshSymbols.has(sym)) continue;
      const history = this.#closeHistory.get(sym);
      if (history === undefined) continue;

      if (history.length >= CFG.minHistoryBars) {
        const start = Math.max(0, history.length - CFG.lookbackBars);
        let peak = 0n;
        for (let i = start; i < history.length; i++) {
          if (history[i]! > peak) peak = history[i]!;
        }
        const curr = history[history.length - 1]!;
        if (peak > 0n) {
          const ddBps = ((curr - peak) * BPS) / peak;
          ddBySym.set(sym, ddBps);
          ddTotal += ddBps;
        }
      }

      if (history.length >= 13) {
        const base = history[history.length - 13]!;
        if (base > 0n) {
          mom12BySym.set(sym, ((history[history.length - 1]! - base) * BPS) / base);
        }
      }
    }

    const madStart = Math.max(0, this.#basketReturns.length - CFG.lookbackBars);
    const madCount = this.#basketReturns.length - madStart;
    let madSum = 0n;
    for (let i = madStart; i < this.#basketReturns.length; i++) {
      madSum += absBigint(this.#basketReturns[i]!);
    }

    return {
      ddBySym,
      mom12BySym,
      basketDdBps: ddBySym.size > 0 ? ddTotal / BigInt(ddBySym.size) : 0n,
      basketMadBps: madCount > 0 ? madSum / BigInt(madCount) : 0n,
    };
  }

  #evaluateExits(
    state: BarsState,
    seq: number,
    freshSymbols: Set<string>,
    orders: OrderInput[],
  ): Set<string> {
    const exiting = new Set<string>();
    const scoredBar = seq - state.warmupBars;

    for (const symInfo of state.hello.symbols) {
      if (orders.length >= state.hello.caps.max_orders_per_bar) break;
      const sym = symInfo.symbol;
      const held = state.positions.get(sym);
      if (held === undefined || held.qty <= 0n || !freshSymbols.has(sym)) continue;

      const meta = this.#openMeta.get(sym) ?? { entrySeq: seq, tier: 1 as EntryTier, peakValue: held.cost };
      const val = state.value(sym, held.qty);
      if (val > meta.peakValue) meta.peakValue = val;
      this.#openMeta.set(sym, meta);

      const holdAge = seq - meta.entrySeq;
      if (meta.tier === 4) {
        const isStop = val * BPS <= held.cost * (BPS - CFG.probeStopLossBps);
        const maxProbeHold = scoredBar >= 60 ? CFG.probeLateHoldBars : CFG.probeHoldBars;
        if (isStop || holdAge >= maxProbeHold) {
          this.#queueSell(state, orders, sym, held.qty, isStop);
          exiting.add(sym);
        }
        continue;
      }

      const isStop = val * BPS <= held.cost * (BPS - CFG.stopLossBps);
      const isTp = meta.tier === 1
        ? meta.peakValue * BPS >= held.cost * (BPS + CFG.t1TakeProfitArmBps)
          && val * BPS <= meta.peakValue * (BPS - CFG.t1TrailGivebackBps)
        : val * BPS >= held.cost * (BPS + CFG.t2TakeProfitBps);
      const maxHold = meta.tier === 1 ? CFG.t1MaxHoldBars : CFG.t2MaxHoldBars;

      if (isStop || isTp || holdAge >= maxHold) {
        this.#queueSell(state, orders, sym, held.qty, isStop);
        exiting.add(sym);
      }
    }
    return exiting;
  }

  #selectEntryTier(features: FeaturesSnapshot): 0 | 1 | 2 {
    if (features.basketDdBps <= -CFG.t1BasketDdBps) return 1;
    if (
      features.basketMadBps < CFG.lowVolMadBps &&
      features.basketDdBps <= -CFG.t2BasketDdBps
    ) {
      return 2;
    }
    return 0;
  }

  #evaluateEntriesAndRotation(
    state: BarsState,
    seq: number,
    freshSymbols: Set<string>,
    ddBySym: Map<string, bigint>,
    exiting: Set<string>,
    orders: OrderInput[],
    tier: 1 | 2,
    minSlice: bigint,
  ): void {
    const symThresh = tier === 1 ? CFG.t1SymbolDdBps : CFG.t2SymbolDdBps;
    const candidates: { sym: string; ddBps: bigint }[] = [];

    for (const symInfo of state.hello.symbols) {
      const sym = symInfo.symbol;
      if (!freshSymbols.has(sym) || state.positions.has(sym) || exiting.has(sym)) continue;
      if ((this.#cooldownUntil.get(sym) ?? -1) > seq) continue;
      const ddBps = ddBySym.get(sym);
      if (ddBps !== undefined && ddBps <= -symThresh) {
        candidates.push({ sym, ddBps });
      }
    }

    candidates.sort((a, b) => (a.ddBps < b.ddBps ? -1 : a.ddBps > b.ddBps ? 1 : 0));

    const maxSlots = Math.min(
      tier === 1 ? CFG.t1MaxPositions : CFG.t2MaxPositions,
      state.hello.caps.max_open_positions,
    );
    const freeSlots = maxSlots - state.positions.size;
    const targetWeightBps = tier === 1 ? CFG.t1WeightBps : CFG.t2WeightBps;

    let cashLeft = state.cash;
    let bought = 0;

    for (const cand of candidates) {
      if (
        bought >= CFG.maxNewBuysPerBar ||
        bought >= freeSlots ||
        orders.length >= state.hello.caps.max_orders_per_bar
      ) {
        break;
      }
      const slice = clampMin(
        (targetWeightBps * state.equity) / BPS,
        clampMin(state.weightRoom(cand.sym), cashLeft),
      );
      if (slice < minSlice) continue;
      const impact = state.impactBps(cand.sym, slice);
      if (impact === null || impact > CFG.maxEntryImpactBps) continue;

      this.#queueBuy(state, orders, cand.sym, slice, tier);
      cashLeft -= slice;
      bought++;
    }

    if (
      tier === 1 &&
      bought === 0 &&
      orders.length === 0 &&
      candidates.length > 0 &&
      state.positions.size > 0 &&
      (freeSlots <= 0 || cashLeft < minSlice)
    ) {
      this.#tryRotate(state, seq, freshSymbols, ddBySym, orders, candidates[0]!);
    }
  }

  #tryRotate(
    state: BarsState,
    seq: number,
    freshSymbols: Set<string>,
    ddBySym: Map<string, bigint>,
    orders: OrderInput[],
    bestCandidate: { sym: string; ddBps: bigint },
  ): void {
    let shallowestOther: { sym: string; qty: bigint; ddBps: bigint } | null = null;
    let shallowestT1: { sym: string; qty: bigint; ddBps: bigint } | null = null;

    for (const symInfo of state.hello.symbols) {
      const sym = symInfo.symbol;
      const held = state.positions.get(sym);
      if (held === undefined || held.qty <= 0n || !freshSymbols.has(sym)) continue;
      const ddBps = ddBySym.get(sym);
      if (ddBps === undefined) continue;
      const meta = this.#openMeta.get(sym);
      if (meta === undefined) continue;

      if (meta.tier !== 1) {
        if (shallowestOther === null || ddBps > shallowestOther.ddBps) {
          shallowestOther = { sym, qty: held.qty, ddBps };
        }
      } else if (
        seq - meta.entrySeq >= CFG.minRotateHoldBars &&
        ddBps - bestCandidate.ddBps >= CFG.rotateSpreadBps
      ) {
        if (shallowestT1 === null || ddBps > shallowestT1.ddBps) {
          shallowestT1 = { sym, qty: held.qty, ddBps };
        }
      }
    }

    const victim = shallowestOther ?? shallowestT1;
    if (victim !== null) {
      this.#queueSell(state, orders, victim.sym, victim.qty, false);
    }
  }

  #evaluateProbeFloor(
    state: BarsState,
    seq: number,
    freshSymbols: Set<string>,
    features: FeaturesSnapshot,
    orders: OrderInput[],
    minSlice: bigint,
  ): void {
    const scoredBar = seq - state.warmupBars;
    if (
      orders.length > 0 ||
      this.#filledTradeCount >= CFG.minTradesFloor ||
      scoredBar < CFG.probeStartBar ||
      scoredBar > CFG.probeEndBar
    ) {
      return;
    }

    let openProbes = 0;
    for (const [sym, meta] of this.#openMeta) {
      if (meta.tier === 4 && state.positions.has(sym)) openProbes++;
    }

    const target = scoredBar >= 60 ? 8 : scoredBar >= 52 ? 6 : scoredBar >= 44 ? 4 : 2;
    if (this.#filledTradeCount + openProbes >= target) return;

    const slotsLeft =
      Math.min(CFG.t1MaxPositions, state.hello.caps.max_open_positions) - state.positions.size;
    const needed = Math.min(
      2,
      Math.ceil((target - this.#filledTradeCount - openProbes) / 2),
      slotsLeft,
      state.hello.caps.max_orders_per_bar - orders.length,
    );
    if (needed <= 0) return;

    const candidates: { sym: string; mom12: bigint | null; ddBps: bigint }[] = [];
    for (const symInfo of state.hello.symbols) {
      const sym = symInfo.symbol;
      if (!freshSymbols.has(sym) || state.positions.has(sym)) continue;
      if ((this.#cooldownUntil.get(sym) ?? -1) > seq) continue;
      const ddBps = features.ddBySym.get(sym);
      if (ddBps !== undefined) {
        candidates.push({ sym, mom12: features.mom12BySym.get(sym) ?? null, ddBps });
      }
    }

    candidates.sort((a, b) => {
      if (a.mom12 !== null && b.mom12 !== null && a.mom12 !== b.mom12) {
        return a.mom12 > b.mom12 ? -1 : 1;
      }
      if ((a.mom12 === null) !== (b.mom12 === null)) {
        return a.mom12 !== null ? -1 : 1;
      }
      return a.ddBps < b.ddBps ? -1 : a.ddBps > b.ddBps ? 1 : 0;
    });

    let cashLeft = state.cash;
    let bought = 0;
    for (const cand of candidates) {
      if (bought >= needed) break;
      const slice = clampMin(
        (CFG.probeWeightBps * state.equity) / BPS,
        clampMin(state.weightRoom(cand.sym), cashLeft),
      );
      if (slice < minSlice) continue;
      const impact = state.impactBps(cand.sym, slice);
      if (impact === null || impact > CFG.maxEntryImpactBps) continue;

      this.#queueBuy(state, orders, cand.sym, slice, 4);
      cashLeft -= slice;
      bought++;
    }
  }

  #queueBuy(
    state: BarsState,
    orders: OrderInput[],
    symbol: string,
    slice: bigint,
    tier: EntryTier,
  ): void {
    const client_id = state.clientId();
    this.#pendingBuys.set(client_id, tier);
    orders.push({
      side: 'buy',
      client_id,
      symbol,
      notional_quote_units: slice,
      max_slippage_bps: CFG.buyMaxSlippageBps,
    });
  }

  #queueSell(
    state: BarsState,
    orders: OrderInput[],
    symbol: string,
    qty: bigint,
    isStop: boolean,
  ): void {
    const client_id = state.clientId();
    this.#pendingStopSells.set(client_id, isStop);
    orders.push({
      side: 'sell',
      client_id,
      symbol,
      qty,
      max_slippage_bps: CFG.sellMaxSlippageBps,
    });
  }
}

const engine = new DipRotationEngine();

await runBars({
  onHello(state) {
    engine.onHello(state);
  },
  onBatch(state, batch) {
    return engine.onBatch(state, batch);
  },
});
