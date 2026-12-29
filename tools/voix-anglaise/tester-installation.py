#!/usr/bin/env python3
"""Teste l'installateur sans toucher au site de production."""
from pathlib import Path
import subprocess, shutil, sys, tempfile

root = Path(__file__).resolve().parents[2]
script = root / 'tools/voix-anglaise/installer-voix-anglaise.py'
base = Path(sys.argv[1])
with tempfile.TemporaryDirectory() as temp:
    t = Path(temp)
    (t / 'tools/voix-anglaise').mkdir(parents=True)
    shutil.copy2(script, t / 'tools/voix-anglaise/installer-voix-anglaise.py')
    shutil.copytree(root / 'audio/voix-anglais-masculine', t / 'audio/voix-anglais-masculine')
    site = t / 'site'
    (site / 'js/pages').mkdir(parents=True)
    cible = site / 'js/pages/chrono-voix.js'
    shutil.copy2(base, cible)
    cmd = [sys.executable, str(t / 'tools/voix-anglaise/installer-voix-anglaise.py'), str(site)]
    (t / 'audio/voix-anglais-masculine/pause-59.mp3').unlink()
    assert subprocess.run(cmd, capture_output=True).returncode != 0
    assert cible.read_bytes() == base.read_bytes() and not (site/'audio/voix-anglais-masculine').exists()
    shutil.copy2(root/'audio/voix-anglais-masculine/pause-59.mp3', t/'audio/voix-anglais-masculine/pause-59.mp3')
    cible.write_bytes(base.read_bytes()+b'\n// version inconnue\n')
    assert subprocess.run(cmd, capture_output=True).returncode != 0
    assert not (site/'audio/voix-anglais-masculine').exists()
    shutil.copy2(base, cible)
    subprocess.run(cmd, check=True)
    assert len(list((site/'audio/voix-anglais-masculine').glob('*.mp3'))) == 63
    subprocess.run(['node', str(root/'tools/voix-anglaise/tester-selection-voix.cjs'), str(cible)], check=True)
    assert subprocess.run(cmd, capture_output=True).returncode != 0
print('Installation : 63 fichiers, versions inconnues et ensembles incomplets vérifiés')
