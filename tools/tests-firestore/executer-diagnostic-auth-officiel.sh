#!/usr/bin/env bash
# Essai LOCAL : émulateur Auth officiel, projet demo, comptes fictifs uniquement.
# Aucun accès à une base réelle, aucun déploiement, aucun email.
set -euo pipefail
root=$(cd "$(dirname "$0")/../.." && pwd)
d=$(mktemp -d "${TMPDIR:-/tmp}/studyplan-auth-emulateur.XXXXXXXX")
trap 'rm -rf -- "$d"' EXIT
chmod 700 "$d"
cat > "$d/firebase.json" <<'JSON'
{"emulators":{"auth":{"port":9198},"ui":{"enabled":false}}}
JSON
npm install --prefix "$d/deps" --no-save --no-audit --no-fund \
 firebase-admin@14.7.0 firebase@12.19.0 firebase-tools@16.0.1
export NODE_PATH="$d/deps/node_modules"
# Éviter l'héritage accidentel de configurations externes.
unset FIREBASE_AUTH_EMULATOR_HOST FIRESTORE_EMULATOR_HOST || true
cd "$d"
"$d/deps/node_modules/.bin/firebase" emulators:exec \
 --project demo-studyplan-diagnostic-auth --config "$d/firebase.json" --only auth \
 "node '$root/tools/tests-firestore/diagnostic-auth-lookup.cjs'"
echo 'Diagnostic Auth officiel terminé. Aucun déploiement effectué.'
