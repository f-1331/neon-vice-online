# Neon Vice Online

A high-performance, 60 FPS browser-based 3D online multiplayer game inspired by **1986 GTA Vice City**, built specifically for PC & laptop browsers (keyboard + mouse + gamepad) with **100% original procedural Three.js 3D models** (zero external `.glb` dependencies).

**Live Production URL:** https://neon-vice-online.vercel.app

---

## Key Features

### 1. Live Zero-VPN Online Multiplayer & Clean Server Browser
- **Instant Public & Private Rooms:** Powered by Vercel Serverless `/api/rooms` + WebRTC PeerJS P2P (with optional dedicated Socket.io backend on Render via `render.yaml`).
- **One-Click Public Join:** Public servers appear automatically in the live Server Browser — no confusing room codes required. Private rooms show a Lock badge and prompt for a password when joining.
- **Direct Invite Links:** Copy a direct `/?room=...` invite link from the top-right HUD.
- **Host Controls & Server Authority:** Kick players, edit room settings live, `scrypt`-hashed passwords, 2–20 max players, Vehicle HP & 8s respawn, Killstreak 3 (`$500` Vice Bounty), and safe chat slash commands (`/help`, `/players`, `/unstuck`, Host-only `/clear`).
- **Solo Story Mode + Save Manager:** Instant offline/solo play with `localStorage` persistence + JSON Save Export/Import.

### 2. 100% Original Procedural 1986 Miami 3D World (60 FPS)
- **Sculpted 1986 Characters & Vehicles:**
  - Tommy Vercetti floral Hawaiian shirt (`hibiscus + palm print`), tailored pastel suits, Wayfarer aviators, articulated walk/sprint/jump/attack animations, live rotating 3D Main Menu character preview.
  - 3 sculpted clearcoat retro icons (`Infernus GT` Countach/Testarossa, `Cheetah Spider` convertible, `Stinger Turbo` fastback) with tinted interiors, animated pop-up headlights, `VICE 86` license plates, neon underglow, Turbo Nitro flames, and 5-spoke wheels with red brake calipers.
- **Vice City Landmarks & Skyline:**
  - Circling 3D **`VCPD AIR 1` Patrol Helicopter** with spinning rotors, red/blue strobes, and volumetric cyan searchlight sweeping the streets.
  - **Bayfront West Marina & Rotating Neon Lighthouse** with moored speedboats.
  - **Malibu Club** outdoor 120 BPM pulsing neon dancefloor & skyward lasers.
  - **Giant Animated Downtown Rooftop Billboards** (`VICE BEACH 86`, `SUNSET EXPRESS`, `VICE FM 98.6`).
  - **Ocean Drive** Art Deco hotels with 3D balconies, striped awnings, glowing lobbies, serrated GPU-swaying palm trees, Ocean Beach Pier, AI traffic with obstacle avoidance, and strolling beachfront citizens.
- **Stunt Ramps & 20 Hidden Packages:**
  - 8 glowing synthwave **Stunt Ramps** with real airborne jump physics and `INSANE STUNT BONUS +$400!` rewards.
  - 20 glowing **Hidden Packages** (`+$250` each, saved automatically across sessions).
- **Dynamic Weather, Camera Director & VFX:**
  - 3 Sky Atmospheres (`L`), toggleable **Tropical Neon Rain** (`K`) with ambient rain audio, circling sunset seagulls, and twilight firefly motes.
  - **Camera Director**: 3 smooth spring-damped modes (`V`: Standard TPS / Close Aim / Cinematic Wide), Rear-View Mirror (`Hold C`), dynamic speed/nitro FOV, and trauma camera shake.
  - Pooled muzzle flash `PointLight`, glowing tracers, wall-scrape sparks, fading asphalt tire skid marks, soft radial vapor trails, and floating damage/cash popups.
- **5-Chapter Story Campaign, VCPD Police AI & 5-Station 80s Radio:**
  - 5 progressive story missions (*The Neon Syndicate*), 5-Star Wanted system with VCPD Cruisers, Officers & SWAT, Pay 'n' Spray garage, Vice Stash Shop (`B`), and 5 procedural Web Audio 80s synthwave radio stations (`J`).

---

## Controls (PC / Laptop)

| Key / Input | Action |
|---|---|
| `Click` viewport / `Right-Drag` | Lock mouse / Shoot / Free-look camera |
| `W A S D` / Arrow Keys | Move on foot / Drive vehicle |
| `Left Shift` | Sprint (on foot) / **Turbo Nitro** (driving) |
| `Space` | Jump (on foot) / **Handbrake Drift** (driving) |
| `F` or `E` | Enter / Exit nearby unoccupied vehicle |
| `H` | Car Horn |
| `V` | Cycle Camera Mode (`Standard TPS` / `Close Aim` / `Cinematic Wide`) |
| `Hold C` | Look Behind (Rear-View Mirror) |
| `1` / `2` / `3` or Wheel | Switch weapon (`Fists` / `Vice 9mm` / `Neon SMG`) |
| `R` | Reload current weapon |
| `B` | Open Vice Stash Shop (Armor, Medkit, Bribe, Nitro Refill) |
| `J` | Cycle 5-Station 80s Synthwave Radio |
| `L` | Cycle Sky Atmosphere (Sunset / Twilight / Midnight) |
| `K` | Toggle Tropical Neon Rain + Ambient Rain Audio |
| `M` | Mute / Unmute Audio |
| `T` / `Enter` | In-Game Chat (`/help`, `/players`, `/unstuck`, `/clear`) |
| `Hold Tab` | Scoreboard (Kills, Deaths, Host Kick) |
| `ESC` | Pause Menu, Graphics Quality, Save Export/Import & Host Settings |

---

## Monorepo Structure

```text
├── client/          # React + Vite + Tailwind CSS + Three.js + Vercel /api/rooms
├── server/          # Node.js + Express + Socket.io authoritative server (optional Render deploy)
├── render.yaml      # One-click Render Blueprint for dedicated Socket.io backend
└── package.json     # Root helper scripts
```

---

## Run Locally (PC / Laptop)

### Prerequisites
- **Node.js 20+** and **npm**

```bash
npm run install:all
```

Start both servers in two terminals:
```bash
# Terminal 1 — Multiplayer Socket.io Server
cd server && npm run dev

# Terminal 2 — 3D Web Client
cd client && npm run dev
```

Open **http://localhost:5173** in two browser tabs to play locally.

### Tests & Production Build
```bash
npm test --prefix server
npm run build --prefix client
```

---

## Deploy Online (Vercel + Optional Render)
- **Client + Room Directory (Vercel):** Deploy `client/` to Vercel (`vercel deploy client --prod`). Public/Private multiplayer works immediately via `/api/rooms` + PeerJS WebRTC.
- **Dedicated Socket.io Server (Optional Render):** Import the repo via `render.yaml`, set `CLIENT_URL` to your Vercel URL, and set `VITE_SERVER_URL` on Vercel to your Render URL.
