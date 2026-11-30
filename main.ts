// Dip-buy bot for btc-race-24h-20261130-0200 — CBBTC vs USDC, 1-minute bars.
//
// Idea: BTC mean-reverts after sharp intraday dips. Buy the dip only once the
// tape already turns back up (two rising closes), then let the trade run with
// a trailing stop instead of selling on the first bounce: every entry uses
// the trend exit — 2% trailing stop off the peak since entry, +3% target,
// -1.5% hard stop. One position at a time, full cash, 60 bars of rest after
// every sale so the bot cannot churn on the same dip.
//
// Fully deterministic: integer (bigint) math on the bars only — no wall
// clock, no randomness, no network — so the two graded runs agree exactly.

import { runBars } from './vendor/makefun-bars.ts';
import type { BarsState, Batch, OrderInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';

// --- strategy constants (all ratios are exact bigint fractions) -------------
const WINDOW = 60; // trailing-high lookback, in bars
const REST_BARS = 60; // bars to sit out after a sale
const SLIPPAGE_BPS = 100; // max slippage on every order

// Buy when close is at least 1.2% under the trailing 60-bar high:
//   close / high <= 988 / 1000
const DIP_TOP = 988n;
const DIP_BOTTOM = 1000n;

// Trend exit, applied to every entry:
//   trailing stop: close <= peak * 980 / 1000   (-2.0% off the peak)
//   profit target: close >= entry * 1030 / 1000 (+3.0%)
//   hard stop:     close <= entry * 985 / 1000  (-1.5%)
const TRAIL_TOP = 980n;
const TARGET_TOP = 1030n;
const STOP_TOP = 985n;
const RATIO_BASE = 1000n;

// --- rolling close history ---------------------------------------------------
const closes: bigint[] = [];
const KEEP = 90; // keep a little more than the window, for the uptick check

function remember(close: bigint): void {
  closes.push(close);
  if (closes.length > KEEP) closes.shift();
}

/** Highest close of the last WINDOW bars (the current bar included). */
function trailingHigh(): bigint {
  let high = 0n;
  for (let i = closes.length - WINDOW; i < closes.length; i++) {
    if (closes[i] > high) high = closes[i];
  }
  return high;
}

/** Two rising closes in a row: close > previous > the one before. */
function turningUp(): boolean {
  const n = closes.length;
  return closes[n - 1] > closes[n - 2] && closes[n - 2] > closes[n - 3];
}

// --- open-trade state ---------------------------------------------------------
let entryPrice: bigint | null = null; // close the entry was decided on
let peakPrice: bigint | null = null; // highest close since entry
let barsSinceSale = REST_BARS; // start rested: the first dip may be bought

/** Why the open trade should close now, or null to keep holding. */
function exitReason(close: bigint): string | null {
  if (entryPrice === null || peakPrice === null) return null;
  if (close > peakPrice) peakPrice = close;
  if (close * RATIO_BASE <= peakPrice * TRAIL_TOP) return 'trail-stop';
  if (close * RATIO_BASE >= entryPrice * TARGET_TOP) return 'target';
  if (close * RATIO_BASE <= entryPrice * STOP_TOP) return 'hard-stop';
  return null;
}

/** Every buy condition at once: dipped off the high, tape turning up, rested. */
function dipBuySignal(close: bigint): boolean {
  const high = trailingHigh();
  const dipped = close * DIP_BOTTOM <= high * DIP_TOP;
  return dipped && turningUp() && barsSinceSale >= REST_BARS;
}

function buyOrder(state: BarsState): OrderInput[] {
  if (state.cash <= 0n) return [];
  return [
    {
      side: 'buy',
      symbol: SYMBOL,
      notional_quote_units: state.cash,
      max_slippage_bps: SLIPPAGE_BPS,
    },
  ];
}

function sellOrder(state: BarsState): OrderInput[] {
  const held = state.positions.get(SYMBOL);
  if (held === undefined || held.qty <= 0n) return [];
  return [
    {
      side: 'sell',
      symbol: SYMBOL,
      qty: held.qty,
      max_slippage_bps: SLIPPAGE_BPS,
    },
  ];
}

await runBars({
  onBatch(state: BarsState, _batch: Batch): OrderInput[] {
    if (state.warmingUp) return [];
    const close = state.close(SYMBOL);
    if (close === null) return [];

    barsSinceSale += 1;
    remember(close);
    if (closes.length < WINDOW) return [];

    const held = state.positions.get(SYMBOL);
    const inTrade = held !== undefined && held.qty > 0n;

    if (inTrade) {
      if (exitReason(close) !== null) {
        entryPrice = null;
        peakPrice = null;
        barsSinceSale = 0;
        return sellOrder(state);
      }
      return [];
    }

    if (dipBuySignal(close)) {
      entryPrice = close;
      peakPrice = close;
      return buyOrder(state);
    }
    return [];
  },

  onDone(state: BarsState): void {
    // Diagnostics only (stderr, never stdout): the replies stay clean.
    console.error(
      `done: equity=${state.equity} cash=${state.cash} bars=${closes.length}`,
    );
  },
});
