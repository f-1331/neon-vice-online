# Neon Vice Online

A complete, high-performance browser-based 3D online multiplayer game inspired by 1980s GTA Vice City, built specifically for PC and laptop browsers (keyboard + mouse).

## Key Features
- **80s Synthwave Main Menu & Server Browser:**
  - Nickname & 6 selectable 1980s Miami character outfits
  - Create **Public** or **Private (Password-Protected)** rooms (`scrypt`-hashed passwords, 2–20 max players)
  - Real-time Server Browser with Refresh, Lock badges, live player counts, and Quick Join
  - **Host Controls:** Host badge, kick players from Scoreboard or Pause menu, and edit room settings live
- **Procedural 1980s Miami 3D World (60 FPS):**
  - Sunset/twilight GLSL skybox + striped retro sun over an animated shimmering ocean
  - Golden beach shoreline with umbrellas & lifeguard towers, neon-trimmed boardwalk, multi-lane roads with crosswalks
  - Ocean Drive Art Deco pastel hotels with glowing neon signs (`OCEAN VIEW`, `PALM PLAZA`, `MALIBU CLUB`, `NEON PALACE`, etc.) and Downtown skyline
  - `InstancedMesh` palm trees and street lamps + spatial-grid AABB collision with smooth wall sliding
- **80s Retro Vehicles & Arcade Drift Physics:**
  - 10 procedural 1980s sports cars & convertibles (`Infernus GT`, `Cheetah Spider`, `Stinger Turbo`) with neon underglow, rotating/steering wheels, and brake/drift lights
  - `F` or `E` to enter/exit, `W/S` accelerate/reverse, `A/D` steer, `Space` handbrake drift with neon tire smoke, car-to-building and car-to-car collisions, synced across all players at 25Hz
- **Combat, Weapons & Kill Feed:**
  - `1` Fists, `2` Vice 9mm Pistol, `3` Neon SMG (full-auto) with 3D hand models, muzzle flashes, glowing bullet tracers, impact sparks, and procedural Web Audio SFX (`M` to mute)
  - Raycast hit detection stopped by buildings, 100 HP health bar, crimson damage flash, hitmarkers, Kill Feed, and automatic 3-second safe-point respawn
- **Vice City HUD:**
  - Top-right: Health bar, weapon slots & ammo/reload bar, room count & ping
  - Bottom-left: Rotating circular **Minimap / Radar** showing roads, buildings, players, and nearby vehicles
  - Bottom-right: Retro digital **Speedometer** with `DRIFT` indicator when driving (or district name on foot)
  - Top-left: Toggleable **In-Game Chat** (`T`) + **Kill Feed**
  - `Tab`: Live Scoreboard with Kills/Deaths and Host controls

---

## Monorepo Structure

```text
├── client/          # React + Vite + Tailwind CSS + Three.js frontend (deploy to Vercel)
├── server/          # Node.js + Express + Socket.io backend (deploy to Render)
├── render.yaml      # Optional Render Blueprint for one-click backend setup
└── package.json     # Root helper scripts
```

---

## Run Locally (PC / Laptop)

### Prerequisites
- **Node.js 20+** and **npm**

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Optional Local `.env` Files
Default values work out of the box (`http://localhost:3001` and `http://localhost:5173`). To override:
- Copy `server/.env.example` → `server/.env`
- Copy `client/.env.example` → `client/.env`

### 3. Start Server & Client (2 terminals)
Terminal 1 — Multiplayer Server:
```bash
cd server
npm run dev
```

Terminal 2 — 3D Web Client:
```bash
cd client
npm run dev
```

Open **http://localhost:5173** in two browser tabs to test multiplayer, driving, and combat locally!

### 4. Tests & Production Build
```bash
npm test --prefix server
npm run build --prefix client
```

---

## Controls (PC / Laptop)

| Key / Input | Action |
|---|---|
| `Click` viewport | Lock mouse pointer / Shoot (when locked) |
| `Mouse Move` | Orbit third-person camera |
| `W A S D` | Move on foot / Drive vehicle |
| `Left Shift` | Sprint (on foot) |
| `Space` | Jump (on foot) / Handbrake Drift (driving) |
| `F` or `E` | Enter / Exit nearby unoccupied vehicle |
| `1` / `2` / `3` or Wheel | Switch weapon (Fists / Vice 9mm / Neon SMG) |
| `R` | Reload current weapon |
| `T` / `Enter` | Open / Send In-Game Chat |
| `Hold Tab` | Scoreboard (Kills/Deaths & Host Kick) |
| `M` | Toggle procedural audio SFX mute |
| `ESC` | Unlock mouse / Pause menu & Host Room Settings |

---

## Deploy Online (Zero-VPN Play via Render + Vercel)

Deploy `/server` to **Render** and `/client` to **Vercel** so friends can play together online via one public URL.

### Step 1: Push Repository to GitHub
Push this monorepo to a GitHub repository.

### Step 2: Deploy `/server` to Render
1. Open [Render Dashboard](https://dashboard.render.com/) → **New +** → **Web Service** (or **New Blueprint Instance** to read `render.yaml`).
2. Connect your GitHub repository.
3. Configure service settings:
   - **Root Directory:** `server`
   - **Runtime:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/health`
4. Add Environment Variables:
   - `NODE_ENV` = `production`
   - `CLIENT_URL` = *(set temporarily to `http://localhost:5173`, then update to your Vercel URL in Step 4)*
5. Deploy and copy your Render URL (e.g., `https://neon-vice-online-server.onrender.com`).

### Step 3: Deploy `/client` to Vercel
1. Open [Vercel Dashboard](https://vercel.com/new) → **Import Git Repository**.
2. Configure project settings:
   - **Root Directory:** `client`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add Environment Variable:
   - `VITE_SERVER_URL` = your Render backend URL (no trailing slash).
4. Click **Deploy** and copy your live Vercel URL (e.g., `https://neon-vice-online.vercel.app`).

### Step 4: Set Production CORS on Render
1. Go back to Render → your backend service → **Environment**.
2. Set `CLIENT_URL` to your exact Vercel URL (e.g., `https://neon-vice-online.vercel.app`).
3. Save changes (Render restarts automatically). Share your Vercel URL with friends and play!
