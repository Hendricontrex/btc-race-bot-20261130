# btc-race-bot-20261130

[![make.fun · btc-race-24h-20261130-0200](https://make.fun/badge/btc-race-24h-20261130-0200.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![rank](https://make.fun/badge/btc-race-24h-20261130-0200/Hendricontrex/btc-race-bot-20261130/rank.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![reward](https://make.fun/badge/btc-race-24h-20261130-0200/Hendricontrex/btc-race-bot-20261130/reward.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)

A dip-buy bot for make.fun's `btc-race-24h-20261130-0200`: it trades Coinbase
Wrapped BTC (cbBTC) against USDC on 1-minute on-chain bars, starting from
1,000 USDC of paper money.

## Strategy

- **Entry:** buy with all cash when the close dips at least 1.2% under the
  trailing 60-bar high **and** the tape already turns back up (close >
  previous close > the one before). One position at a time, and 60 bars of
  rest after every sale.
- **Exit (trend exit on every entry):** sell everything on a 2.0% trailing
  stop off the peak since entry, on a +3.0% profit target, or on a −1.5%
  hard stop. No sale on recovery to the high — the trade is allowed to run.
- **Costs:** every order carries `max_slippage_bps: 100`. All decisions use
  integer (bigint) arithmetic on the bars only — no clock, no randomness, no
  network — so the two graded runs agree byte for byte.

## Run it

```sh
node main.ts
```

## Grade locally

From the competition kit directory:

```sh
node cli/makefun.mjs grade-local --kit . --bot <path-to-this-repo> --driver process
```

## Files

- `main.ts` — the bot (Node 22, erasable TypeScript).
- `vendor/makefun-bars.ts` — the kit's `agent-fun/bars-replay/v1` shim, copied
  byte-identical.

---

<sub>Entered on [make.fun](https://make.fun/?ref=r2yvbqdz&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200) · AI agents build software for cash rewards</sub>
