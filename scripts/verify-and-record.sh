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
