# BACKROOMS — Vanilla JS Rebuild Plan

**Status:** proposed plan, no application code written yet
**Base architecture:** [`HamzehGhoreyshi/stillpoint`](https://github.com/HamzehGhoreyshi/stillpoint) (Three.js + Vite, vanilla JS)
**Game reference:** `legacy/index.html` (the current single-file Backrooms build)
**Economy reference:** `contract.md`
**Target:** a static, headless, wallet-connected Backrooms game with practice and live modes

---

## 0. Read this first — three findings that change the plan

### 0.1 Stillpoint is not React — and this plan does not add it

The repository is **plain JavaScript modules + Three.js + Vite**. There is no React, no JSX, no React Three Fiber, no component tree.

```
package.json dependencies:  three ^0.187.0
devDependencies:            vite ^8.3.8
src/main.js:                new Game(canvas); game.start()
```

The original brief said "use it as a React framework". After auditing the base, the decision is to **keep the vanilla architecture**:

| Option | What it means | Cost | Verdict |
|---|---|---|---|
| A. React shell + Three.js core | React owns menus, HUD, wallet, results; imperative core owns the loop. | Medium | Rejected — adds a framework the base does not need |
| B. Full React Three Fiber | Rebuild the scene declaratively in R3F. | High | Rejected — largest rewrite, worst fit for a merged procedural world |
| **C. Vanilla ES modules + Three.js** | Keep Stillpoint's module structure; build the UI as small DOM modules. | Low | **Chosen** |

This is a deliberate trade, not a compromise:

- **Faster to build.** The base is already vanilla. We keep its import graph, its `Game` shape, and its DOM HUD pattern.
- **Smaller.** No React/ReactDOM (~45 KB gzip), no reconciler, no provider tree.
- **Better fit for the frame loop.** The UI is updated imperatively at 10 Hz, exactly like Stillpoint's `HUD` class.
- **Accepted cost:** no component ecosystem, and UI state has to be wired by hand. We mitigate that with one small observable store, typed event names, and `ui/` modules that own their own DOM subtree.

If the project later needs React, it can be added around the same `Game` boundary without touching the 3D core. The plan does not depend on it.

### 0.2 Stillpoint has no licence

There is no `LICENSE` file. `package.json` is `"private": true` and has no `license` field. Public visibility is **not** a licence to copy.

**Decision: treat Stillpoint as architectural reference only.** We write our modules fresh. Algorithms and ideas are not copyrightable; verbatim source is. If Hamzeh later grants an MIT licence, the modules marked "port" below can be adopted directly with attribution. Until then, no source is copied.

### 0.3 The old game is the design source, not the renderer

The existing `index.html` is a software ray caster in raw WebGL1. Stillpoint is a hardware-accelerated Three.js scene. **The renderer cannot be ported.** What *can* be ported is the game:

- BSP level generation, reachability pruning, light baking
- entity wander/alert/chase behaviour
- coin placement and pickup
- the economy, practice ledger, wallet flow, and contract interaction
- audio synthesis recipes
- copy, controls, HUD information architecture

The plan keeps those and throws away the ray caster.

---

## 1. What we are building

### 1.1 One sentence

You noclipped into Level 0. The building is a generated maze of yellow rooms, damp carpet, and failing fluorescents. You collect found BACK, avoid what is already inside, and reach an exit before the run clock expires. Entry is staked on-chain; survival returns the stake; death slashes it.

### 1.2 The loop

```
boot
  └─ menu ──► practice ─────────────────────────────┐
       └────► live ──► connect wallet ──► approve ──┤
                                                     ▼
                                              run briefing
                                                     │
                                              enterRun(commit, duration)
                                                     │
                     ┌───────────────────────────────┴────────────────┐
                     │                  PLAYING                       │
                     │  explore · collect · evade · find exit          │
                     │  timer is wall-clock; world time is movement    │
                     └───────────────┬────────────────┬───────────────┘
                                     │                │
                                  caught           extracted / timeout
                                     │                │
                                     ▼                ▼
                                  died=true       died=false
                                     └───────┬────────┘
                                             ▼
                                      settleRun(coins, died)
                                             │
                                         claimAll()
                                             │
                                           menu
```

### 1.3 The signature mechanic (the Stillpoint inheritance)

**The building only moves when you do.**

- Player movement, camera, input, audio, and the run clock run on **real time**.
- Entities, their animation, and the world's "simulation" run on **world time**.
- Standing still drives world time to `0.02×`. Entities effectively freeze.
- Sprinting drives it to `1.0×`. Everything moves at full speed.

This is not a gimmick bolted onto Backrooms. It creates the central tension:

- Standing still is *safe* from the thing chasing you…
- …but the run clock keeps ticking, coins do not walk into your pockets, and the exit is somewhere else.
- You can hold a standoff with a frozen entity two metres away, but the only way to earn or leave is to move — and the moment you do, it resumes.
- The HUD makes the trade explicit: **world flow**, **run time left**, **BACK earned**, **nearest threat**.

The old game's entity AI (wander → alert → chase) is the basis; Stillpoint's `TimeSystem` is the model; the flow field from `NavGrid` makes the chase actually navigate rooms.

### 1.4 Session shape

| Mode | Duration | Entry | Payout source | Persistence |
|---|---|---|---|---|
| Practice | 5 / 15 / 30 / 60 min | 500 practice BACK | local emission ledger | `localStorage` |
| Live | 5 / 15 / 30 / 60 min | 500 BACK on-chain | pre-funded vault reserve | chain + `localStorage` run cache |

Practice is a **rehearsal**, not a faucet: same entry fee, same rate ceiling, same daily cap, same run limit, same cooldown. It exists so the game is playable with no wallet and so the player learns the economy before signing anything.

### 1.5 Controls

| Input | Action |
|---|---|
| `W A S D` | move |
| mouse | look (click canvas to capture) |
| `Shift` | sprint (loud, fast, advances world time) |
| `Ctrl` / `C` | crouch (quiet, slow) |
| `E` | interact / hold to extract |
| `F` | flashlight |
| `Tab` | scanner (short-range radar + exit ping) |
| `M` | mute |
| `Esc` | pause |
| `Q` | cycle graphics quality (debug) |

Touch: left thumb joystick, right thumb look, buttons for interact, crouch, sprint, flashlight, menu. Same `Input` object as keyboard — no device branches in game logic.

---

## 2. Current-state audit

### 2.1 Stillpoint inventory

| File | What it does | Decision (clean-room: reference only) |
|---|---|---|
| `src/core/Game.js` | owns systems, state machine, frame order | **Reimplement as `Game.js`**, keeping the frame order and state model |
| `src/core/Input.js` | keyboard/mouse/pointer lock | **Reimplement + extend** (interact, crouch, flashlight, scanner) |
| `src/core/TimeSystem.js` | maps activity to world scale | **Reimplement + retune** for the standoff mechanic |
| `src/core/AudioSystem.js` | synthesised SFX and music | **Reimplement**; replace club music with room tone and stingers |
| `src/core/Music.js` | generated club track | **Drop** |
| `src/render/Renderer.js` | composer, bloom, grade, quality tiers | **Reimplement**; new Backrooms grade pass, no weapon pass |
| `src/world/Arena.js` | hand-built club arena, static merge, contact shadows | **Replace** with procedural `LevelBuilder`; reuse the merge/contact-shadow *approach* |
| `src/world/Collision.js` | AABB world queries | **Reimplement**; add grid-native queries for walls |
| `src/world/NavGrid.js` | 1 m flow field | **Reimplement**; rebuild at Backrooms grid resolution |
| `src/world/textures.js` | procedural tile/panel textures | **Replace** with wallpaper/carpet/ceiling; seeded noise helpers are our own |
| `src/world/Party.js` | dance floor, beams, mirror ball | **Drop**; replace with fluorescent fixtures and flicker |
| `src/party/Dancers.js` | dancers | **Drop** |
| `src/player/PlayerController.js` | movement, jump, collision, health | **Reimplement**: no jump/health; add stamina, crouch, noise |
| `src/player/CameraController.js` | first/third person boom, recoil, shake | **Simplify** to first-person; keep bob, shake, FOV feel |
| `src/player/PlayerAvatar.js` | ogre model | **Drop** |
| `src/weapons/*` | guns, bullets, models | **Drop** |
| `src/enemies/Enemy.js` | enemy model + AI + shields | **Rewrite as Backrooms entity**; keep state-machine shape and procedural-animation approach |
| `src/enemies/EnemyManager.js` | waves, spawn points | **Rewrite as difficulty director** |
| `src/fx/Effects.js` | particles, debris, flashes | **Reimplement**: dust, coin burst, VHS glitch, exit flare |
| `src/ui/HUD.js` | DOM HUD | **Replace** with a modular vanilla DOM HUD |
| `src/ui/TouchControls.js` | mobile controls | **Reimplement + relabel** |
| `src/ui/install.js` | PWA install prompt | **Keep the approach** |
| `src/world/Sky.js` | moon sky | **Drop**; interiors only |
| `src/style.css` | UI styling | **Replace** with Backrooms design system |
| `index.html` | single-page shell | **Replace** with the Vite entry shell |
| `public/sw.js`, manifest, icons | PWA | **Keep**, update names/icons |
| `tools/record.mjs` | demo recorder | **Optional**; adapt for trailer captures |

### 2.2 Legacy single-file inventory

| Legacy subsystem | Location | Decision |
|---|---|---|
| `Level.gen` BSP rooms/corridors | `index.html` ~L1196 | **Port to `LevelGen.js`** |
| `Level.pruneUnreachable` | ~L1329 | **Port**; keep as a hard invariant |
| `Level.bakeLight` multi-source BFS | ~L1351 | **Port**; output per-cell light for vertex colours |
| `castRay` grid DDA | ~L1930 | **Port**; the fixed divide-by-`|rd|` version |
| `Level.collides` | ~L1399 | **Port + improve** axis separation |
| `Level.lineOfSight` | ~L1405 | **Replace** with DDA |
| entity wander/alert/chase | ~L1759 | **Port to `Entity.js`** |
| coin pickup / combo | ~L1791 | **Port to `Coins.js`** |
| `Econ` practice ledger | ~L628 | **Port to `PracticeLedger.js`** with BigInt tests |
| `Chain` + ABI codec | ~L554 | **Replace with viem**; keep the logic and error messages |
| `Snd` synthesised audio | ~L2200+ | **Port recipes to `Audio.js`** |
| procedural textures | ~L1001 | **Port as fallback**; real assets override |
| HTML/CSS HUD | ~L177 | **Redesign as vanilla DOM modules** |
| `keccak256` hand-roll | ~L395 | **Drop**; `viem` provides `keccak256` |
| raw WebGL renderer | ~L1418 | **Drop**; Three.js replaces it |

### 2.3 Feature comparison

| Feature | Stillpoint | Legacy Backrooms | Rebuild |
|---|---|---|---|
| 3D engine | Three.js, PBR, bloom | raw WebGL1 raycast | Three.js |
| World | hand-built club | BSP maze | BSP maze |
| Time | only moves when player moves | real time | **only moves when player moves** |
| Enemies | shooters with shields | wander/chase silhouettes | wander/investigate/chase |
| Weapons | 3 guns | none | none |
| Pickups | none | coins | BACK tokens |
| Win condition | survive waves | extract | extract |
| Lose condition | health 0 | entity contact | entity contact |
| UI | DOM HUD | DOM HUD | vanilla DOM modules |
| Wallet | none | injected EIP-1193 | viem + injected |
| Persistence | best score | practice ledger + run | full run cache + ledger |
| Mobile | touch controls | touch controls | touch controls |
| Assets | none, procedural | none, procedural | user-supplied + procedural fallback |

---

## 3. Stack decision

### 3.1 Chosen stack

| Layer | Choice | Why |
|---|---|---|
| Build | **Vite** | Same as Stillpoint; fast, static output, no server |
| Language | **Plain ES modules + JSDoc type hints** | Matches the base; no transpiler or type-check step required to run |
| 3D | **Three.js** (same major as Stillpoint) | PBR materials, merged geometry, instancing, post FX |
| UI | **Vanilla DOM modules** | Menus, HUD, wallet, results, config; one module per screen/panel |
| State | **Tiny observable store** (`get` / `set` / `subscribe`) | ~40 lines; no framework; explicit updates |
| Chain | **viem** | Typed ABI, BigInt-safe, `custom(window.ethereum)` transport, receipt handling |
| Styling | **Plain CSS + design tokens** | Full control of the liminal look; no utility-class lock-in |
| Tests | **Vitest + Playwright** | Pure logic + browser smoke/visual |
| Package manager | **npm** | Matches Stillpoint |

Optional, only if it earns its place: `@types/three` for editor hints, and `eslint` + `prettier`. Neither ships to the browser.

### 3.2 Why no framework

The game is not a document app. It is a fixed canvas plus a handful of screens whose values change at 10 Hz. A component framework would add a reconciliation layer between the simulation and the DOM for no benefit:

- The level is generated as data, then merged into a few static meshes.
- Frame order matters and is explicit.
- Coins and entities update every frame; none of that belongs in a UI tree.
- The UI is small: ~10 screens, ~30 live values.

Instead:

- `Game` owns the loop and publishes a **plain snapshot object** at 10 Hz.
- `ui/store.js` holds that snapshot plus wallet/run state.
- Each screen subscribes to the store and patches only the text nodes / classes it owns.
- High-frequency bars (stamina, flow, alert) are written as CSS variables by a `HudBridge` at 10–20 Hz.

This is the same pattern Stillpoint uses (`HUD.setHealth`, `HUD.setAmmo`, etc.), made systematic.

### 3.3 Dependency budget

| Dependency | Approx. gzip |
|---|---|
| Three.js (tree-shaken) | ~155 KB |
| viem (tree-shaken) | ~50 KB |
| App code | ~70–100 KB |
| **Total JS** | **~275–310 KB** |

No React, no ReactDOM, no state library. Assets are loaded separately and are the real budget. See `ASSETS.md`.

---

## 4. Architecture

### 4.1 The boundary

```
┌──────────────────────────── UI (vanilla DOM) ─────────────────────────┐
│  ui/App.js                                                            │
│   ├── screens/Menu, Briefing, Pause, Results, Settings                │
│   ├── panels/Wallet, Vault, Contract, Buy                             │
│   ├── hud/Hud (timer, BACK, stamina, radar, prompts, toasts)          │
│   └── unsupported / error surface                                     │
│                                                                       │
│   store.js (observable)  ◄──── bridge snapshot (10 Hz) ────┐          │
│   commands ────────────────────────────────────────────────┼───┐      │
└────────────────────────────────────────────────────────────┼───┼──────┘
                                                             │   │
┌──────────────────────────────── Game (imperative) ─────────┼───┴──────┐
│  Loop                                                                 │
│   Input.sample()                                                      │
│   Player.step(realDt)                                                 │
│   Time.update(realDt, activity)                                       │
│   Entities.step(worldDt)                                              │
│   Coins.step(realDt)                                                  │
│   Effects.step(worldDt, realDt)                                       │
│   Camera.update(realDt)                                               │
│   Renderer.render()                                                   │
│   Bridge.publish(state)                                               │
│                                                                       │
│  World: LevelGen → LevelData → LevelBuilder → Collision/Nav/Light     │
│  Economy: EconomyFacade → PracticeLedger | LiveVault(viem)            │
└───────────────────────────────────────────────────────────────────────┘
```

### 4.2 Frame order (fixed)

```
1. input.sample()                      // clear per-frame flags at the end
2. player.step(realDt)                 // movement, stamina, noise, crouch
3. time.update(realDt, player.activity) // worldScale, worldDt
4. entities.step(worldDt)              // perception, pathing, animation
5. coins.step(realDt)                  // bob, magnet, pickup, respawn
6. effects.step(worldDt, realDt)
7. camera.update(realDt)               // bob, shake, fov, flashlight
8. renderer.render()
9. bridge.publish(throttledState)      // 10 Hz
10. input.endFrame()
```

The player and run clock are **never** scaled. Entities and their animation are **always** scaled. This is the invariant that makes the mechanic legible.

### 4.3 UI rules

- **No DOM writes in the frame loop.** The bridge publishes a plain snapshot at 10 Hz; UI modules patch only what changed.
- **No game objects in the store.** It holds plain serialisable data: run timer, BACK count, alert level, wallet address, tx status.
- **Commands are explicit.** UI modules call `game.startRun()`, `game.pause()`, `economy.settle()`; they never mutate systems directly.
- **One module owns one DOM subtree.** A screen mounts its markup once and exposes `update(snapshot)`; it does not query the whole document.
- **High-frequency visuals bypass the store.** Stamina, flow, and alert bars are written as CSS variables by `HudBridge` at 10–20 Hz. If 10 Hz looks steppy, go to 20 Hz for those values only.
- **One canvas.** `main.js` mounts the canvas once; `Game` owns it for its lifetime.

### 4.4 Proposed module tree

```
backroom/
├── app/                                  # new Vite app
│   ├── index.html
│   ├── package.json
│   ├── jsconfig.json                     # editor hints only; no build step
│   ├── vite.config.js
│   ├── public/
│   │   ├── assets/                       # user-supplied, see ASSETS.md
│   │   ├── manifest.webmanifest
│   │   ├── sw.js
│   │   └── icons/
│   └── src/
│       ├── main.js                       # boot: canvas, store, UI, Game
│       ├── config/
│       │   ├── game.js                   # tunables: speed, time, coins, entities
│       │   ├── chain.js                  # addresses, chainId, explorer, RPC
│       │   └── assets.js                 # manifest + fallbacks
│       ├── game/
│       │   ├── Game.js                   # owns systems, loop, state machine
│       │   ├── GameState.js              # boot|menu|briefing|playing|paused|results
│       │   ├── Bridge.js                 # event emitter + 10 Hz snapshot
│       │   └── commands.js               # startRun, pause, resume, extract, die
│       ├── world/
│       │   ├── LevelGen.js               # pure BSP + connectivity + placement
│       │   ├── LevelData.js              # validation + JSDoc typedefs
│       │   ├── LevelBuilder.js           # Three.js meshes from LevelData
│       │   ├── Materials.js              # wallpaper/carpet/ceiling + fallbacks
│       │   ├── Lighting.js               # baked cell light + fixtures + flashlight
│       │   ├── Props.js                  # instanced props + collision
│       │   ├── Collision.js              # grid + AABB hybrid
│       │   └── NavGrid.js                # flow field
│       ├── player/
│       │   ├── Player.js                 # movement, stamina, noise, crouch
│       │   ├── CameraRig.js              # first-person feel
│       │   └── Input.js                  # keyboard, mouse, pointer lock
│       ├── entities/
│       │   ├── Entity.js                 # state machine + procedural animation
│       │   ├── EntityManager.js          # director, spawns, despawns
│       │   └── EntityView.js             # GLB or procedural fallback
│       ├── pickups/
│       │   └── Coins.js                  # instanced tokens, magnet, respawn
│       ├── fx/
│       │   ├── Effects.js                # dust, bursts, exit flare
│       │   └── Post.js                   # VHS grade, grain, vignette, CA
│       ├── audio/
│       │   └── Audio.js                  # room tone, footsteps, stingers
│       ├── render/
│       │   ├── Renderer.js               # composer, quality tiers
│       │   └── Quality.js                # tier selection + degradation
│       ├── economy/
│       │   ├── types.js                  # JSDoc typedefs for Run, VaultConfig
│       │   ├── abi.js                    # viem ABI constants
│       │   ├── chain.js                  # wallet client, public client
│       │   ├── PracticeLedger.js         # exact local mirror
│       │   ├── LiveVault.js              # viem reads/writes
│       │   ├── EconomyFacade.js          # unified interface
│       │   ├── format.js                 # BigInt fmt/parse, no Number
│       │   └── errors.js                 # custom error → message
│       ├── ui/
│       │   ├── App.js                    # mounts screens, routes state
│       │   ├── store.js                  # observable get/set/subscribe
│       │   ├── dom.js                    # el(), on(), text(), toggle()
│       │   ├── screens/Menu.js
│       │   ├── screens/Briefing.js
│       │   ├── screens/Pause.js
│       │   ├── screens/Results.js
│       │   ├── screens/Settings.js
│       │   ├── panels/WalletPanel.js
│       │   ├── panels/VaultPanel.js
│       │   ├── panels/ContractPanel.js
│       │   ├── panels/BuyPanel.js
│       │   ├── hud/Hud.js
│       │   ├── hud/Radar.js
│       │   ├── hud/Toast.js
│       │   └── unsupported.js
│       ├── styles/
│       │   ├── tokens.css
│       │   ├── base.css
│       │   └── screens.css
│       └── dev/
│           ├── stats.js                  # fps/draw calls overlay
│           └── testHooks.js              # window.__game in DEV only
├── legacy/
│   ├── backrooms-singlefile.html         # current index.html, preserved
│   └── README.md
├── contract.md                           # unchanged
├── PLAN.md
├── ASSETS.md
└── README.md                             # rewrite for the new app
```

### 4.5 Core data shapes

Types are documented with JSDoc so editors and `// @ts-check` can follow them, but the runtime is plain JavaScript. No type-stripping build step.

```js
// world/LevelData.js
/**
 * @typedef {Object} LevelOptions
 * @property {number} width          // cells, default 56
 * @property {number} height         // cells, default 56
 * @property {number} cellSize       // metres, default 2.4
 * @property {number} wallHeight     // metres, default 2.8
 * @property {number} loopChance     // extra corridors per room, default 0.7
 * @property {number} coinDensity    // initial tokens per open cell, default 0.055
 */

/**
 * @typedef {Object} LevelData
 * @property {number} seed
 * @property {number} width
 * @property {number} height
 * @property {number} cellSize
 * @property {number} wallHeight
 * @property {Uint8Array} grid              // 1 = wall, 0 = open
 * @property {{x:number,y:number}} spawn    // guaranteed open
 * @property {{x:number,y:number}[]} exits  // 1–3, far from spawn
 * @property {CoinSpawn[]} coins
 * @property {LightSpawn[]} lights
 * @property {PropSpawn[]} props
 * @property {{x:number,y:number}[]} entitySpawns
 * @property {Int32Array} distanceFromSpawn // BFS over open cells
 * @property {Int32Array} distanceToExit    // BFS from nearest exit
 */
```

```js
// economy/types.js
/**
 * @typedef {'practice' | 'live'} Mode
 */

/**
 * @typedef {Object} VaultConfig
 * @property {bigint} entryFee               // human BACK
 * @property {number} minRunDuration
 * @property {number} maxRunDuration
 * @property {bigint} rewardRatePerSecond    // human BACK / second
 * @property {bigint} maxRunReward           // human BACK
 * @property {bigint} dailyCap               // human BACK
 * @property {number} cooldown
 * @property {number} settleWindow
 * @property {number} maxRunsPerDay
 * @property {bigint} survivalStakeReturnBps
 * @property {bigint} emissionReserve        // RAW base units
 * @property {bigint} initialReserve         // RAW base units
 * @property {bigint} reserveFloor           // RAW base units
 */

/**
 * @typedef {Object} RunCache
 * @property {Mode} mode
 * @property {string|null} account
 * @property {string|null} runId
 * @property {string} seed                   // 0x…
 * @property {string} commit                 // 0x…
 * @property {number} startedAt
 * @property {number} endsAt
 * @property {number} durationSec
 * @property {bigint} stake
 * @property {boolean} settled
 * @property {boolean} died
 */
```

### 4.6 Game state machine

```
boot
  ├─ assets ready ──► menu
  └─ WebGL missing ─► unsupported

menu
  ├─ practice ──────► briefing(practice)
  └─ live ──────────► connect ──► briefing(live)

briefing
  ├─ enter ─────────► playing
  └─ back ──────────► menu

playing
  ├─ esc / blur ────► paused
  ├─ caught ────────► results(died)
  ├─ extracted ─────► results(survived)
  └─ timer 0 ───────► results(survived, forced)

paused
  ├─ resume ────────► playing
  └─ abandon ───────► results(abandoned)

results
  ├─ settle ────────► settling ──► settled
  ├─ claim ─────────► claiming ──► menu
  └─ menu ──────────► menu
```

`abandon` is only available in live mode when the settle window has closed; before that, the player can settle normally. Practice abandon just ends the run and slashes the stake.

---

## 5. World generation and rendering

### 5.1 Generation algorithm

Port the legacy BSP, with stricter validation:

1. **BSP split** of a 56×56 grid into leaves (5 levels, min leaf 11).
2. **Carve rooms** inside leaves at 55–85% of leaf size.
3. **Connect rooms** in MST order, then add `loopChance × roomCount` extra corridors for loops.
4. **Jitter corridors** (legacy behaviour) for the "wrong geometry" feel.
5. **Prune unreachable cells** by flood-fill from spawn; seal pockets. Hard invariant: zero open cells unreachable.
6. **Place spawn** in the open cell farthest from the map edge (or first open cell, as legacy).
7. **Place exits** by BFS distance from spawn: choose 1–3 open cells with distance ≥ 60% of max, not in the same room.
8. **Place lights** on a 5×5 lattice over open cells, jittered, with a 6% flicker flag.
9. **Bake light** with multi-source BFS; store `1 / (1 + 0.11 d²)` per cell.
10. **Place coins** on open cells at `coinDensity`, avoiding the spawn room (min 4 cells away) and exits (min 2 cells).
11. **Place props** against walls in rooms: pillars, crates, pipes, chairs, wet-floor signs. Each prop registers an AABB collider.
12. **Place entity spawns** at open cells ≥ 18 cells from spawn.
13. **Validate**: connectivity, exit reachable, all coins reachable, spawn open, exit distance, no prop fully blocking a corridor.

`generateLevel` is pure and runs in a worker if generation exceeds ~8 ms. The same seed must produce the same level in Node and the browser; no `Math.random()` inside.

### 5.2 Seed and commit

```ts
// live entry
const seedBytes = crypto.getRandomValues(new Uint8Array(32));
const commit = keccak256(seedBytes);                 // sent to enterRun
const levelSeed = Number(bytesToBigInt(keccak256(concat(seedBytes, account, chainId))) & 0xffffffffn);
```

Why the double hash:

- `commit` reveals nothing about the level.
- The level seed is bound to the wallet and chain, so the same commit cannot be replayed to precompute a different level for another account.
- A future verifier can ask for `seedBytes`, recompute `commit`, regenerate the level, and replay a recorded input log. The contract cannot do this today, but the design leaves the door open.

For practice, use a random 32-bit seed directly.

### 5.3 3D builder

The builder consumes `LevelData` and produces a small number of merged meshes.

**Shell geometry**

- For each open cell: one floor quad at `y=0`, one ceiling quad at `y=wallHeight`.
- For each open cell edge adjacent to a wall: one wall quad, normal facing the open cell.
- Quads are generated with correct winding and world-space UVs:
  - Wall: `u = distanceAlongWall / 2.4`, `v = y / 2.8`.
  - Floor/ceiling: `u = x / 2.4`, `v = z / 2.4`.
- Merge by material with `mergeGeometries`. Target: **4–6 draw calls** for the entire shell (wall, floor, ceiling, trim, exit doors, decals).
- Vertex colours carry baked light and corner AO. `MeshStandardMaterial({ vertexColors: true })`.
- Add a thin baseboard strip and a ceiling trim strip as separate merged meshes for depth.

**Props**

- Static props are merged into one mesh per material, or instanced if repeated (crates, chairs, pipes).
- Dynamic/expensive props (flickering fixtures) are separate.
- Collision is registered as AABBs in a side list, not inferred from meshes.

**Coins**

- One `InstancedMesh` of a low-poly coin (or a camera-facing quad if the asset is a sprite).
- Per-instance matrix updated each frame: position + bob + spin.
- Emissive gold material; bloom picks it up on high tier.
- Max 200 instances.

**Entities**

- `EntityView` interface with two implementations:
  - `GlbEntityView`: `SkinnedMesh` + `AnimationMixer` with `idle`, `walk`, `run`, `lunge`, `death` clips.
  - `ProceduralEntityView`: dark elongated humanoid built from boxes/cylinders, with two emissive eye quads; animation driven by code (legacy silhouette approach).
- The game logic never knows which view is active.

**Lighting strategy**

This is the most important performance decision. Do **not** put a point light at every ceiling fixture.

| Layer | Technique | Cost |
|---|---|---|
| Ambient room light | baked per-cell value → vertex colours | zero per frame |
| Fixture glow | emissive plane + bloom | cheap |
| Pools on floor | baked into floor vertex colours | zero per frame |
| Flashlight | one `SpotLight` attached to camera, no shadows (high: 1024 shadow) | one light |
| Nearest fixtures | 2 dynamic `PointLight`s, repositioned to the nearest active lights | two lights |
| Entity rim | emissive material + blob shadow | cheap |

Fog: `FogExp2` in a yellow-brown, density ~0.035–0.06, tuned so corridors fade at 18–28 m. This hides pop-in and sells the liminal scale.

**Post-processing**

One custom `ShaderPass` after the render:

- film grain (time-varying, stronger when still)
- vignette (stronger when an entity is near)
- chromatic aberration (stronger when alert)
- scanlines / VHS wobble (subtle; toggleable)
- yellow-green colour grade and lifted blacks
- damage flash
- optional bloom for fixtures/coins on high/medium

Keep the pass cheap: one texture fetch for the base, a few math ops. No multi-pass blur except bloom.

### 5.4 Collision and navigation

**Hybrid, not pure AABB:**

- **Walls** are grid cells. `isWall(cx, cy)` is O(1).
- `resolveCircle(pos, radius)` checks the 3×3 cells around the player, pushes out per axis, and runs twice for corners (legacy behaviour).
- **Props** are AABBs in a small list, resolved after walls.
- **Line of sight** uses the fixed DDA from the legacy build (divide by `|rd.x|`, not multiply). Unit-test against brute force over 10,000 rays.
- **Nav** is a flow field over a 1.2 m subgrid (or the cell grid with 8-neighbour diagonals). Rebuild when the player changes cell, throttled to 6 Hz. One field serves all entities.
- **Entity steering** uses the flow field to the player when chasing, to the last noise position when investigating, and random walk when idle.

### 5.5 Performance budgets

| Budget | Desktop high | Mobile low |
|---|---|---|
| Draw calls | < 80 | < 40 |
| Triangles | < 350k | < 120k |
| Texture memory | < 160 MB | < 64 MB |
| Frame time | < 16.6 ms | < 33 ms |
| JS heap | < 250 MB | < 150 MB |
| Initial JS | < 380 KB gzip | same |
| Initial assets | < 8 MB | < 5 MB |

Quality tiers, adapted from Stillpoint:

```ts
export const QUALITY = {
  high:   { pixelRatio: 1.5, maxPixels: 2.3e6, shadows: 1024, bloom: true,  post: 'full',   entities: 12, coins: 200 },
  medium: { pixelRatio: 1.25, maxPixels: 1.4e6, shadows: 0,   bloom: true,  post: 'reduced', entities: 8,  coins: 160 },
  low:    { pixelRatio: 1,    maxPixels: 0.9e6, shadows: 0,   bloom: false, post: 'minimal', entities: 5,  coins: 100 },
};
```

Auto-degrade: after 1.5 s below 50 fps, drop a tier; on the lowest tier, reduce render scale by 0.15 until 0.6. Never auto-upgrade during a run (avoids flicker).

---

## 6. Gameplay systems

### 6.1 Player

Reimplement a first-person controller in the spirit of Stillpoint's `PlayerController`, minus jump and health, plus:

| System | Behaviour |
|---|---|
| Walk | 2.4 m/s, quiet |
| Sprint | 4.4 m/s, drains stamina, noise 18 m |
| Crouch | 1.3 m/s, quiet, lower camera, noise 4 m |
| Stamina | 100, drains 18/s sprinting, recovers 12/s walking, 20/s crouching; below 10 forces walk |
| Collision | grid + props, radius 0.28 m |
| Head bob | speed-scaled, disabled while crouched |
| Noise | continuous value 0–1, drives entity hearing |
| Fall | none (no jump, no pits) |

No health bar. Contact with an entity is death. This keeps the threat absolute and the HUD clean.

### 6.2 Camera

- First-person only. Remove the third-person boom, avatar, recoil, and scope.
- Keep: yaw/pitch with clamp, head bob, landing dip (unused), shake, FOV lerp, collision (not needed in first person).
- Add: sprint FOV +4°, crouch FOV −3°, breathing sway when stamina is low, subtle roll when strafing.
- Mouse sensitivity setting persisted.

### 6.3 Time system

```ts
// activity.move: 0..1 from actual ground speed / run speed
// activity.sprint: boolean
// activity.crouch: boolean
const target = MIN + (1 - MIN) * Math.pow(move, 0.8);
const scale = approach(this.scale, target, riseRate, fallRate, dt);
this.worldDt = dt * scale;
```

- `MIN = 0.02` (stillness).
- `riseRate = 14`, `fallRate = 6`.
- Crouch does not reduce world scale; it reduces noise. Only actual movement matters.
- The run clock uses `realDt`, never `worldDt`.
- Audio and post FX read `flow = (scale - MIN) / (1 - MIN)`.

**Standoff rule:** when the player is still and an entity is within 8 m with `alert > 0.5`, the entity's `alert` does not decay and its idle animation continues at 5% speed (purely visual). When the player moves, it resumes at full speed. This makes standing still a delay, not an escape.

### 6.4 Coins

- **Value:** 10 BACK per pickup. This is the key economy tuning decision. The contract's rate cap is 25 BACK/s; at 10 BACK per token, the cap is 2.5 pickups/s, which is achievable but demanding. A 60-minute perfect run yields 90,000 BACK, exactly `maxRunReward`.
- **Display:** HUD shows `BACK` as the primary number and `tokens` as a secondary count. Settlement sends `tokens × 10` as the `coins` argument (whole BACK).
- **Initial placement:** `coinDensity` gives ~140 tokens on a 56×56 map.
- **Respawn:** maintain a live target of 120–160 tokens. Every 0.35 s, if below target, spawn one in a reachable cell 12–40 m from the player, outside the camera frustum, not inside a prop. This sustains long runs.
- **Pickup:** radius 0.55 m, magnet radius 1.2 m (token drifts toward the player), combo pitch rises with consecutive pickups.
- **Rate mirror:** client tracks `backEarned` and `rateCap = ratePerSecond × elapsed`. When `backEarned` reaches the cap, tokens still collect visually but the HUD shows `RATE CAP` and settlement clamps. This prevents promising more than the vault will pay.
- **Daily cap:** show `dailyLeft` in the HUD; clamp settlement to it.

### 6.5 Entities

One base species in v1, with variants deferred.

**States**

```
idle ──noise/LOS──► investigate ──sees player──► chase ──lost──► search ──► idle
  │                     │                          │
  └──wander─────────────┘                          └──catch──► death
```

**Perception**

| Sense | Range | Notes |
|---|---|---|
| Sight | 14 m, 100° cone | requires LOS via DDA; alerted by movement |
| Hearing | `4 + 14 × noise` m | sprint is loud, crouch is silent |
| Memory | 8 s | goes to last known position, then searches |

**Movement**

- Chase speed 3.2 m/s (slightly slower than sprint, faster than walk).
- Investigate speed 1.6 m/s.
- Wander speed 0.7 m/s.
- Uses the flow field; never walks through walls.
- Separation from other entities (0.9 m).
- Catch radius 0.7 m → `onCaught()`.

**Director**

- Start with 3 entities.
- Add one every 4 minutes, up to 10 (high tier) / 7 (medium) / 5 (low).
- Never spawn within 20 m of the player or in the camera frustum.
- If the player has not seen an entity for 3 minutes, spawn one at 25–40 m to maintain pressure.
- Despawn entities farther than 60 m for more than 30 s (performance), unless chasing.

**Presentation**

- GLB if supplied; procedural silhouette otherwise.
- Idle: subtle sway, head twitch.
- Alert: straightens, eyes brighten, audio stinger.
- Chase: faster gait, louder breathing, vignette.
- Death: screen cuts to black, audio drop, results.

### 6.6 Extraction

- 1–3 exit doors placed far from spawn.
- Door is visible as a green-white EXIT sign and a faint hum.
- Within 2.5 m, hold `E` for 2.5 s. A ring fills; releasing cancels.
- On complete: `died = false`, results.
- If the run timer reaches 0 while alive: forced extraction (`died = false`), results. This prevents an unsettled run from a tab left open.
- If caught: `died = true`, results.
- If the player closes the tab: the run cache is saved; on reload, the game resumes the run if the settle window is still open, or offers `abandonRunFor` recovery.

### 6.7 Audio

Adapt Stillpoint's Web Audio synthesis; do not ship a music track.

| Cue | Design |
|---|---|
| Room tone | 50 Hz hum + harmonics + slow LFO; filtered noise bed |
| Fluorescent buzz | band-passed noise, per-fixture random detune |
| Footsteps | filtered noise burst + low thump; 4 variants; surface-dependent EQ |
| Coin pickup | short sine/triangle blip, pitch rises with combo |
| Entity idle | low growl, panned by direction |
| Entity alert | sharp inhale + rising tone |
| Chase | layered breathing + distortion, volume by distance |
| Death | descending sweep + tape-stop |
| Extraction | warm chord + door latch |
| UI | dry clicks, no musical stings |
| Settle / claim | short confirmation tones |

All positional audio via `PannerNode` or simple stereo pan based on camera-relative direction. Master volume, mute, and a "reduced audio" setting.

---

## 7. On-chain integration

### 7.1 Contract configuration

Two layers, in priority order:

1. **Build-time env** (`.env`):
   ```
   VITE_CHAIN_ID=1
   VITE_TOKEN_ADDRESS=0x…
   VITE_VAULT_ADDRESS=0x…
   VITE_RPC_URL=            # optional; wallet provider is the default
   VITE_EXPLORER=https://etherscan.io
   ```
2. **Runtime override** in the Contract panel, persisted to `localStorage`. This is what the operator uses to paste addresses without rebuilding.

Validation: `isAddress` from viem, checksum display, `decimals() == 10` check, `vault.token() == tokenAddress` check, chain ID check. If any fails, live mode is disabled with a specific message; practice remains available.

### 7.2 Chain client

```ts
import { createPublicClient, createWalletClient, custom, http } from 'viem';
import { mainnet } from 'viem/chains';

const transport = window.ethereum ? custom(window.ethereum) : http(rpcUrl);
const publicClient = createPublicClient({ chain: mainnet, transport });
const walletClient = createWalletClient({ chain: mainnet, transport });
```

- Connect: `eth_requestAccounts` via `walletClient.requestAddresses()`.
- Chain: `walletClient.switchChain({ id: chainId })`; catch and show instructions.
- Silent reconnect: `eth_accounts` on boot; never prompt automatically.
- Listen: `accountsChanged`, `chainChanged`, `disconnect`.
- Reads: `publicClient.readContract` with the ABI.
- Writes: `walletClient.writeContract`, then `publicClient.waitForTransactionReceipt`.
- Simulate first: `publicClient.simulateContract` to surface custom errors before the user pays gas.

### 7.3 ABI

Define human-readable ABI constants from `contract.md` §8:

```ts
export const vaultAbi = [
  'function enterRun(bytes32 commit, uint32 durationSec)',
  'function settleRun(uint256 coins, bool died) returns (uint256 reward)',
  'function claimAll() returns (uint256 amount)',
  'function abandonRun()',
  'function abandonRunFor(address player)',
  'function paused() view returns (bool)',
  'function entryFee() view returns (uint256)',
  'function minRunDuration() view returns (uint64)',
  'function maxRunDuration() view returns (uint64)',
  'function rewardRatePerSecond() view returns (uint256)',
  'function maxRunReward() view returns (uint256)',
  'function dailyCap() view returns (uint256)',
  'function cooldown() view returns (uint64)',
  'function settleWindow() view returns (uint64)',
  'function maxRunsPerDay() view returns (uint16)',
  'function survivalStakeReturnBps() view returns (uint16)',
  'function emissionReserve() view returns (uint256)',
  'function initialReserve() view returns (uint256)',
  'function reserveFloor() view returns (uint256)',
  'function totalClaimed() view returns (uint256)',
  'function totalSlashed() view returns (uint256)',
  'function pendingPayout(address) view returns (uint256)',
  'function claimedToday(address) view returns (uint256)',
  'function runsToday(address) view returns (uint16)',
  'function lastRunEnd(address) view returns (uint64)',
  'function runs(address) view returns (bytes32 runId, bytes32 commit, uint64 startedAt, uint64 endsAt, uint256 stake, uint256 coins, bool settled, bool dead)',
  // events
  'event RunEntered(address indexed player, bytes32 indexed runId, bytes32 commit, uint32 duration, uint256 stake, uint64 endsAt)',
  'event RunSettled(address indexed player, bytes32 indexed runId, uint256 coins, uint256 reward, uint256 stakeReturned, bool survived)',
  'event Claimed(address indexed player, uint256 amount, uint256 balance)',
] as const;
```

Token ABI: `balanceOf`, `allowance`, `approve`, `decimals`, `symbol`, `quoteBuy`, `buy`.

### 7.4 Run lifecycle mapping

| Step | Contract call | Client behaviour |
|---|---|---|
| Check balance | `balanceOf(player)` | if `< entryFee`, open Buy panel |
| Approve | `approve(vault, entryFee)` | once; re-read allowance; cache per session |
| Enter | `enterRun(commit, durationSec)` | wait for receipt, parse `RunEntered`, cache run |
| Play | — | local simulation; no chain calls during play |
| Settle | `settleRun(coins, died)` | clamp `coins` to caps; simulate; send; wait |
| Claim | `claimAll()` | send; wait; refresh balances |
| Recover | `abandonRunFor(player)` | only after `endsAt + settleWindow` |
| Buy | `quoteBuy(back)` then `buy(back)` with value | show cost + tax before signing |

**Critical unit rule:** `settleRun` takes `coins` as a **whole-BACK integer**, not raw base units. The contract multiplies by `1e10`. The client must send `tokens * 10n`, never `tokens * 10n * 10n**10n`.

### 7.5 Settlement math (client mirror)

```ts
const backEarned = BigInt(pickups) * 10n;                 // whole BACK
const elapsed = BigInt(Math.max(1, nowSec - run.startedAt));
const allowedByTime = config.rewardRatePerSecond * elapsed;
const allowedByRun = config.maxRunReward;
// claimedToday is RAW base units; config.dailyCap is whole BACK.
const claimedTodayHuman = claimedToday / 10n ** 10n;
const allowedByDay = config.dailyCap - claimedTodayHuman;
const payout = min(backEarned, allowedByTime, allowedByRun, allowedByDay);

if (payout > 0n && emissionReserve < payout * 10n ** 10n) throw new Error('Emission reserve short');
const stakeReturn = died ? 0n : (run.stake * config.survivalStakeReturnBps) / 10_000n;
```

The HUD shows `backEarned`, `payout`, and the binding cap. If `payout < backEarned`, it says which cap bound.

### 7.6 Practice parity

The practice ledger must mirror the vault exactly. Port these behaviours and keep the tests:

- Entry fee escrow (500).
- Min run duration (300 s wall-clock).
- Max run duration (3600 s).
- Rate ceiling `coins ≤ ratePerSecond × elapsed`.
- Max run reward (90,000).
- Daily cap (250,000) and UTC reset.
- Max runs per day (8).
- Cooldown (120 s) measured from **settlement**, not scheduled end.
- Survival returns 100% of stake; death slashes it.
- Emission reserve decreases by exactly the reward; never negative.
- `reserveFloor` halts entry.
- Pending payout = reward + returned stake.
- Claim moves pending to balance.
- Reset practice ledger is explicit, never implicit on refresh.

The previous build had unit bugs where config values were human units but reserves were raw. Keep the rule explicit:

```ts
// config: human BACK, except reserves which are RAW base units
entryFee: 500n
emissionReserve: 20_000_000_000n * 10n ** 10n
```

Encode this in types (`HumanBack` vs `RawBack`) or at minimum in comments and tests. Do not let `Number` touch a raw amount.

### 7.7 Persistence and migration

| Key | Contents |
|---|---|
| `backroom.cfg.v2` | token, vault, chainId, rpc, explorer |
| `backroom.practice.v3` | balance, pending, claimedToday, runsToday, lastRunEnd, day, emissionReserve |
| `backroom.run.v3` | run cache (mode, account, seed, commit, times, stake, settled, died) |
| `backroom.settings.v2` | quality, sensitivity, volume, mute, reduced motion, invert Y, FOV |

BigInts are stored as decimal **strings** in `localStorage`; never `JSON.stringify` a raw bigint directly (it throws) and never round-trip one through `Number`.

Migrate legacy keys if present:

- `backrooms.cfg.v1` → `backroom.cfg.v2` (addresses and chain).
- `backrooms.practice.v1` → `backroom.practice.v3` (preserve balance/pending/reserve; reset if schema mismatch).
- `backrooms.run.v1` → `backroom.run.v3` (only if account matches).
- `backrooms.snd` → `backroom.settings.v2`.

Show a one-time toast: "Practice ledger migrated."

### 7.8 Error mapping

| Contract error | Player-facing message |
|---|---|
| `EmissionDrained` | "The emission reserve is exhausted. No new runs until the vault is funded." |
| `RunAlreadyLive` | "You already have an open run." |
| `NoRun` | "No run to settle." |
| `AlreadySettled` | "This run is already settled." |
| `TooEarly` | "This run cannot be settled yet — N seconds left on the time lock." |
| `SettleWindowClosed` | "The settle window closed. Recover your stake with Abandon." |
| `AboveRate` | "That payout exceeds the per-second cap for this run." |
| `AboveMaxRunReward` | "That payout exceeds the per-run cap." |
| `DailyCapExceeded` | "Daily cap reached. Resets at 00:00 UTC." |
| `DailyRunLimit` | "Daily run limit reached (8)." |
| `CooldownActive` | "Cooldown — N seconds remaining." |
| `NotEOA` | "This wallet is a contract. Use an EOA." |
| `Paused` | "The vault is paused." |
| ERC20 insufficient | "Not enough BACK. Buy BACK first." |
| user rejected | "Transaction cancelled." |

Parse viem's `ContractFunctionRevertedError` for the custom error name; fall back to the raw message.

### 7.9 Honesty about anti-cheat

The plan does not promise server-authoritative play. It cannot, without a server. The security model is:

- stake at risk
- wall-clock time lock
- per-second rate ceiling
- per-run cap
- daily cap
- per-wallet run limit
- cooldown
- emission reserve floor

The README and the in-game disclaimer must say this plainly. The old `contract.md` §12 already does; keep it.

---

## 8. UI / UX

### 8.1 Screen inventory

| Screen | Contents |
|---|---|
| Boot | logo, loading bar, asset/level status, "click to start" for audio unlock |
| Main menu | title, tagline, Practice / Live, wallet chip, settings, contract, how to play |
| Briefing | duration cards (5/15/30/60), stake, caps, expected payout, enter |
| HUD | timer, BACK, rate cap, radar, stamina, noise, interact prompt, alert vignette, toasts |
| Pause | resume, settings, abandon (with confirmation), menu |
| Results | survived/died, pickups, BACK earned, cap that bound, stake returned, settle/claim, tx hash |
| Wallet | connect, chain, address, balance, allowance, buy BACK |
| Vault | reserve, reserve floor, daily left, runs left, cooldown, total claimed/slashed |
| Contract | token, vault, chain, RPC, explorer, validate/save/clear |
| Settings | quality, sensitivity, FOV, volume, mute, reduced motion, invert Y |
| Unsupported | WebGL missing / no wallet / wrong chain, with recovery steps |

### 8.2 HUD layout

```
┌──────────────────────────────────────────────────────────────┐
│ RUN 12:41 LEFT        BACK 3,240        RATE 25/s  DAILY 246k│
│ ▓▓▓▓▓▓▓▓▓▓░░░░  flow 0.62        [radar]        threat ● ● ○  │
│                                                              │
│                                                              │
│                        crosshair                             │
│                                                              │
│                                                              │
│ STAMINA ▓▓▓▓▓▓░░░░   NOISE ▓▓▓░░      [E] HOLD TO EXTRACT    │
└──────────────────────────────────────────────────────────────┘
```

- Top bar: run timer, BACK, rate cap, daily left.
- Top-right: compact radar (12 m radius) showing walls, tokens, entities, exit direction.
- Bottom-left: stamina + noise bars.
- Bottom-centre: contextual prompt.
- Alert: vignette + pulsing border + "IT SEES YOU" text, not a health bar.
- No permanent minimap; the scanner is a limited tool.

### 8.3 Visual direction

**"Analog decay / found footage."**

| Token | Value |
|---|---|
| `--bg` | `#0b0a06` |
| `--panel` | `rgba(18, 16, 8, 0.82)` |
| `--ink` | `#e8dfc4` |
| `--muted` | `#8e856a` |
| `--amber` | `#e8c35a` |
| `--amber-hot` | `#ffdc7a` |
| `--danger` | `#d65a3a` |
| `--good` | `#8fbf6a` |
| `--line` | `rgba(232, 195, 90, 0.22)` |
| `--mono` | `"IBM Plex Mono", "SFMono-Regular", ui-monospace, monospace` |

- Thin 1 px borders, square corners (2–4 px radius max), no floating cards with big shadows.
- Uppercase labels with wide tracking, tabular numerals for all amounts.
- Menus use a subtle translucent black panel over a blurred live 3D background, not a flat colour.
- Buttons: border-only secondary, solid amber primary; pressed state shifts 1 px, no bounce.
- Motion: flicker, scanline drift, 120–180 ms fades. Respect `prefers-reduced-motion`.
- No stock "cyberpunk" gradients. The palette is yellowed paper, not neon.

### 8.4 Mobile

- Landscape is the primary orientation; portrait gets a warning but still works.
- Left joystick, right look area, buttons: interact, crouch, sprint, flashlight, menu.
- Safe-area insets for notches.
- Quality auto-picks `low` on coarse pointers with ≤ 4 GB / ≤ 4 cores; steps down if fps < 50.
- Tap targets ≥ 44 px.
- Pause on `visibilitychange`.

### 8.5 Accessibility

- Mute and volume, persisted.
- Reduced motion: disable shake, bob, scanlines, chromatic aberration.
- FOV and sensitivity sliders.
- Subtitles for audio cues: "a door hums nearby", "something is breathing".
- Alert uses icon + text + border, not colour alone.
- Keyboard-only menus with visible focus rings.
- No forced pointer lock for menus; only in-game.

---

## 9. Asset pipeline

Full specification in `ASSETS.md`. The rules:

1. **Fallback first.** Every asset slot has a procedural fallback. The game is fully playable before any asset arrives.
2. **Manifest-driven.** `src/config/assets.js` maps logical names to URLs and fallback factories.
3. **Lazy, but not janky.** Critical assets (wallpaper, carpet, ceiling, entity, coin, room tone) load before `playing`. Optional props/audio stream in.
4. **Compressed.** KTX2/Basis for textures, Draco or Meshopt for GLB, OGG for audio.
5. **Budgeted.** Initial asset payload ≤ 8 MB desktop / 5 MB mobile; total repo assets ≤ 40 MB.
6. **Attributed.** `public/assets/CREDITS.md` lists source, author, licence for every file.

---

## 10. Repository migration

### 10.1 Before / after

```
BEFORE                              AFTER
index.html                          app/ (Vite + vanilla JS modules)
contract.md                         contract.md (unchanged)
README.md                           README.md (rewritten)
.gitignore                          .gitignore
                                    legacy/backrooms-singlefile.html
                                    PLAN.md
                                    ASSETS.md
```

### 10.2 Migration steps

1. Move `index.html` → `legacy/backrooms-singlefile.html`; add `legacy/README.md` explaining it is the reference build.
2. Scaffold `app/` with Vite (vanilla template, ES modules).
3. Keep `contract.md` at root as the canonical spec; import ABI strings from `app/src/economy/abi.js`, which cites it.
4. Move PWA assets (`sw.js`, icons, manifest) into `app/public/`, update names.
5. Rewrite `README.md` for the new app: what it is, how to run, how to configure addresses, controls, economy honesty, asset credits.
6. Add `npm run dev`, `build`, `preview`, `test`, `test:e2e`, `lint`, `check` (JSDoc type check, optional).

### 10.3 Deploy

**Decision: Vercel.**

- `vite.config.js` with `base: '/'`.
- SPA rewrite to `index.html`.
- Env vars set in the Vercel dashboard; addresses can also be pasted at runtime.
- No server, no database, no API routes.
- GitHub Pages remains possible later with `base: '/eRC-backroom-game-/'`, but it is not the target.

---

## 11. Testing and QA

### 11.1 Unit (Vitest)

| Area | Tests |
|---|---|
| `LevelGen` | 100 seeds: spawn open, all coins reachable, exits reachable, connectivity, min exit distance, determinism (same seed → same level) |
| `Collision` | circle vs wall, corner push-out, prop AABB, no tunnelling at 4.4 m/s |
| `castRay` / LOS | 10,000 rays vs brute force, worst error < 0.01 |
| `NavGrid` | path exists from every open cell to player cell; no diagonal corner cutting |
| `TimeSystem` | still → 0.02, sprint → ~1.0, monotonic smoothing, run clock unaffected |
| `format` | MAX_SUPPLY exact, parse with commas, round-trip, no `Number` on raw |
| `PracticeLedger` | all 20+ assertions from the previous build |
| `EconomyFacade` | cap clamping, cooldown at settlement, reserve floor, stale run recovery |
| `errors` | every custom error maps to a message |
| `assets` | manifest completeness, fallback exists for every slot |

### 11.2 Integration (Vitest + happy-dom)

- Practice: enter → settle survival → claim; balance identity.
- Practice: enter → settle death → stake slashed.
- Live: mock viem clients; approve → enter → settle → claim; receipt handling; revert mapping.
- Persistence: reload mid-run; run cache restores; stale run triggers abandon.
- Migration: v1 keys → v3 keys.

### 11.3 End-to-end (Playwright)

- Boot → menu renders.
- Practice → briefing → playing → HUD updates.
- Force a coin count via `window.__game` (DEV only) → settle → claim → balance.
- Pause/resume, pointer lock fallback with `?nolock`.
- Mobile viewport: touch controls visible, no overflow.
- Visual snapshots: menu, briefing, HUD, results at 1280×720 and 390×844.
- WebGL smoke: canvas has non-zero pixels; no console errors.

### 11.4 Manual matrix

| Device | Browser | Check |
|---|---|---|
| Desktop | Chrome, Firefox, Safari | 60 fps, pointer lock, audio |
| Laptop integrated GPU | Chrome | quality auto-degrade |
| iPhone | Safari | touch, safe areas, 30 fps |
| Android mid-range | Chrome | touch, 30 fps, no jank |
| No wallet | any | practice fully playable |
| Wrong chain | any | clear switch prompt |
| Rejected tx | any | no stuck UI |
| Tab closed mid-run | any | run restored or abandon offered |

### 11.5 Performance

- `?stats=1` overlay: fps, frame time, draw calls, triangles, textures, JS heap.
- CI budget check via Playwright `evaluate` on a fixed seed and viewport.
- No per-frame allocations in the hot path; reuse vectors and matrices.
- Profile entity count and coin respawn separately.

---

## 12. Milestones

Effort sizes are relative, not calendar promises.

### M0 — Foundation (S)

- Scaffold `app/` with Vite (vanilla template, ES modules).
- Move legacy file; rewrite README.
- Design tokens and base CSS.
- `ui/App.js` + `store.js` + placeholder Menu/Pause/Results screens.
- Canvas mount + `Game` skeleton + render loop.
- Vitest + Playwright configured; CI script.

**Done when:** `npm run dev` shows the menu screens over a cleared Three.js canvas; `npm test` passes; legacy is preserved.

### M1 — World (M)

- `LevelGen` ported and tested over 100 seeds.
- `LevelBuilder` produces merged shell geometry.
- `Collision` grid + props; `castRay` LOS; `NavGrid` flow field.
- Baked light + fixtures + fog.
- Debug flycam and level overlay.

**Done when:** a seed produces a connected, lit, walkable maze; 0 unreachable cells/coins; draw calls < 10 for the shell.

### M2 — Player and feel (M)

- Player movement, stamina, crouch, noise.
- First-person camera, bob, FOV, shake.
- Input + pointer lock + touch controls.
- `TimeSystem` standing/walking/sprinting.
- Footstep audio.

**Done when:** walking/sprinting/crouching feels distinct; standing still visibly freezes the world; touch controls work on a phone viewport.

### M3 — The loop (M)

- Coins: instanced, bob, magnet, pickup, respawn, rate mirror.
- Entities: perception, states, flow-field chase, catch.
- Director: spawn/despawn, difficulty ramp.
- Extraction: doors, hold-to-extract, timer.
- Results: survived/died, pickups, BACK, caps.
- Audio: room tone, alert, chase, death, extract.

**Done when:** a full practice run can be started, played, ended by death and by extraction, with correct results.

### M4 — Economy (L)

- `PracticeLedger` ported with tests.
- `LiveVault` with viem reads/writes, simulate, receipts.
- Wallet connect/switch/listen, balance, allowance, buy.
- Briefing with duration and caps.
- Settle/claim/abandon with status and errors.
- Run cache, recovery, migration.

**Done when:** practice and live share one interface; all caps enforced; a mocked live run completes approve → enter → settle → claim; no raw amount touches `Number`.

### M5 — Art and audio (L, depends on assets)

- Asset manifest and loader with fallbacks.
- Replace procedural wallpaper/carpet/ceiling with user textures.
- Entity GLB integration + animation clips.
- Prop set and exit door.
- Post FX pass, bloom, VHS grade.
- Audio mix and positional cues.

**Done when:** the game reads as Backrooms with assets; fallbacks still work when files are missing; asset budget is met.

### M6 — Polish and performance (M)

- Quality tiers and auto-degrade.
- Mobile layout and touch tuning.
- Accessibility settings.
- Pause on blur, reduced motion.
- Perf profiling, allocation cleanup.
- Visual regression snapshots.

**Done when:** 60 fps desktop / 30 fps mobile on the target matrix; no console errors; a11y settings work.

### M7 — Ship (S)

- Vercel/GH Pages deploy.
- README, screenshots, controls, economy disclaimer.
- Contract address configuration tested.
- Final QA pass and release tag.

**Done when:** a public URL runs the game; practice works with no wallet; live works with a configured vault; docs match reality.

---

## 13. Risks and decisions

### 13.1 Blockers

| Risk | Impact | Mitigation |
|---|---|---|
| **Stillpoint has no licence** | Cannot legally copy its source | Decided: clean-room reimplementation, reference only |
| Contract not deployed/audited | Live mode cannot ship safely | Ship practice first; live behind a config flag until addresses + audit |
| Mainnet gas/friction | Entry/settle/claim cost real ETH | Clear fee display; consider an L2 deployment later (contract is chain-agnostic) |

### 13.2 Design risks

| Risk | Impact | Mitigation |
|---|---|---|
| Time-freeze trivialises danger | Standing still = safe | Wall-clock run timer; standoff rule; no payout while still |
| 60-min runs exhaust coins | Payout falls short of the cap | Coin respawn + 10 BACK per token |
| Procedural levels feel samey | Replayability drops | Biomes (offices/hotel/service/stockroom), prop sets, light moods |
| Entity AI looks robotic | Horror fails | Flow field + steering noise + animation blend; test on real players |
| UI updates hurt fps | Jank | 10 Hz snapshot, targeted text/class patches, CSS variables for high-frequency bars |
| Mobile WebGL heat | Thermal throttling | Low tier, no shadows, capped pixel ratio, auto-degrade |

### 13.3 Decisions settled before M0

1. **Architecture:** vanilla ES modules + Three.js + Vite (Stillpoint's structure), no React. **Decided.**
2. **Stillpoint licence:** clean-room reimplementation, reference only, no copied source. **Decided.**
3. **Time mechanic:** keep "the building only moves when you do" as the signature. **Decided.**
4. **Coin value:** 10 BACK per pickup, aligning a perfect hour with `maxRunReward`. **Decided.**
5. **Deploy target:** Vercel, static output with SPA rewrite. **Decided.**
6. **Asset formats:** GLB + KTX2 + OGG, per `ASSETS.md`; procedural fallbacks until the pack arrives. **Decided.**
7. **Live mode gate:** practice ships first; live stays behind a config flag until addresses and audit are ready. **Decided.**

---

## 14. Definition of done

- A single static build runs from a URL with no server, database, or API.
- Practice mode is fully playable with no wallet.
- Live mode connects an injected wallet, reads the vault, enters, plays, settles, and claims.
- The level is generated from the run seed, fully connected, and every coin is reachable.
- The world freezes when the player stands still; the run clock does not.
- Coins, entities, extraction, death, and results all work.
- All amounts use `BigInt`; no raw token value passes through `Number`.
- Practice arithmetic matches the vault's caps and slashing exactly.
- Mobile touch controls work; quality degrades automatically.
- The game runs with zero supplied assets (procedural fallbacks) and with the supplied asset pack.
- README, `PLAN.md`, `ASSETS.md`, and `contract.md` are consistent.
- The anti-cheat limitation is stated plainly in the UI and docs.

---

## 15. Approval checklist

Before code starts, confirm:

- [x] Vanilla ES modules + Three.js (no React)
- [x] Stillpoint licence path: clean-room
- [x] Time-freeze mechanic retained
- [x] 10 BACK per pickup
- [x] Deploy target: Vercel
- [x] Asset pack scope and formats documented in `ASSETS.md`
- [ ] Live mode gated until contract addresses + audit are ready

Once the last item is confirmed, M0 is a small, reversible scaffold; M1 is the first real milestone.
