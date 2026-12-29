# Fresenal Theodolite

A complete 2D optical alignment & coastal lighthouse simulation game built with **HTML5 Canvas**, **CSS3**, **ES6 JavaScript Modules**, **Node.js**, **Express.js**, and **MySQL** (with automatic `localStorage` offline fallback).

## Features (Phases 1–21)

- **Core 2D Game Engine:** `requestAnimationFrame` loop with clamped `dt`, DPR-aware resizing, `EventBus`, `InputManager` (keyboard, mouse & wheel), `SceneManager`, and pure geometry/raycasting `Physics` engine.
- **Coastal Lighthouse Main Menu:** Animated twilight sky, twinkling stars, moon halo, distant islands, rocky cliffs, deep chasm, rotating Fresnel lantern beam, layered ocean waves, sea spray particles, and Web Audio ambience.
- **Interactive Theodolite & Transit Scope:** Dual-axis aiming (horizontal azimuth + vertical prism elevation), optical stadia reticle, live `ΔAZ` / `ΔEL` error readout, target diamond indicator, and calibration lock gauge.
- **Laser Beam & Viaduct Construction:** Raycasted beams with 5 distinct visual states (`standby`, `scanning`, `aligned`, `misaligned`, `blocked`), glowing spark particles, obstacle scatter sparks, and animated truss viaduct bridges built only on valid aligned locks.
- **Rotating 360° Lighthouse Spotlight:** Smooth volumetric cone that dynamically restricts beacon visibility and fades shadowed nodes.
- **Animated Sea Fog Refraction:** Moving coastal fog bands that distort laser beam angles on Level 2 (disabled in Level 1), plus drifting mist particles.
- **Two Playable Coastal Sectors:**
  - **Level 1 — Lighthouse Calibration:** Single-screen guided intro with 1 central theodolite, 1 chasm, 2 beacons (`B-01`, `B-02`), zero sea fog refraction, and a replayable 5-step interactive tutorial (`H` hide, `T` replay).
  - **Level 2 — Prism Ridge:** Advanced challenge with 5 beacons, 2 chasms, 3 obstacles, active fog refraction bands, storm intensity surges, narrowing spotlight cone, unstable laser jitter, Fog Danger Meter, and a `2:30` countdown timer.
- **Professional HUD & Game States:** Real-time score, precision alignment bonuses, penalties, alignment percentage, beacon/viaduct counters, objective progress bar, and full `playing` / `paused` / `completed` / `gameover` overlays.
- **Web Audio Sound System:** LFO-modulated rolling ocean waves, hover/click chimes, laser toggle sweep, beacon lock chord, victory arpeggio, descending foghorn failure tone, and penalty click.
- **Player Dashboard, Leaderboard & Persistence:** MySQL (`fresenal_theodolite`) backend with Express REST APIs, player stats, achievements, filterable leaderboard, and automatic `localStorage` fallback when offline.

## Controls

| Action | Control |
| --- | --- |
| Move Player | `W A S D` / Arrow Keys |
| Rotate Azimuth | Mouse or `Q` / `E` (hold `Shift` for fine aim) |
| Adjust Elevation | Mouse Wheel or `[` / `]` (`C` to level to `0°`) |
| Select Beacon Node | Left-Click Beacon / `Tab` / `1`–`5` |
| Reposition Theodolite | Right-Click open ground or press `F` near scope |
| Toggle Laser | `Space` or Left-Click open ground |
| Toggle Transit Scope | `V` |
| Toggle Spotlight Sweep | `L` |
| Tutorial (Level 1) | `H` (hide/show) / `T` (replay) |
| Pause / Reset / Next / Menu | `P` / `R` / `N` / `Esc` |

## Setup & Running Locally

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment (`.env`)
Copy `.env.example` to `.env` and update your MySQL credentials if using a local database:
```env
PORT=3000
HOST=localhost
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=fresenal_theodolite
```

### 3. Initialize MySQL Database (Optional — `localStorage` fallback works without it)
```sql
source backend/sql/schema.sql;
```

### 4. Start the Server
```bash
# Development (auto-reload)
npm run dev

# Production
npm start
```
Open **`http://localhost:3000`** in your browser.

## REST API Endpoints

- `GET /api/health` — Server status and live MySQL connection check
- `POST /api/players` — Create or update player profile
- `GET /api/players/:username/progress` — Player stats, level progress, and recent runs
- `POST /api/scores` — Save a completed or failed game score & upsert `level_progress`
- `GET /api/scores?levelId=&limit=` — Retrieve sorted leaderboard scores
- `GET /api/observations` & `POST /api/observations` — Surveying observation records

## Project Structure

```text
FRESENAL THEODOLITE/
├── backend/
│   ├── config/          # env.js, db.js
│   ├── controllers/     # health, observations, players, scores
│   ├── middleware/      # requestLogger, errorHandler
│   ├── routes/          # Express route modules
│   ├── sql/schema.sql   # MySQL database schema (fresenal_theodolite)
│   └── server.js        # Express entry point
├── frontend/
│   ├── css/             # reset, variables, styles, menu, dashboard
│   ├── js/
│   │   ├── engine/      # Game, EventBus, InputManager, Scene, SceneManager, Physics, SoundManager
│   │   ├── entities/    # Player, Theodolite, Laser, Beacon, Viaduct, TransitScope, LighthouseSpotlight, Fog, HUD
│   │   ├── scenes/      # TitleScene, PlayScene
│   │   ├── services/    # api.js, progressStore.js
│   │   ├── ui/          # MenuController, Tutorial, DashboardModal
│   │   ├── utils/       # angles.js
│   │   ├── world/       # CoastalEnvironment, Level
│   │   └── main.js      # Frontend bootstrap
│   └── index.html
├── .env.example
├── package.json
└── README.md
```
