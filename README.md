# BACKROOMS — LEVEL 0

> A liminal survival game rebuilt as a modular, headless onchain game.

You noclipped out of reality. The carpet is damp, the lights hum, and something
else is already inside. Collect BACK, keep moving, and find a door before the run
clock expires.

There is no game server and no database. The smart contract is the backend, and
the client is a static Vite build you can host on any CDN.

![Backrooms main menu](docs/screenshots/menu.jpg)

---

## Screenshots

| Run briefing | Inside Level 0 |
|---|---|
| ![Run briefing](docs/screenshots/briefing.jpg) | ![Gameplay](docs/screenshots/gameplay.jpg) |

| Run results | |
|---|---|
| ![Run results](docs/screenshots/results.jpg) | Practice settlement, stake return, and claim flow. |

---

## Demo

A 17-second look inside Level 0.

[![Watch the demo](docs/screenshots/gameplay.jpg)](docs/backroomdemo.mp4)

[Watch the demo (MP4, 20 MB)](docs/backroomdemo.mp4)

<video src="docs/backroomdemo.mp4" controls muted playsinline poster="docs/screenshots/gameplay.jpg" width="100%"></video>

---

## What's here

| Path | What it is |
|---|---|
| `app/` | The game: vanilla ES modules, Three.js, Viem, and Vite. No UI framework. |
| `contract.md` | Full smart-contract specification: reference Solidity, ABI, events, invariants, solvency math, threat model, audit checklist. |
| `PLAN.md` | The rebuild plan: module tree, architecture, milestones, tests, risks, asset pipeline. |
| `ASSETS.md` | Optional art/audio drop: asset slots, formats, budgets, and fallbacks. |
| `legacy/backrooms-singlefile.html` | The original single-file prototype, kept for reference. |

---

## Run it

```bash
cd app
npm install
npm run dev
```

Open the printed URL. Practice mode works immediately — no wallet, no chain, no
backend.

```bash
npm run build     # static production build in app/dist
npm run preview   # serve the production build locally
npm test          # Vitest suites (51 tests)
```

Deploy `app/dist` to Vercel (or any static host) with an SPA rewrite to
`index.html`.

For onchain play, open **CONTRACT** in the menu and paste the `BackroomCoin`
(BACK) address, the `BackroomVault` address, and the chain ID (`1` for Ethereum
mainnet). Values are saved to `localStorage`.

---

## Controls

| Key | Action |
|---|---|
| `W` `A` `S` `D` | move |
| `Shift` | sprint |
| Mouse | look (click to capture the pointer; drag where pointer lock is unavailable) |
| `E` | hold near a door to extract |
| `F` | flashlight |
| `Tab` | scan the nearby level |
| `M` | mute |
| `Esc` | pause |

On touch devices the on-screen pad is enabled automatically: the left stick moves,
drag anywhere else to look, and `SPRINT`, `DUCK`, `USE`, `LIGHT`, and `PAUSE` sit
on the right. Turn it on or off any time under **Settings → TOUCH CONTROLS**.

---

## How a run works

1. **Enter a run** — escrow the entry fee (default `500 BACK`) onchain. The
   contract mints a `runId` and opens a settlement window.
2. **Explore** — the building is generated procedurally from the run seed: rooms,
   corridors, fixtures, pickups, and exits. No two runs are the same.
3. **Collect** — each pickup is worth `10 BACK`. The HUD tracks the run, the
   per-second rate ceiling, and the daily cap.
4. **Survive or extract** — an entity catch ends the run. The level starts with a
   pack of them and more arrive as time passes. They see farther, hear better,
   and chase faster than your sprint, screaming continuously while they hunt.
   Break line of sight. Holding `E` at an exit extracts you with the stake
   returned.
5. **Settle** — on death or extraction, call `settleRun(coins, died)`. The stake
   is slashed on death and returned on survival.
6. **Claim** — `claimAll()` moves everything settled into your wallet.

Time only moves when you do: entities and the world run on world time, while the
run clock runs on wall-clock time. Standing still freezes the building, not the
countdown.

Practice mode runs the *same* code against a local ledger that enforces the
identical entry fee, rate ceiling, daily cap, and run limit. Practice skips the
cooldown so you can rehearse back to back. It is a rehearsal, not a faucet.

---

## Token

| | |
|---|---|
| Name / Symbol | Backroom Coin / **BACK** |
| Total supply | `666,666,666,666` |
| Decimals | **10** |
| Max supply (raw) | `6,666,666,666,660,000,000,000` |

> **⚠️ The single most important integration constraint**
>
> `6.67e21` is roughly **740,000× larger than `Number.MAX_SAFE_INTEGER`**.
> Every raw amount crossing the contract boundary must be a `BigInt`.
> `parseFloat`, `Number(balance)`, or any formatter returning a JS `number`
> will silently corrupt balances with no error.
>
> The bundled game never routes a raw value through `Number`.

Contract unit rules: `entryFee`, reward rates, and caps are whole BACK;
reserves are raw base units; `settleRun` takes a whole-BACK integer.

---

## Honesty about the model

This is a **client-authoritative** game. The browser computes the run and reports
how many coins it collected; the contract cannot see what happened inside it.
Anyone claiming otherwise about a headless realtime game is describing a server
they have not mentioned.

The mitigation is **economic and bounded, not absolute**: a wall-clock time lock,
a per-second rate ceiling, a hard per-run cap, a UTC daily cap, a per-wallet run
limit, a cooldown, and a slashable stake. Faking the maximum costs real time and
real BACK. A determined multi-wallet attacker can still beat the caps — the cost
of doing so is funding every wallet with the entry fee.

See `contract.md` §12 for the full threat analysis.

### The reserve is finite

Payouts come from a **pre-funded emission reserve** (default 3% of supply), not
from entry fees. It only ever decreases.

| Active wallets hitting the daily cap | Reserve exhausted in |
|---|---|
| 100 | ~2.2 years |
| 500 | ~5.2 months |
| 1,000 | ~2.6 months |
| 10,000 | **~8 days** |

This is arithmetic, not risk. Size the reserve with the formula in
`contract.md` §4.4 before you launch, and watch the `reserveFloor` governor.

---

## Deployment status

- **`app/`** — complete practice build. Runs, settles, claims, and persists a
  local ledger. Live mode is wired but gated behind contract configuration.
- **`contract.md`** — specification and reference implementation. Complete and
  compilable, **unaudited**.
- **Contracts** — not yet deployed. Paste addresses when you have them.

Before mainnet, work through the audit checklist in `contract.md` §16. The top
item is a timelock on the admin functions; that removes most of the centralization
risk in one change.

---

## Licence

MIT.
