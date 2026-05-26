# Apex Coach

Real-time AI coaching overlay for **Apex Legends**.

A Tauri desktop app that gives you tactical tips during matches by reading
your own monitor with a multimodal LLM (Gemini 2.0 Flash, free tier) and
combining the result with public stat APIs.

## Anti-cheat & privacy

This app is designed to be **safe to run alongside Easy Anti-Cheat**:

- It **never** reads Apex Legends memory, hooks the game process, injects
  DLLs, or touches the game's graphics pipeline.
- Screen capture uses standard OS-level APIs (the same mechanism OBS and
  Discord screen share use).
- The overlay is a normal OS window with the `always-on-top` flag — same
  technique as Discord's non-injected overlay.
- All requests are sent only to allowlisted hosts:
  - `generativelanguage.googleapis.com` (Gemini)
  - `api.mozambiquehe.re` (public Apex stats)
- Your API keys are stored locally via the Tauri store plugin. They are
  never sent anywhere except those two hosts.

> The game must be in **windowed** or **borderless windowed** mode for the
> overlay to appear over Apex. Exclusive fullscreen will hide it.

## Features

- **Real-time coaching tips** — every few seconds, the overlay shows one
  short, actionable tip ("ring closes in 20s, rotate east", "heal first,
  push when shield is full").
- **HUD-aware** — Gemini Vision parses the HUD (legend, HP/shield, ammo,
  ring timer, squads alive) directly from screenshots.
- **Map rotation & rank** — Mozambique API integration for current BR /
  Ranked / Mixtape map, predator RP cutoff, and your profile.
- **Legend knowledge base** — compact tactical brief per legend embedded
  into the coach prompt so advice is grounded.
- **Global hotkey** — `Alt+F1` toggles the overlay.
- **Click-through mode** — overlay ignores mouse input while playing.

## Quick start

```bash
# 1. Install prereqs:
#    - Node 20+
#    - Rust 1.85+ (rustup update stable)
#    - Tauri 2 Linux prereqs: https://tauri.app/start/prerequisites/

# 2. Install JS deps:
pnpm install

# 3. Get a free Gemini API key:
#    https://aistudio.google.com/app/apikey
# 4. (optional) Free Mozambique API key for stats:
#    https://portal.apexlegendsapi.com/

# 5. Run the app:
pnpm tauri dev

# 6. Build a release binary:
pnpm tauri build
```

On first launch, open **Settings**, paste your Gemini key (and optionally
your Mozambique key + in-game name), pick your platform, then go to
**Coach → Start coaching**. The overlay window appears in the top-left
corner and updates every 3–20 seconds (configurable).

## Architecture

```
apex-coach/
├── src-tauri/                  # Rust backend
│   ├── src/
│   │   ├── lib.rs              # entry, registers tauri commands & hotkey
│   │   ├── capture.rs          # screen capture via `xcap` → JPEG b64
│   │   └── overlay.rs          # transparent always-on-top window mgmt
│   ├── capabilities/           # HTTP allowlist + window permissions
│   └── tauri.conf.json
└── src/                        # React + TS frontend
    ├── api/
    │   ├── gemini.ts           # vision + coaching LLM client
    │   └── mozambique.ts       # public Apex stats API client
    ├── coach/
    │   ├── types.ts            # GameState, CoachingTip
    │   └── coachingLoop.ts     # capture → vision → state diff → LLM
    ├── components/
    │   ├── OverlayHUD.tsx      # always-on-top overlay
    │   ├── CoachPanel.tsx      # start/stop, recent tips
    │   ├── StatsPanel.tsx      # profile, map rotation, predator cutoff
    │   └── Settings.tsx        # API keys, intervals, monitor pick
    ├── data/
    │   └── legends.ts          # legend tactical briefs (prompt knowledge)
    └── store/
        └── settings.ts         # persistent settings (Tauri store)
```

### Data flow

```
[ every N seconds ]
        │
        ▼
capture_screen (Rust)         ── OS-level monitor capture, downscale to 1280px wide,
        │                        encode JPEG quality 70, return base64.
        ▼
Gemini Vision (gemini-2.0-flash)
        │                        ── parses HUD into structured GameState JSON.
        ▼
GameState diff check
        │                        ── only call LLM if state changed meaningfully
        ▼                           (phase change, HP drop, knock, ring close, etc.).
Gemini Text (same model)
        │                        ── grounded with legend knowledge base.
        ▼
CoachingTip → Overlay HUD     ── { headline, detail, priority }.
```

### Why we *don't* call the LLM every tick

To stay within the free Gemini tier:

- Vision call: **every** tick (it's how we know what's on screen).
- Coaching call: only when `GameState` changes by a meaningful amount
  (see `stateChangedMeaningfully` in `coachingLoop.ts`).

At a 5s tick this is ~12 vision calls/minute (well under Gemini's free
quotas) and 2–4 coaching calls/minute in a typical fight.

## Limitations

- Apex must be in windowed/borderless mode for the overlay to appear.
- Coaching latency is bound by Gemini's response time — typically 1–3s
  per tick.
- Vision accuracy depends on screenshot legibility; HUD scaling settings
  in Apex can affect this.
- Free Gemini quotas may rate-limit during long sessions; the app
  surfaces errors but keeps trying.

## License

MIT.
