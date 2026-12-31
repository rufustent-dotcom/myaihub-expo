# MyAIHub

Practical AI tools for small-business workflows — built as an **Expo SDK 58** native 3-tab app paired with a local **Node.js + Express 5** bridge supporting **LiteRT-LM**, the **Gemini Interactions API**, and an offline **Mock Fallback**.

## Architecture

- **Expo SDK 58 Client (`src/`)**
  - `src/app/_layout.tsx` — `NativeTabs` (`expo-router/native-tabs`) with nested `<Stack screenOptions={{ headerLargeTitle: true }}>` per tab.
  - **Workspace** (`src/app/(workspace)/index.tsx`) — 4 small-business tools (`AI Writer`, `Marketing Assistant`, `Idea Generator`, `Reply Assistant`), `@expo/ui` Universal controls (`Host`, `Picker`, `Switch`, `Button`), web-guarded `expo-haptics`, `AbortController`, Copy/Share, live bridge status, and folded multi-turn `previous_interaction_id` support.
  - **Explore** (`src/app/explore/index.tsx`) — Collapsible starter templates (`@expo/ui` `Collapsible`) with one-tap Workspace prefill + Bridge & Device Setup Guide.
  - **Interactions Studio** (`src/app/studio/index.tsx`) — Manual `previous_interaction_id` override, chained turn composer, and expandable observable `steps` timeline inspector.
  - **Local Persistence** (`src/lib/storage.ts`) — Saves tool, tone, provider choice, active thread ID, latest response, and up to 50 turns via `@react-native-async-storage/async-storage` across reloads/restarts.
- **Local Express 5 Bridge (`server/` on `127.0.0.1:8790`)**
  - `GET /api/health` — Bridge health, active provider, and LiteRT-LM reachability.
  - `POST /api/generate` — Unified generation endpoint with `auto` priority (`litert` → `gemini` → `mock`) and strict `503` enforcement for explicit provider overrides.

## Local Setup

```bash
# 1. Install dependencies
npm install
npm --prefix server install

# 2. Start the Express bridge (:8790) in terminal 1
npm run bridge

# 3. Start Expo in terminal 2
npm start
```

### Target Devices

- **iOS Simulator**: Uses `http://127.0.0.1:8790` automatically. Run `npm run ios`.
- **Android Emulator**: Uses `http://10.0.2.2:8790` automatically, or forward localhost directly with `adb reverse tcp:8790 tcp:8790` and set `EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:8790`. Run `npm run android`.
- **Physical Device (Expo Go)**: Copy `.env.example` to `.env` and point `EXPO_PUBLIC_API_BASE_URL` at your workstation LAN IP (e.g., `http://192.168.1.25:8790`).
- **Web**: Uses `http://127.0.0.1:8790`. Run `npm run web`.

## Optional Providers

### LiteRT-LM Local Server (`:9379`)
`litert-lm serve` exposes OpenAI-compatible `/v1/chat/completions` (no `--model` flag; import first):

```bash
litert-lm import \
  --from-huggingface-repo=litert-community/gemma-4-12B-it-litert-lm \
  gemma-4-12B-it.litertlm gemma4-12b

litert-lm serve --host 127.0.0.1 --port 9379
```

### Gemini Interactions API (Cloud)
Copy `server/.env.example` to `server/.env` and set your key server-side (never use `EXPO_PUBLIC_*` for secrets):

```bash
cp server/.env.example server/.env
# Edit server/.env:
# GEMINI_API_KEY=your_api_key_here
# GEMINI_MODEL=gemini-2.5-flash
```

## Verification Script

Run the reproducible check script (tests, live HTTP 2-turn smoke test on `:8790`, strict TypeScript check, and `expo-doctor`):

```bash
./scripts/verify-and-record.sh
# Include web, iOS, and Android bundle exports:
./scripts/verify-and-record.sh --export
# Save timestamped log output for records:
./scripts/verify-and-record.sh --export --out verification-log.txt
```

See [docs/SCRIPT_DRAFT_RECORD.md](docs/SCRIPT_DRAFT_RECORD.md) for the recorded walkthrough script, runbook, and verification evidence table.
