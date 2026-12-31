# MyAIHub — Written Script Draft & Verification Record

> **Record Date**: 2026-12-30 (UTC `2026-12-31T05:42Z`)
> **Project**: MyAIHub Workspace (Expo SDK 58 native 3-tab app + Express 5 bridge on `:8790`)
> **Repository**: `https://github.com/rufustent-dotcom/myaihub-expo`

---

## Part 1 — Walkthrough Narration Script (5 Acts)

### Act 1 — Architecture & Local Bridge (`server/` on `:8790`)
"Welcome to MyAIHub, a practical AI workspace built for small-business workflows with Expo SDK 58 and a local Node.js Express 5 bridge. Instead of coupling the mobile app directly to vendor SDKs or exposing API keys on the client, every screen talks to a single contract at `http://127.0.0.1:8790`: `GET /api/health` and `POST /api/generate`. In `auto` mode, the bridge tries local LiteRT-LM on port `9379` (`gemma4-12b` via OpenAI-compatible `/v1/chat/completions`), falls back to the cloud Gemini Interactions API (`@google/genai`) when `GEMINI_API_KEY` is configured in `server/.env`, and drops cleanly into a deterministic offline mock provider when neither upstream is available."

### Act 2 — Workspace Tab (`/` — 4 Small-Business Tools)
"Opening the Workspace tab loads a native `@expo/ui` interface nested inside `NativeTabs` and a large-title `<Stack>`. The Bridge Status card immediately surfaces which provider is active — here, **Mock Fallback** — alongside platform-aware networking hints for iOS Simulator, Web (`127.0.0.1:8790`), and Android Emulator (`10.0.2.2:8790`). Using native `Picker` controls with haptic feedback, we choose **AI Writer**, **Marketing Assistant**, **Idea Generator**, or **Reply Assistant**, pick a tone and provider override, and type: *'Announce our extended Saturday bakery hours starting next week.'* Tapping **Run Writer** generates a structured draft complete with provider metadata, latency (`2 ms`), Copy/Share actions, and Turn #1 interaction ID `mock_1_7edca368`."

### Act 3 — Interactions Studio (`/studio` — Multi-Turn & Observable Steps)
"With multi-turn continuation folded directly into Workspace, tapping **Inspect in Studio** carries `mock_1_7edca368` straight into the dedicated third tab. Here, `previous_interaction_id` is prefilled (and remains manually overridable), and expanding **Observable Steps (5)** reveals the routing decision, fallback checks, user input, and model output steps. Submitting the follow-up *'Make it warmer and add a free drip coffee before 9 AM.'* creates Turn #2 (`mock_2_d001d18d`), links `prev: mock_1_7edca368`, and appends a `context_link` step inside **Observable Steps (6)**."

### Act 4 — AsyncStorage Persistence & Explore Prefill (`/explore`)
"All thread state — tool, tone, provider, active interaction ID, latest response, and up to 50 turns — is persisted locally via `@react-native-async-storage/async-storage`. Performing a full browser reload on `/studio` restores both Turn #1 (`mock_1_7edca368`) and Turn #2 (`mock_2_d001d18d`) along with `Latest ID: mock_2_d001d18d`. Switching to **Explore** reveals collapsible `@expo/ui` starter templates grouped across all 4 tools plus the 4-step **Bridge & Device Setup Guide**. Clicking **Use in Workspace** on *New Bundle Launch Post* routes back to `/` with `Marketing Assistant`, `Persuasive`, and the full prompt prefilled."

### Act 5 — Local Simulator, Expo Go & Optional Live Providers
"On your workstation, clone the repo, install dependencies, start the bridge with `npm run bridge`, and launch Expo with `npm start`. iOS Simulator and Web connect directly to `127.0.0.1:8790`; Android Emulator maps to `10.0.2.2:8790` (or forward with `adb reverse tcp:8790 tcp:8790`). To run local Gemma 4 12B, import the checkpoint with `litert-lm import` and start `litert-lm serve --host 127.0.0.1 --port 9379`. To test cloud Gemini Interactions API routing, set `GEMINI_API_KEY` in `server/.env` and restart the bridge."

---

## Part 2 — Reproducible Local Runbook & Verification Script

### Copy-Pasteable Runbook Commands

```bash
git clone https://github.com/rufustent-dotcom/myaihub-expo.git
cd myaihub-expo
npm install
npm --prefix server install

# Run full automated checks (tests, smoke test, tsc, expo-doctor)
./scripts/verify-and-record.sh

# Include web, iOS, and Android bundle exports and save a record log
./scripts/verify-and-record.sh --export --out verification-log.txt

# Launch locally (two terminals)
npm run bridge
npm start
```

### Full Text of `scripts/verify-and-record.sh`

```bash
#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DO_EXPORT=false
OUT_FILE=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --export)
      DO_EXPORT=true
      shift
      ;;
    --out)
      if [[ $# -lt 2 ]]; then
        echo "Error: --out requires a file path" >&2
        exit 1
      fi
      OUT_FILE="$2"
      shift 2
      ;;
    -h|--help)
      cat <<'EOF'
Usage: ./scripts/verify-and-record.sh [--export] [--out <path>]

Runs:
  1. Server unit & integration tests (npm --prefix server test)
  2. Live HTTP smoke test against Express bridge on 127.0.0.1:8790
  3. Strict TypeScript check (npx tsc --noEmit)
  4. Expo diagnostics (npx --yes expo-doctor)
  5. Optional (--export): web, ios, and android bundle exports to temp dirs
EOF
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      exit 1
      ;;
  esac
done

run_checks() {
  local ts
  ts="$(date -u '+%Y-%m-%dT%H:%M:%SZ')"
  echo "=== MyAIHub Verification Run ($ts) ==="
  echo "Workspace: $ROOT_DIR"
  echo

  cd "$ROOT_DIR"

  echo "--- [1/5] Server unit & integration tests ---"
  npm --prefix server test
  echo

  echo "--- [2/5] Live HTTP smoke test (:8790) ---"
  node -e "
    import('node:child_process').then(async ({ spawn }) => {
      const child = spawn('node', ['src/index.js'], {
        cwd: '${ROOT_DIR}/server',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      const cleanup = () => { if (!child.killed) child.kill('SIGTERM'); };
      process.on('exit', cleanup);
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Bridge startup timed out')), 5000);
        child.stdout.on('data', (d) => {
          if (d.toString().includes('listening on')) { clearTimeout(timer); resolve(); }
        });
        child.stderr.on('data', (d) => process.stderr.write(d));
        child.on('exit', (code) => { clearTimeout(timer); reject(new Error('Bridge exited early: ' + code)); });
      });
      try {
        const h = await fetch('http://127.0.0.1:8790/api/health').then((r) => r.json());
        const t1 = await fetch('http://127.0.0.1:8790/api/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tool: 'ai-writer', tone: 'concise', prompt: 'Announce extended Saturday hours.' }),
        }).then((r) => r.json());
        const t2 = await fetch('http://127.0.0.1:8790/api/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tool: 'ai-writer', tone: 'friendly', prompt: 'Add a free coffee perk.', previousInteractionId: t1.interactionId }),
        }).then((r) => r.json());
        if (!h.ok || t2.previousInteractionId !== t1.interactionId || !Array.isArray(t2.steps) || t2.steps.length === 0) {
          throw new Error('Smoke test assertion failed');
        }
        console.log(JSON.stringify({
          status: 'SMOKE_TEST_OK',
          activeProvider: h.activeProvider,
          turn1Id: t1.interactionId,
          turn2Id: t2.interactionId,
          turn2PrevMatchesTurn1: t2.previousInteractionId === t1.interactionId,
          turn1Steps: t1.steps.length,
          turn2Steps: t2.steps.length,
        }, null, 2));
      } finally {
        cleanup();
        await new Promise((r) => child.on('exit', r));
      }
    });
  "
  echo

  echo "--- [3/5] TypeScript strict check ---"
  npx tsc --noEmit
  echo "PASS: tsc --noEmit exited 0"
  echo

  echo "--- [4/5] Expo Doctor ---"
  npx --yes expo-doctor
  echo

  if [[ "$DO_EXPORT" == true ]]; then
    echo "--- [5/5] Expo Bundle Exports (web, ios, android) ---"
    local tmp_dir
    tmp_dir="$(mktemp -d /tmp/myaihub-verify-XXXXXX)"
    trap 'rm -rf "$tmp_dir"' RETURN
    for platform in web ios android; do
      echo "Exporting $platform..."
      npx expo export --platform "$platform" --output-dir "$tmp_dir/$platform"
    done
    rm -rf "$tmp_dir"
    trap - RETURN
    echo "PASS: web, ios, and android exports succeeded"
  else
    echo "--- [5/5] Expo Bundle Exports skipped (pass --export to run) ---"
  fi

  echo
  echo "=== ALL CHECKS PASSED ==="
}

if [[ -n "$OUT_FILE" ]]; then
  run_checks 2>&1 | tee "$OUT_FILE"
else
  run_checks
fi
```

---

## Part 3 — Recorded Verification Evidence

| Check | Measured Output | Status |
| :--- | :--- | :--- |
| Server unit & integration tests (`npm --prefix server test`) | 6/6 tests passed (717.5 ms on final run) | **PASS** |
| Live HTTP smoke test (`:8790`) | `SMOKE_TEST_OK` — `mock_1_941f44fb` → `mock_2_e12d5779`, `turn2PrevMatchesTurn1: true`, `turn1Steps: 5`, `turn2Steps: 6` | **PASS** |
| Strict TypeScript check (`npx tsc --noEmit`) | Exit code 0, zero errors | **PASS** |
| Expo Doctor (`npx --yes expo-doctor`) | 20/20 checks passed, no issues detected | **PASS** |
| Android bundle export | 1,402 modules, 1 Hermes `.hbc` bundle (3.1 MB), 29 assets (includes Material Symbols font & `@expo/ui` XML drawables) | **PASS** |
| iOS bundle export | 1,401 modules, 1 Hermes `.hbc` bundle (3 MB), 23 assets | **PASS** |
| Web bundle export (post visual-fix rebuild) | 908 modules, 11 web bundles (1 CSS + 10 JS), 18 assets | **PASS** |
| Automated browser runtime — Workspace (`/`) | `Mock Fallback` status, `Run Writer` → `mock_1_7edca368` (`mock-local-v1`, `2 ms`) | **PASS** |
| Automated browser runtime — Studio (`/studio`) | Handoff prefilled `mock_1_7edca368`, Turn #1 expanded (5 steps), chained Turn #2 → `mock_2_d001d18d` (`prev: mock_1_7edca368`, `context_link` in 6 steps) | **PASS** |
| Automated browser runtime — AsyncStorage reload | Full reload on `/studio` restored `2 turns`, Turn #1, Turn #2, and `Latest ID: mock_2_d001d18d` | **PASS** |
| Automated browser runtime — Explore (`/explore`) | Collapsibles & setup guide rendered; `Use in Workspace` prefilled `marketing-assistant` / `persuasive` + prompt | **PASS** |
| Browser console & page errors | 0 console errors, 0 uncaught page errors (after authorizing loopback origins `:8081` & `:8790`) | **PASS** |
| Visual layout re-check (`1280x712` & `390x844` light mode) | Light pill contrast fixed (`Workspace` blue active indicator); `Auto (Fallback)` fits inside 390px card with helper line | **PASS** *(upstream note below)* |

> **Known upstream web-only notes**:
> - `expo-router/native-tabs` uses a fixed centered pill at `top: 24px` in `native-tabs.module.css` on web, which overlaps the left-aligned `MyAIHub` `<Stack>` header title at narrow `390px` mobile web widths (on native iOS/Android, `NativeTabs` renders as a bottom system tab bar).
> - Automated dark-mode media emulation (`page.emulateMedia`) was unsupported in the sandbox browser, though theme tokens and `NativeTabs` colors follow `useColorScheme()` across both light and dark modes.
> - Live Gemini Interactions API testing awaits `GEMINI_API_KEY` configuration; native iOS Simulator, Android Emulator, Expo Go haptics, and `litert-lm serve` remain for local workstation testing.
