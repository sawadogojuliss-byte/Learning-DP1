#!/bin/sh
# Vérification locale isolée : aucune écriture dans l'application ou Firebase.
set -eu
racine=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
revision=a8cc21524cd3a776b2cb483f494220c85a528998
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT HUP INT TERM
cd "$racine"
for fichier in js/registre.js js/pages/tutoriel.js js/boot.js pages/tutoriel.html index.html service-worker.js; do
  mkdir -p "$temp/$(dirname "$fichier")"
  git show "$revision:$fichier" > "$temp/$fichier"
done
(cd "$temp" && git apply --check "$racine/tools/publication/decors-tutoriels-site.patch" && git apply "$racine/tools/publication/decors-tutoriels-site.patch")
cmp "$racine/js/services/tutoriel-decors.js" "$temp/js/services/tutoriel-decors.js"
cmp "$racine/js/services/tutoriel-decors-interface.js" "$temp/js/services/tutoriel-decors-interface.js"
TUTORIEL_ESSAI_DIR="$temp" node "$racine/tools/tester-raccord-decors-tutoriels.cjs"
