# Plan: `entry-solana-1h-bar-dec26` (`u-bryanphan-solana-1h-bar-paper-00ada55c`)

## 1. Objective and Judging Criteria

Author a fresh, strictly causal, deterministic hourly paper-trading bot in erasable TypeScript (`main.ts`, Node 22+, zero dependencies, pure `bigint`, `node main.ts` entrypoint) for make.fun bounty `u-bryanphan-solana-1h-bar-paper-00ada55c` (**"Solana 1H Bar Paper Sprint (Dec 26): Free Entry, Top 10 Paid"**).

Exact judging criteria quoted from `RULES.txt` and `competition.yaml`:

- **Template & Primary Metric**: *"Scored strictly by house template `solana-bars-1h` on `bars-forward-72h` using `net_pnl`. Paper money only; no real funds traded."* *"Ranking: Net PnL (Net PnL (micro-USDC)), higher is better; an entry whose two executions disagree is not ranked"* (`performance.metrics.net_pnl_quote_units`, `sorting: desc`; exact ties go to earlier receipt, then lower entry id).
- **Guardrails**: *"Minimum bar: at least 8 trades and a maximum drawdown of 25% or less; entries that miss it rank below every entry that meets it"* (`min_trades: 8`, `min_distinct_symbols: 0`, `max_drawdown: "0.250000000"`). Only the bot's own `status === 'filled'` orders count toward `trades` (harness `_flatten_*` closes and rejected orders do not).
- **Beat-Buy-and-Hold & House Bots**: *"Beat buy-and-hold: a prize goes only to an entry whose Net PnL is above the buy-and-hold baseline's on the final window (the house enters it on every phase); an entry at or below it keeps its rank, and a place no prize-eligible entry takes refunds to the sponsor"* (`prize_requires_beating_baseline: true`, `house_holds_places: true`).
- **Determinism & Sandbox**: *"Harness: agent-fun/bars-replay/v1 in a sandbox with no network, each entry executed twice; the two action logs must match byte for byte"*. Strictly causal, no clock, no `Math.random()`, no env reads (`env_secrets: false`); limits `cpus: 1`, `memory_mb: 1024`, `pids: 64`, `wall_budget_sec: 1800`, Node `22.23.4`.
- **Market Mechanics**: `10,000` USDC start (`quote_units: "10000000000"`, `quote_scale: 6`), 7 symbols (`FARTCOIN`, `JITOSOL`, `POPCAT`, `RAY`, `SOL`, `WETH`, `WIF`), `1h` bars, `latency_bars: 1`, `fee_bps: 10`, `slippage_bps: 5`, `min_notional_quote_units: "1000000"`, constant-product AMM price impact `(1 + a/D1 + a/D2)`, `max_weight_bps: 2500`, `max_orders_per_bar: 16`, `max_open_positions: 10`, `shorts: false`, `leverage: false`.
- **Practice Cut (`final_entries: 500`)**: *"The final grades the 500 entries the practice board ranks highest, and any entry the grader had not finished with."* Drawn once at deadline; cut entries are never replayed in final or paid.
- **Prizes & Deadlines**: Free entry (`Force_Last`, `max_per_day: 5`, `license: osi`, `repo_created_after_open: true`); 10 paid places sharing `$2.06` USDC (`$0.65 / $0.44 / $0.31 / $0.22 / $0.15 / $0.10 / $0.07 / $0.05 / $0.04 / $0.03`). Opened `2026-12-26T08:28:57Z`; entry deadline `2026-12-28T00:00:00Z` (on-chain entries commit `2026-12-28T00:10:00.000Z`); unseen final window `2026-12-28T00:00:00Z .. 2026-12-31T00:00:00Z` (3 whole UTC days = 72h; gap rule rejects/replaces once if any asset misses `> 2%` of hours). Dev window (`dataset_sha256: aa04a49f...`, 136 bars `2026-10-29T00:00Z..2026-11-03T16:00Z`) is a down window (`buy-and-hold -869.34`, `macd-cci -20.22`, `hold-cash 0`; previous wave H1 `+432.174489` ranked 179/1,644; top `~+3,142` is memorized overfitting and ignored).
- **Transcript Gate Thresholds (`RULES.txt`)**: `transcripts_present`, `transcripts_recorded` (`handed_over_places: none`), `thinking_wellformed` (`max_step_back_sec: 60`), `thinking_in_window` (`clock_skew_sec: 60`, after `2026-12-26T08:28:57Z`), `thinking_committed`, `thinking_reproduces` (`min_reproduced: 0.3` / 30%, entrypoints `main.ts`, `main.py`), `thinking_on_task` (`min_terms: 3` of `hello, batch, orders, bar`), `thinking_turns` (`min_assistant_turns: 5`), `thinking_priced` (`min_priced_share: 1` warning-only, `min_self_reported_usage_share: 0.5`, `max_self_reported_tokens_per_sec: 500`), `thinking_revised` (`min_file_writes: 2`), `thinking_fresh`, `transcripts_run_record`, `thinking_own_work` (`run_min_lines: 3`, `rival_min_lines: 20`, `rival_min_share: 0.1`, `rival_file_min_lines: 20`, `rival_file_share: 0.5`, `remote_min_lines: 100`, `remote_min_share: 0.4`).

---

## 2. Files Created/Touched and Files That Must NOT Be Touched

- **Created/Touched**:
  - This turn (plan mode only): `/home/mika/workspace/vivlos/misc/makefun/entry-solana-1h-bar-dec26/plan.md`.
  - Build phase: `/home/mika/workspace/vivlos/misc/makefun/entry-solana-1h-bar-dec26/main.ts` authored completely fresh (zero dependencies, erasable TypeScript, importing only `./vendor/makefun-bars.ts`, revised across `>= 2` assistant turns for `thinking_revised`). `README.md` stays fixed unless a short non-badge strategy note is added below the badges.
- **Must NOT Be Touched or Committed**:
  - Kit `/home/mika/workspace/vivlos/misc/makefun/u-bryanphan-solana-1h-bar-paper-00ada55c-kit` (**READ ONLY**).
  - Previous entries `/home/mika/workspace/vivlos/misc/makefun/entry-solana-1h-bar-dec25` and `/home/mika/workspace/vivlos/misc/makefun/entry-solana-1h-bar` (**READ ONLY**; never copy byte for byte).
  - `vendor/makefun-bars.ts` (already committed at `d885d4d`, byte-identical to kit `sdk/makefun-bars.ts`, sha256 `9677370b0ab7e759c486a929afc95a11fb0fb32c7ec37053d3ebabd426aec5c8`).
  - `LICENSE`, `.makefun/owner.json`, `.gitignore`, and the three live make.fun badges/links in `README.md`.
  - `out/`, scratch artifacts, `*.tar.gz` bundles, `*.log`, `*.tmp` (never committed).

---

## 3. Strategy Design

Start from the previous wave's winning **H1** architecture — pure `bigint` (`BPS = 10_000n`) cash-default two-tier dip rotation with Tier-1 trailing take-profit, two-stage drawdown brake, and a deterministic trade-count probe floor. Tie-breaks follow `state.hello.symbols` order for byte-identical determinism.

### 3.1 Strictly Causal Features (Updated Every Batch Including Warmup)

Track `fresh = new Set(batch.bars.map(b => b.symbol))`, per-symbol `closes` arrays, and equal-weight 1h basket returns `basketRets` (missing bars append nothing):

- **Per-symbol 24h drawdown (`ddBps`)**: when `closes[sym].length >= MIN_HISTORY_BARS (12)`, `peak = max(last LOOKBACK_BARS = 24 closes)`, `ddBps = ((curr - peak) * BPS) / peak` (`<= 0n`).
- **Rolling basket drawdown (`basketDdBps`)**: equal-weight mean of `ddBps` over fresh ready symbols; require `ddMap.size * 2 >= state.hello.symbols.length` before emitting orders.
- **Realized basket volatility (`basketMadBps`)**: mean `|retBps|` over the last `<= 24` entries in `basketRets`.
- **12h momentum (`mom12hBps`)**: when `closes[sym].length >= 13`, `((c[t] - c[t - 12]) * BPS) / c[t - 12]`, used to select leading symbols for floor probes.

### 3.2 Baseline H1 Rules & Constants

| Area | Baseline H1 Parameters & Rules |
|---|---|
| **Fill tracking** | Assign explicit `state.clientId()` per order; map `pendingBuyTier` (`1 \| 2 \| 4`) & `pendingSellIsStop`. On next batch, reconcile **only** `f.status === 'filled'`: increment `filledTrades`, set `entryMeta` (`entrySeq`, `tier`, `peakVal = held.cost`) on buy, delete `entryMeta` and set `cooldownUntil` on sell, then clear pending maps. |
| **Drawdown brake** | Evaluated first (after warmup check `if (state.warmingUp) return []`). Track `peakEquity` and `brakePeakEquity`; reset `brakePeakEquity = state.equity` on `batch.seq === brakeUntil`. **Hard stop**: drawdown `>= 1500 bps` (`15%`) from `peakEquity` -> liquidate all (`isStop = true`) and stay flat permanently. **Soft brake**: when `batch.seq >= brakeUntil` and drawdown `>= 800 bps` (`8%`) from `brakePeakEquity` -> liquidate all and pause entries for `BRAKE_COOLDOWN_BARS = 12`. |
| **Exits (first)** | For each held symbol in `fresh` (universe order, capped by `max_orders_per_bar = 16`), update `meta.peakVal = max(meta.peakVal, val)` and `age = batch.seq - meta.entrySeq`. **Probes (`tier 4`)**: exit on `-300 bps` stop or `age >= (scoredBar >= 60 ? 2 : 3)`. **Tier 1 / 2**: stop loss `val * BPS <= cost * (BPS - 700n)`; TP: Tier 1 trailing armed at `peakVal >= cost * 1.035` (`TAKE_PROFIT_BPS = 350n`) and exit on `100 bps` giveback (`val * BPS <= peakVal * 9900n`), Tier 2 fixed `+150 bps`; time stop `MAX_HOLD_BARS = 18` (T1) / `12` (T2). If `batch.seq < brakeUntil`, return exits only. |
| **Entry tiers** | **Tier 1**: `basketDdBps <= -350n`, symbol `ddBps <= -500n`, `MAX_POSITIONS = 4`, `FULL_WEIGHT_BPS = 2450n` (50 bps buffer under `2500`). **Tier 2**: `basketMadBps < 40n` & `basketDdBps <= -125n`, symbol `ddBps <= -200n`, `T2_MAX_POSITIONS = 2`, `T2_WEIGHT_BPS = 600n`. Rank eligible (fresh, unheld, non-selling, cooldown expired) symbols ascending by `ddBps` (deepest washout first). |
| **Sizing & caps** | `MAX_NEW_BUYS_PER_BAR = 2`, `freeSlots = min(tierMaxPos, caps.max_open_positions) - positions.size`, `slice = min(weightBps * equity / BPS, state.weightRoom(sym), cashLeft)`, skip if `slice < max(100n * equity / BPS, min_notional_quote_units)` or `state.impactBps(sym, slice) > 75n`. Always enforce `orders.length < caps.max_orders_per_bar (16)`. Slippage caps: `BUY_MAX_SLIPPAGE_BPS = 200`, `SELL_MAX_SLIPPAGE_BPS = 300`. |
| **Rotation** | When Tier 1 active, `bought === 0`, `orders.length === 0`, candidates exist, and slots/cash are full: emit 1 non-stop sell for the shallowest held non-T1 position, else the shallowest held T1 position with `age >= 2` and `held.ddBps - bestCand.ddBps >= 300n` (`ROTATE_SPREAD_BPS`). |
| **Cooldowns** | `STOP_COOLDOWN_BARS = 6` after stop-loss/brake sells; `EXIT_COOLDOWN_BARS = 2` after TP, time-stop, or rotation sells. |
| **Trade floor** | `scoredBar = batch.seq - state.warmupBars`. For `36 <= scoredBar <= 66`, if `orders.length === 0` and `filledTrades < 8`, enforce stepped targets (`2 / 4 / 6 / 8` at bars `36 / 44 / 52 / 60`) against `filledTrades + openProbes`: open up to `min(2, ceil(deficit/2), freeSlots)` `tier 4` probes sized at `PROBE_WEIGHT_BPS = 150n` (`1.5%` equity, `< $0.30` total 4-probe fee cost), ranked by highest `mom12hBps` then deepest `ddBps`. Fires `0` times on dev. |

### 3.3 Exposure Posture and the Beat-Buy-and-Hold + Practice-Cut Trade-Off

This contest imposes a dual hurdle: **(1)** finish inside the **top 500** on the `-8.69%` dev window (practice cut) to even reach final, and **(2)** finish **top 10 of 500** (~top 2%) while beating buy-and-hold on the unseen 72h final window. Always-long or low-threshold trend bots bleed on dev (risking the 500 cut) and get whipsawed on bear dead-cat bounces, while a high-threshold breakout overlay (`mom12 >= +3.5%`) never fires on dev (unverifiable on real bars) and risks `< 8` trades if all 4 slots stay full through flatten. Cash-default dip-rotation with trailing TP is therefore the defensible posture: it easily clears the practice cut (H1 ranked 179/1,644), strongly outperforms buy-and-hold across down, crash, sideways, and choppy windows, guarantees `>= 8` trades via probes, and captures V-shaped dip-then-rally rebounds.

### 3.4 Three Concrete Single-Change Hypotheses to Test on Top of H1

Read-only analysis of H1's 18 dev round trips shows Tier 1 earned `+456.68` USDC (10W/2L, 83% win rate) while Tier 2 lost `-24.51` USDC (2W/4L) by entering early into slow bleeds. We reject tightening `ROTATE_SPREAD_BPS` to `200n` (lifts dev via 1 trade while lowering rolling-72h average — overfit) and test at most **three** principled single-change hypotheses against fresh H1:

1. **V1 — Disable Tier 2 (Tier-1 Dip-Rotation + Probe Floor Only)** *(1 rule removal)*: Remove Tier-2 small-dip entries (`T2` pre-dated the probe floor and has negative expectancy on dev). Simplifies the bot, cuts 10 noise trades (`34 -> 24`), and projects dev Net PnL `~+450.7` (`+18.5` USDC) and `net_pnl_2x_fees ~+389.5` (`+25.8` USDC) at the same `3.9%` max DD and `>= 8` rolling-72h trades.
2. **V2 — Extend Tier-1 Time Stop While Trailing TP Is Armed (`18 -> 36` bars when armed)** *(1 exit-rule change)*: When `meta.tier === 1` and `meta.peakVal * BPS >= held.cost * (BPS + TAKE_PROFIT_BPS)`, allow up to `36` bars so an already-profitable (`>= +2.5%` floor) trailing winner is not cut off at bar 18 during a V-shaped dip-then-rally. Preserves H1's dev score (`+432.17`) and `3.9%` DD verbatim while turning sharp V-rally PnL from trailing B&H to beating B&H cleanly.
3. **V3 — Tighter Permanent Drawdown Stop (`HARD_DD_STOP_BPS: 1500n -> 1200n`)** *(1 parameter change)*: Trim the permanent crash kill switch from `-15%` to `-12%` (3x dev max DD), preserving dev identically while cutting synthetic `-25%` crash/bull-trap losses by `~+$300` and widening margin under the `25%` guardrail.

**Decision rule**: Grade fresh H1 first on Docker, then evaluate V1, V2, V3 individually. Adopt V1 only if Docker dev Net PnL and `net_pnl_2x_fees` both clearly beat H1 with clean guardrails; adopt V2/V3 only if dev score, 2x-fee score, and determinism show zero regression (combining only components that pass individually). If no variant clearly improves on H1, **ship H1 fresh** with zero hesitation.

---

## 4. Ordered Runnable Steps

1. **Confirm clean repo, branch `entry-solana-dec26`, and untouched vendor SDK** (note scaffold `d885d4d` is currently on local `master` matching `origin/entry-solana-dec26`; ensure local branch `entry-solana-dec26` is checked out at `d885d4d` before committing):
   ```sh
   cd /home/mika/workspace/vivlos/misc/makefun/entry-solana-1h-bar-dec26 \
     && git status --short \
     && git checkout -B entry-solana-dec26 origin/entry-solana-dec26 \
     && cmp -s vendor/makefun-bars.ts ../u-bryanphan-solana-1h-bar-paper-00ada55c-kit/sdk/makefun-bars.ts && echo "VENDOR_OK"
   ```
2. **Author `main.ts` fresh (H1 baseline)** at `/home/mika/workspace/vivlos/misc/makefun/entry-solana-1h-bar-dec26/main.ts` (single file, zero deps, erasable TypeScript, Node 22+, pure `bigint`, `node main.ts` entrypoint).
3. **Grade H1 twice on Docker (determinism + guardrails) and commit**:
   ```sh
   cd /home/mika/workspace/vivlos/misc/makefun/u-bryanphan-solana-1h-bar-paper-00ada55c-kit \
     && node cli/makefun.mjs grade-local --kit . --bot ../entry-solana-1h-bar-dec26 --driver docker --worktree \
     && node cli/makefun.mjs grade-local --kit . --bot ../entry-solana-1h-bar-dec26 --driver docker --worktree
   ```
   Verify `status finished`, identical `result_sha256`, `trades >= 8`, `max_drawdown <= 0.25`, `0` unexpected rejections, and dev Net PnL `~+432.17` USDC, then commit:
   ```sh
   cd /home/mika/workspace/vivlos/misc/makefun/entry-solana-1h-bar-dec26 \
     && git add main.ts && git commit -m "feat: implement fresh H1 two-tier dip rotation with trailing TP and probe floor"
   ```
4. **Test V1, V2, and V3 one at a time across separate edits** (satisfying `thinking_revised >= 2`):
   - Edit `main.ts` for **V1** -> run `grade-local --kit . --bot ../entry-solana-1h-bar-dec26 --driver docker --worktree` -> record `net_pnl`, `net_pnl_2x_fees`, `trades`, `max_drawdown`, `rejected`, `result_sha256`.
   - Test **V2** and **V3** independently the same way (and combination only if each passes the Section 3.4 rule).
   - Commit the selected final `main.ts` to `entry-solana-dec26`:
     ```sh
     cd /home/mika/workspace/vivlos/misc/makefun/entry-solana-1h-bar-dec26 \
       && git add main.ts && git commit -m "feat: finalize strategy variant after dev evaluation"
     ```
5. **Run committed-HEAD Docker determinism verification (twice) and pre-submit check**:
   ```sh
   cd /home/mika/workspace/vivlos/misc/makefun/u-bryanphan-solana-1h-bar-paper-00ada55c-kit \
     && node cli/makefun.mjs grade-local --kit . --bot ../entry-solana-1h-bar-dec26 --driver docker \
     && node cli/makefun.mjs grade-local --kit . --bot ../entry-solana-1h-bar-dec26 --driver docker \
     && git -C ../entry-solana-1h-bar-dec26 status --short
   ```
   Bundle transcripts outside the repo (e.g. `/tmp/dec26-transcripts.tar.gz`) and run:
   ```sh
   cd /home/mika/workspace/vivlos/misc/makefun/u-bryanphan-solana-1h-bar-paper-00ada55c-kit \
     && node cli/makefun.mjs check --kit . --repo ../entry-solana-1h-bar-dec26 --transcripts /tmp/dec26-transcripts.tar.gz
   ```

---

## 5. Definition of Done

Every criterion below must pass on the committed `HEAD` of `entry-solana-dec26`:

- **Dual Docker Grader**: `cd /home/mika/workspace/vivlos/misc/makefun/u-bryanphan-solana-1h-bar-paper-00ada55c-kit && node cli/makefun.mjs grade-local --kit . --bot ../entry-solana-1h-bar-dec26 --driver docker` succeeds twice with **byte-identical `result_sha256`**.
- **Score & Guardrails**: dev `net_pnl > 0` and **`>= +350.00` USDC** (benchmark: previous winner's `+432.17` USDC; prefer `>= +432.17` unless a variant wins clearly on both 1x and 2x fees/robustness), `trades >= 8`, `max_drawdown <= 0.25` (target `<= 0.10`, expected `~0.039`), `0` protocol violations, `0` unexpected rejected orders.
- **Clean Repo & Pre-Submit Check**: `git -C /home/mika/workspace/vivlos/misc/makefun/entry-solana-1h-bar-dec26 status --short` is empty; `cmp -s vendor/makefun-bars.ts ../u-bryanphan-solana-1h-bar-paper-00ada55c-kit/sdk/makefun-bars.ts` exits `0`; `node cli/makefun.mjs check --kit . --repo ../entry-solana-1h-bar-dec26 --transcripts <file>` exits `0`.

---

## 6. Risks and Fallbacks

1. **Overfitting the 136-bar Dev Window**: Testing at most three structural single-change variants (`V1`, `V2`, `V3`) and rejecting single-trade tweaks (`ROTATE_SPREAD = 200n`, memorized `+3,142` top) prevents curve-fitting. Fallback: ship fresh H1 unchanged.
2. **Guardrail Miss (`trades < 8` or `max_drawdown > 0.25`)**: Any variant that approaches `trades < 8` on 72h slices or raises drawdown is discarded immediately in favor of verified H1 parameters (`350/500`, `TP 350` trail `100`, `SL 700`, `MAX_HOLD 18`, brakes `800/1500`) plus the deterministic probe floor.
3. **Missing Bars or Thin-Holiday Price Gaps (`Dec 28–31`)**: All features and orders gate on `fresh` bars and `ddMap.size * 2 >= symbols.length`; rejected sells stay in `state.positions` and retry on the next fresh bar; bar-indexed counters (`batch.seq - state.warmupBars`) handle gap-rule replacement windows seamlessly. If dev shows unexpected `max_slippage` rejections, widen caps from `200/300` to `250/400`.
4. **Unseen Final Window Is a Straight-Up Rally**: A cash-default dip-rotation bot gives up upside in a monotonic straight-up rally (finishing near `0%` with `8` probe trades and earning `$0` under beat-buy-and-hold). This trade-off is acceptable because clearing the 500-entry practice cut on a `-8.69%` dev window and placing top 10 of 500 in final rewards clean regime specialization over a half-invested hybrid that misses top 10 in every regime, while V2 extends armed trailing winners to beat buy-and-hold on V-shaped dip-then-rally windows.
