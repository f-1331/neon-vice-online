# Solmar Nights

A high-performance, 60 FPS browser-based 3D online multiplayer game inspired by **1986 Solmar**, built specifically for PC & laptop browsers (keyboard + mouse + gamepad) with **100% original procedural Three.js 3D models** (zero external `.glb` dependencies).

**Live Production URL:** https://neon-vice-online.vercel.app

---

## Key Features

### 1. Live Zero-VPN Online Multiplayer & Clean Server Browser
- **Instant Public & Private Rooms:** Powered by Vercel Serverless `/api/rooms` + WebRTC PeerJS P2P (with optional dedicated Socket.io backend on Render via `render.yaml`).
- **One-Click Public Join:** Public servers appear automatically in the live Server Browser — no confusing room codes required. Private rooms show a Lock badge and prompt for a password when joining.
- **Direct Invite Links:** Copy a direct `/?room=...` invite link from the top-right HUD.
- **Host Controls & Server Authority:** Kick players, edit room settings live, `scrypt`-hashed passwords, 2–20 max players, Vehicle HP & 8s respawn, Killstreak 3 (`$500` Solmar Bounty), and safe chat slash commands (`/help`, `/players`, `/unstuck`, Host-only `/clear`).
- **Solo Story Mode + Save Manager:** Instant offline/solo play with `localStorage` persistence + JSON Save Export/Import.

### 2. 100% Original Procedural 1986 Miami 3D World (60 FPS)
- **Sculpted 1986 Characters & Vehicles:**
  - Night Courier floral Hawaiian shirt (`hibiscus + palm print`), tailored pastel suits, Wayfarer aviators, articulated walk/sprint/jump/attack animations, live rotating 3D Main Menu character preview.
  - 3 sculpted clearcoat retro icons (`Vulcano GT` Countach/Testarossa, `Falcata Spider` convertible, `Mistral Turbo` fastback) with tinted interiors, animated pop-up headlights, `SOLMAR 86` license plates, neon underglow, Turbo Nitro flames, and 5-spoke wheels with red brake calipers.
- **Solmar Landmarks & Skyline:**
  - Circling 3D **`SPD AIR 1` Patrol Helicopter** with spinning rotors, red/blue strobes, and volumetric cyan searchlight sweeping the streets.
  - **Bayfront West Marina & Rotating Neon Lighthouse** with moored speedboats.
  - **Club Meridian** outdoor 120 BPM pulsing neon dancefloor & skyward lasers.
  - **Giant Animated Downtown Rooftop Billboards** (`SOLMAR BEACH 86`, `SUNSET EXPRESS`, `SOLMAR FM 98.6`).
  - **Ocean Drive** Art Deco hotels with 3D balconies, striped awnings, glowing lobbies, serrated GPU-swaying palm trees, Palmetto Beach Pier, AI traffic with obstacle avoidance, and strolling beachfront citizens.
- **Stunt Ramps & 20 Hidden Packages:**
  - 8 glowing synthwave **Stunt Ramps** with real airborne jump physics and `INSANE STUNT BONUS +$400!` rewards.
  - 20 glowing **Hidden Packages** (`+$250` each, saved automatically across sessions).
- **Dynamic Weather, Camera Director & VFX:**
  - 3 Sky Atmospheres (`L`), toggleable **Tropical Neon Rain** (`K`) with ambient rain audio, circling sunset seagulls, and twilight firefly motes.
  - **Camera Director**: 3 smooth spring-damped modes (`V`: Standard TPS / Close Aim / Cinematic Wide), Rear-View Mirror (`Hold C`), dynamic speed/nitro FOV, and trauma camera shake.
  - Pooled muzzle flash `PointLight`, glowing tracers, wall-scrape sparks, fading asphalt tire skid marks, soft radial vapor trails, and floating damage/cash popups.
- **5-Chapter Story Campaign, SPD Police AI & 5-Station 80s Radio:**
  - 5 progressive story missions (*The Neon Syndicate*), 5-Star Wanted system with SPD Cruisers, Officers & SWAT, Quick Coat garage, Solmar Stash Shop (`B`), and 5 procedural Web Audio 80s synthwave radio stations (`J`).

---

## Controls (PC / Laptop)

| Key / Input | Action |
|---|---|
| `Click` viewport / `Right-Drag` | Lock mouse / Shoot or Punch (`Fists`) / Free-look camera |
| `W A S D` / Arrow Keys | Move on foot / Drive vehicle / Fly Heron Helicopter |
| `Left Shift` | Sprint (on foot) / **Turbo Nitro** (driving) / Descend (Helicopter) |
| `Space` | Jump (on foot) / **Handbrake Drift** (driving) / Climb (Helicopter) |
| `F` or `E` | Enter/Exit vehicle, **Parachute bailout** (mid-air), answer **Payphone (`☎`)**, or enter **GULF OUTFITTERS** |
| `G` | **Start/Stop Non-Mission Work Jobs** (Street/Pizza Courier, Taxi Fare, or Vigilante Patrol) |
| `H` | Car Horn / **Toggle Continuous SPD Siren** (Police Cruiser & Bulwark) |
| `X` | Toggle Vehicle Headlights (`ON / OFF`) |
| `O` | Instant Live Wardrobe Outfit Swap (6 Solmar outfits) |
| `V` | Cycle Camera Mode (`Standard TPS` / `Close Aim` / `Cinematic Wide`) |
| `Hold C` | Look Behind (Rear-View Mirror) |
| `1`–`6` or Wheel | Switch weapon (`1 Fists` / `2 9mm` / `3 SMG` / `4 Shotgun` / `5 RPG-7` / `6 PSG-1 Sniper`) |
| `Z` or `Hold RMB` | Toggle **6× Neon Optical Sniper Scope** & Laser Rangefinder (with Slot 6 PSG-1) |
| `R` | Reload current weapon (from finite reserve ammo — restock at GULF OUTFITTERS `[B]`) |
| `B` | Open **GULF OUTFITTERS**, Properties, VIP Cars & **Work / Earning Guide** |
| `M` | Open 3.2km Full Archipelago Map (`2x Zoom` & Fast Travel) |
| `Q` | Open 7-Chapter Story Missions & 3D Cutscene Tracker |
| `J` | Cycle 6-Station 1986 Solmar Radio (`Nightjar FM`, `Goldline 104`, `Tidal 101`, `Riptide Rock`, `Afterglow 97`, `Circuit Breaks`) |
| `L` | Cycle Sky Atmosphere (Sunset / Twilight / Midnight) |
| `K` | Toggle Tropical Neon Rain + Ambient Rain Audio |
| `N` | Mute / Unmute Audio |
| `T` / `Enter` | In-Game Chat (`/help`, `/players`, `/unstuck`, `/clear`) |
| `Hold Tab` | Scoreboard (Kills, Deaths, Host Kick) |
| `ESC` | Pause Menu, Graphics Quality, Save Export/Import & Host Settings |

---

## Earning Cash Without Missions (Oddiy Ishlab Pul Topish Qo'llanmasi)

You do **not** have to play Story Missions to earn money. Press **`[G]`** anytime to start modest, repeatable Solmar jobs (also listed in-game under **`[B]` → `WORK / GUIDE`**):

1. **Pizza & Street Express Courier (`[G]` on foot or in any car/motorcycle):** Deliver orders to Palmetto Beach, Orchid Key & Downtown landmarks for **`+$95 – $175`** per delivery.
2. **Bluebird Cabs Taxi Driver (`[G]` inside a yellow Taxi):** Pick up and drop off passengers across the city for **`+$140 – $280`** per fare (`1.5×` with Bluebird Cabs property).
3. **SPD Vigilante Patrol (`[G]` inside a SPD Cruiser or Bulwark Tank):** Eliminate street suspects for **`+$220+`** escalating payouts.
4. **The Operator Payphone Contracts (`[F]`/`[E]` at ringing cyan `☎` booths):** Complete targeted hits for **`+$650`**.
5. **Solmar Real Estate (`[B]` → `PROPERTIES`):** Invest your honest earnings into 9 businesses (Club Meridian, Bluebird Cabs, Gulfside Motors, Solmar Grand Casino, etc.) for steady passive income every 30 seconds.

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
