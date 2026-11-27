# BACKROOMS — Asset Specification

**Status:** specification for the asset drop
**Applies to:** `app/public/assets/`
**Companion:** `PLAN.md` (§9), `contract.md`

The game must run with **zero supplied assets**. Every slot below has a procedural fallback. Assets improve fidelity; they are never a hard dependency. That rule lets the game be developed, tested, and shipped before the art arrives, and prevents a missing file from breaking a run.

---

## 1. Ground rules

| Rule | Value |
|---|---|
| World scale | 1 unit = 1 metre |
| Up axis | `+Y` |
| Forward axis | `+Z` for models; camera looks down `-Z` (Three.js convention) |
| Model origin | floor centre of the object, unless stated |
| Texture colour space | base colour: sRGB; normal/roughness/metalness/AO: linear |
| Texture dimensions | powers of two |
| Texture tiling | seamless, tested at 2×2 and 4×4 repeats |
| Audio sample rate | 44.1 kHz |
| Audio format | OGG Vorbis (preferred), MP3 fallback |
| Naming | lowercase, underscores, category prefix: `wall_office_diffuse.ktx2` |
| No spaces | use `_` or `-` |
| Credits | every file listed in `public/assets/CREDITS.md` with source + licence |

---

## 2. Directory layout

```
app/public/assets/
├── manifest.json
├── CREDITS.md
├── textures/
│   ├── wall_office_diffuse.ktx2
│   ├── wall_office_normal.ktx2
│   ├── wall_office_orm.ktx2
│   ├── wall_hotel_diffuse.ktx2
│   ├── wall_service_diffuse.ktx2
│   ├── wall_stockroom_diffuse.ktx2
│   ├── floor_carpet_diffuse.ktx2
│   ├── floor_carpet_normal.ktx2
│   ├── floor_carpet_orm.ktx2
│   ├── ceiling_tile_diffuse.ktx2
│   ├── ceiling_tile_normal.ktx2
│   ├── trim_baseboard_diffuse.ktx2
│   ├── decal_stain_01.png
│   ├── decal_stain_02.png
│   ├── decal_damp_01.png
│   ├── light_panel_emissive.png
│   └── vhs_overlay.png
├── models/
│   ├── prop_exit_door.glb
│   ├── prop_fluorescent.glb
│   ├── prop_pillar.glb
│   ├── prop_crate.glb
│   ├── prop_chair.glb
│   ├── prop_pipe.glb
│   ├── prop_wet_floor_sign.glb
│   ├── prop_vent.glb
│   ├── coin_back.glb
│   └── entity_wanderer.glb
├── audio/
│   ├── amb_room_tone.ogg
│   ├── amb_fluorescent.ogg
│   ├── step_carpet_01.ogg … 04.ogg
│   ├── step_concrete_01.ogg … 04.ogg
│   ├── pickup_token_01.ogg … 03.ogg
│   ├── entity_idle_01.ogg
│   ├── entity_alert_01.ogg
│   ├── entity_chase_01.ogg
│   ├── entity_catch.ogg
│   ├── death.ogg
│   ├── extract.ogg
│   ├── ui_click.ogg
│   ├── ui_confirm.ogg
│   ├── ui_error.ogg
│   └── stinger_01.ogg … 03.ogg
├── ui/
│   ├── logo.svg
│   ├── icon_coin.svg
│   ├── icon_wallet.svg
│   ├── icon_sound.svg
│   ├── icon_radar.svg
│   ├── icon_exit.svg
│   ├── menu_background.ktx2
│   └── fonts/
│       └── (licensed woff2, optional)
└── icons/
    ├── icon-192.png
    ├── icon-512.png
    └── icon-maskable-512.png
```

---

## 3. Priority

### P0 — required for the intended look

Without these, the game still runs on fallbacks but will look like a prototype.

| Asset | Notes |
|---|---|
| Wallpaper (one biome) | full PBR set |
| Carpet | full PBR set |
| Ceiling tile | diffuse + normal |
| Fluorescent fixture | model or emissive texture |
| Exit door | model or textured quad |
| Entity | rigged GLB or a high-quality silhouette |
| Coin | model or sprite |
| Room tone | seamless loop |
| Footsteps | 4 carpet variants |
| Pickup | 3 variants |
| Alert / chase / catch | one each |
| Logo + coin/wallet icons | SVG |
| Menu background | 1920×1080 or a 3D scene fallback |

### P1 — variety

| Asset | Notes |
|---|---|
| Three more wall biomes | hotel, service, stockroom |
| Props | pillar, crate, chair, pipe, vent, wet-floor sign |
| Stains/damp decals | 3–5 variants |
| Extra stingers | 3 |
| VHS overlay | 1920×1080 alpha |
| Concrete footsteps | 4 variants |

### P2 — later

| Asset | Notes |
|---|---|
| Second entity species | listener / hound |
| Animated intro | 5–10 s |
| Additional exit door variants | 2 |
| Localised UI strings | if needed |

---

## 4. Texture specification

### 4.1 PBR sets

Each surface gets:

| Map | Suffix | Colour space | Notes |
|---|---|---|---|
| Base colour | `_diffuse` | sRGB | no baked lighting, no strong AO |
| Normal | `_normal` | linear | OpenGL-style (+Y up), subtle |
| Occlusion/Roughness/Metalness | `_orm` | linear | R = AO, G = roughness, B = metalness |

If ORM is too much work, ship `_roughness` (linear, grayscale) and skip metalness for non-metal surfaces.

### 4.2 Surfaces

| Surface | Resolution | World tile | Notes |
|---|---|---|---|
| Wallpaper | 2048² | 2.4 m × 2.8 m | vertical repeat; pattern must not visibly seam at 2.4 m |
| Carpet | 2048² | 2.4 m × 2.4 m | directional grain; damp patches subtle |
| Ceiling tile | 1024² | 1.2 m × 1.2 m | 2×2 tiles per texture; grid lines included |
| Baseboard | 512² | 1.2 m × 0.15 m | optional; procedural fallback is fine |
| Concrete | 1024² | 2.4 m × 2.4 m | for service corridors |
| Door | 1024² | one door face | includes frame, handle, EXIT sign area |
| Light panel | 512² | one panel | emissive only; near-white with slight green tint |
| Decals | 1024² PNG | projected | alpha, no baked shadow |

### 4.3 Style direction

- **Wallpaper:** yellowed, aged, slightly green; vertical stripe or damask; water stains at the base; no crisp vector patterns.
- **Carpet:** damp brown-grey, short pile, directional wear paths, darker at edges.
- **Ceiling:** off-white acoustic tile, sagging, water rings, visible grid.
- **Light:** cool white with a green cast, not blue; slight flicker is shader-driven, not baked.
- **Exit:** institutional green-white, minimal, no branded signage.
- **Overall:** low contrast, desaturated, warm shadows. Avoid neon, chrome, sci-fi panels, and "creepy red".

### 4.4 Technical

- Prefer **KTX2 / Basis Universal** for textures. Keep PNG/JPG fallbacks only if the loader supports them.
- Enable mipmaps and anisotropic filtering (8× or 16×).
- Texture memory budget: ≤ 80 MB high, ≤ 32 MB low.
- Low tier can drop normal maps and use 1024² base colour.
- Do not bake lighting into base colour. The renderer bakes light into vertex colours and post FX.

---

## 5. Model specification

### 5.1 Common

| Property | Value |
|---|---|
| Format | GLB (binary glTF 2.0) |
| Compression | Draco or Meshopt |
| Up | +Y |
| Scale | metres |
| Origin | floor centre (props, entity), centre (coin) |
| Forward | +Z |
| Materials | PBR metallic-roughness; no custom shaders |
| Textures | embedded or referenced KTX2 |
| Triangle budget | see per asset |

### 5.2 Props

| Model | Tris | Size (m) | Notes |
|---|---|---|---|
| `prop_exit_door` | ≤ 3,000 | 0.95 × 2.10 × 0.12 | origin floor centre; +Z front; separate handle node optional |
| `prop_fluorescent` | ≤ 800 | 1.20 × 0.12 × 0.30 | emissive panel material named `Emissive` |
| `prop_pillar` | ≤ 1,500 | 0.60 × 2.80 × 0.60 | concrete or painted |
| `prop_crate` | ≤ 1,000 | 0.80 × 0.80 × 0.80 | wood/metal |
| `prop_chair` | ≤ 1,500 | 0.50 × 0.90 × 0.50 | office chair or stacking chair |
| `prop_pipe` | ≤ 600 | 0.15 × 2.80 × 0.15 | vertical or horizontal variant |
| `prop_wet_floor_sign` | ≤ 800 | 0.30 × 0.65 × 0.30 | yellow, readable at 2 m |
| `prop_vent` | ≤ 500 | 0.60 × 0.60 × 0.05 | wall/ceiling |

Props must be **static-friendly**: no skeletal animation, no particle systems, no scripts.

### 5.3 Coin

| Property | Value |
|---|---|
| File | `coin_back.glb` |
| Tris | ≤ 300 |
| Size | 0.24 m diameter, 0.03 m thick |
| Origin | centre |
| Material | emissive gold; emissive intensity driven by code |
| Orientation | face normal +Z; the game billboards or spins it |

If a model is not available, a sprite sheet works: 4 frames of a spinning coin, 256×256 each, horizontal strip, transparent PNG.

### 5.4 Entity

| Property | Value |
|---|---|
| File | `entity_wanderer.glb` |
| Height | 1.90 m |
| Tris | 8,000–12,000 |
| Bones | ≤ 32 |
| Rig | humanoid, T-pose or A-pose |
| Clips | `idle`, `walk`, `run`, `lunge`, `death` |
| Root motion | **off** (the game drives position) |
| Materials | one or two PBR materials; dark, non-reflective |
| Face | no gore; two faint emissive eye points are enough |

Clip notes:

- `idle`: 2–4 s loop, subtle sway, occasional head twitch.
- `walk`: 1 s loop, 0.7 m/s stride.
- `run`: 0.7 s loop, 3.2 m/s stride.
- `lunge`: 0.6 s, one-shot.
- `death`: 1.2 s, one-shot; can be a collapse.

If no rigged model is available, supply a **static silhouette** (≤ 4,000 tris) and the game will animate it procedurally. This is the preferred fallback, not a blocker.

---

## 6. Audio specification

### 6.1 Format and loudness

| Property | Value |
|---|---|
| Format | OGG Vorbis, quality 5–6 |
| Sample rate | 44.1 kHz |
| Channels | mono for SFX, stereo for ambience |
| Peak | −1 dBFS |
| Integrated loudness | −16 LUFS for ambience/music beds; −12 LUFS for stingers |
| Loop points | sample-accurate, no click; test 5 loops |
| Silence | trim leading/trailing silence |

### 6.2 Cues

| Cue | Length | Loop | Notes |
|---|---|---|---|
| `amb_room_tone` | 60–120 s | yes | 50 Hz hum, air handling, distant building creaks; no melody |
| `amb_fluorescent` | 8–15 s | yes | buzzy, 60/120 Hz harmonics; slight instability |
| `step_carpet_01…04` | 0.2–0.4 s | no | soft thud, fabric; vary weight |
| `step_concrete_01…04` | 0.2–0.4 s | no | sharper, short tail |
| `pickup_token_01…03` | 0.15–0.3 s | no | warm blip, not a slot-machine chime |
| `entity_idle_01` | 2–4 s | yes | low growl/breath, mostly sub-bass |
| `entity_alert_01` | 0.5–1.0 s | no | inhale + rising tone |
| `entity_chase_01` | 2–4 s | yes | layered breath/distortion, loopable |
| `entity_catch` | 1.0–1.5 s | no | impact + tape-stop |
| `death` | 1.5–2.5 s | no | descending sweep, room collapse |
| `extract` | 1.5–2.5 s | no | warm chord + latch + relief |
| `ui_click` | 0.05 s | no | dry, quiet |
| `ui_confirm` | 0.15 s | no | two-note |
| `ui_error` | 0.2 s | no | low buzz |
| `stinger_01…03` | 1–2 s | no | rare, non-melodic |

No licensed music. No jump-scare screaming unless the player explicitly enables "intense audio". Keep the default unsettling, not painful.

### 6.3 Positional audio

The game uses stereo panning based on camera-relative direction, with distance attenuation. Mono files are required for positional cues. Ambience is stereo and non-positional.

---

## 7. UI assets

| Asset | Format | Size | Notes |
|---|---|---|---|
| `logo.svg` | SVG | viewBox 0 0 512 128 | wordmark "BACKROOMS" or "LEVEL 0"; monochrome or amber |
| `icon_coin.svg` | SVG | 24×24 | simple token, readable at 16 px |
| `icon_wallet.svg` | SVG | 24×24 | |
| `icon_sound.svg` | SVG | 24×24 | on/off states |
| `icon_radar.svg` | SVG | 24×24 | |
| `icon_exit.svg` | SVG | 24×24 | |
| `menu_background.ktx2` | KTX2 | 1920×1080 | optional; the live 3D menu is the default |
| Fonts | WOFF2 | — | only if licensed; otherwise use system mono |

UI icons must be single-colour (currentColor) so the design tokens can tint them.

---

## 8. Manifest

`app/public/assets/manifest.json`:

```json
{
  "version": 1,
  "textures": {
    "wall_office": {
      "diffuse": "textures/wall_office_diffuse.ktx2",
      "normal": "textures/wall_office_normal.ktx2",
      "orm": "textures/wall_office_orm.ktx2",
      "tile": [2.4, 2.8],
      "fallback": "procedural:wallpaper"
    },
    "floor_carpet": {
      "diffuse": "textures/floor_carpet_diffuse.ktx2",
      "normal": "textures/floor_carpet_normal.ktx2",
      "orm": "textures/floor_carpet_orm.ktx2",
      "tile": [2.4, 2.4],
      "fallback": "procedural:carpet"
    },
    "ceiling_tile": {
      "diffuse": "textures/ceiling_tile_diffuse.ktx2",
      "normal": "textures/ceiling_tile_normal.ktx2",
      "tile": [1.2, 1.2],
      "fallback": "procedural:ceiling"
    }
  },
  "models": {
    "exit_door": { "src": "models/prop_exit_door.glb", "fallback": "procedural:door" },
    "fluorescent": { "src": "models/prop_fluorescent.glb", "fallback": "procedural:fixture" },
    "coin": { "src": "models/coin_back.glb", "fallback": "procedural:coin" },
    "entity": { "src": "models/entity_wanderer.glb", "fallback": "procedural:entity" }
  },
  "audio": {
    "room_tone": { "src": "audio/amb_room_tone.ogg", "loop": true, "fallback": "synth:room" },
    "fluorescent": { "src": "audio/amb_fluorescent.ogg", "loop": true, "fallback": "synth:buzz" },
    "step_carpet": { "src": ["audio/step_carpet_01.ogg", "audio/step_carpet_02.ogg", "audio/step_carpet_03.ogg", "audio/step_carpet_04.ogg"], "fallback": "synth:step" },
    "pickup": { "src": ["audio/pickup_token_01.ogg", "audio/pickup_token_02.ogg", "audio/pickup_token_03.ogg"], "fallback": "synth:pickup" },
    "entity_alert": { "src": "audio/entity_alert_01.ogg", "fallback": "synth:alert" },
    "entity_chase": { "src": "audio/entity_chase_01.ogg", "loop": true, "fallback": "synth:chase" },
    "death": { "src": "audio/death.ogg", "fallback": "synth:death" },
    "extract": { "src": "audio/extract.ogg", "fallback": "synth:extract" }
  },
  "ui": {
    "logo": "ui/logo.svg",
    "coin": "ui/icon_coin.svg",
    "wallet": "ui/icon_wallet.svg",
    "sound": "ui/icon_sound.svg",
    "radar": "ui/icon_radar.svg",
    "exit": "ui/icon_exit.svg"
  }
}
```

Rules:

- Paths are relative to `/assets/`.
- Every entry has a `fallback`. A missing file is a warning, not a crash.
- `tile` is `[metres_u, metres_v]`; the builder computes UVs from world position.
- No asset may be required for `generateLevel()` or `PracticeLedger` tests.

---

## 9. Loading strategy

| Phase | Assets | Behaviour |
|---|---|---|
| Boot | manifest, logo, font, wall/floor/ceiling diffuse, coin, entity, room tone | blocking; progress bar |
| Play start | normal/ORM maps, props, exit door, footsteps | async; procedural until ready |
| Idle | extra biomes, stingers, decals | background; no run impact |
| On demand | low/high texture variants, second entity | lazy |

If a critical asset fails after 8 s, log a warning and continue with fallbacks. Never block the menu on an asset.

---

## 10. Fallback matrix

| Slot | Procedural fallback |
|---|---|
| Wallpaper | canvas-generated yellow stripes + grain + stains (legacy recipes) |
| Carpet | noise + fibre streaks + damp blobs |
| Ceiling | tile grid + water rings |
| Baseboard | flat dark strip |
| Exit door | box + emissive green sign |
| Fluorescent | emissive plane + simple frame |
| Pillar/crate/chair/pipe | boxes/cylinders with flat materials |
| Coin | low-poly cylinder with emissive gold material |
| Entity | dark capsule/humanoid silhouette with two emissive eyes |
| Room tone | 50 Hz oscillator + filtered noise + LFO |
| Fluorescent buzz | band-passed noise |
| Footsteps | filtered noise burst |
| Pickup | sine blip with rising pitch |
| Alert/chase | oscillator + noise envelope |
| Death | descending saw + noise |
| Extract | chord + latch |
| Logo | text wordmark in CSS |
| Icons | inline SVG paths |

The fallback implementations live in `src/config/assets.ts` and reuse the legacy canvas/Audio recipes where sensible.

---

## 11. Budgets

| Bucket | Desktop high | Mobile low |
|---|---|---|
| Initial load | ≤ 8 MB | ≤ 5 MB |
| Total assets | ≤ 40 MB | — |
| Textures | ≤ 80 MB VRAM | ≤ 32 MB VRAM |
| Models | ≤ 12 MB | ≤ 6 MB |
| Audio | ≤ 6 MB | ≤ 4 MB |
| UI | ≤ 500 KB | ≤ 500 KB |
| Single texture | ≤ 8 MB | ≤ 2 MB |

If the pack exceeds budget, the loader picks the lower mip and logs a warning. Do not silently ship a 100 MB first load.

---

## 12. Coordinate and naming conventions in code

```ts
// world units are metres
const CELL = 2.4;
const WALL_H = 2.8;
const EYE_H = 1.65;
const COIN_Y = 0.85;
const COIN_RADIUS = 0.12;
const EXIT_SIZE = { w: 0.95, h: 2.10, d: 0.12 };
const ENTITY_HEIGHT = 1.90;
```

- Wall UVs are generated from world distance, not model UVs.
- Props are placed by their floor origin; the builder offsets by half-height only if the model origin is centred.
- If a model's origin is centred, set `"origin": "center"` in the manifest and the loader compensates.

---

## 13. Delivery checklist

Before dropping assets in:

- [ ] Files follow the directory layout and naming convention.
- [ ] Textures are power-of-two, seamless, and tested at 2×2/4×4.
- [ ] Normal maps are OpenGL-style (+Y up).
- [ ] Models are GLB, metres, +Y up, +Z forward, origin at floor centre unless specified.
- [ ] Entity has `idle`, `walk`, `run`, `lunge`, `death` clips and no root motion.
- [ ] Audio loops are click-free and normalized.
- [ ] No licensed music or unlicensed textures.
- [ ] `CREDITS.md` lists source, author, licence for every file.
- [ ] `manifest.json` is valid JSON and every path exists.
- [ ] Total size is within budget.
- [ ] The game runs with the folder renamed to `assets_missing/` (fallback test).

---

## 14. What not to send

- Unity/Unreal project files.
- FBX/OBJ/BLEND source scenes (GLB only, unless we agree otherwise).
- 4K textures for every surface.
- Text baked into textures (UI text must be live).
- Copyrighted Backrooms artwork from other creators without a licence.
- Audio with vocals or music loops that fight the room tone.
- Models with more than 50k triangles for a prop.
- Anything that requires a custom shader to look right.

---

## 15. Minimum viable asset drop

If the full pack is too much, send this and the game will already look intentional:

1. `wall_office_diffuse` + `normal` (2048²)
2. `floor_carpet_diffuse` + `normal` (2048²)
3. `ceiling_tile_diffuse` (1024²)
4. `prop_exit_door.glb`
5. `coin_back.glb`
6. `entity_wanderer.glb` with `idle`/`walk`/`run`
7. `amb_room_tone.ogg` (60 s loop)
8. `step_carpet_01…04.ogg`
9. `pickup_token_01…03.ogg`
10. `entity_alert_01.ogg`, `entity_chase_01.ogg`, `entity_catch.ogg`
11. `logo.svg`, `icon_coin.svg`

Everything else can arrive later without blocking development.
