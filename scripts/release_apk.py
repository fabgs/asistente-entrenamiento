"""Uploads the signed release APK to the GitHub Release of its version (v<version>), next to the
.ipa that ios.yml puts there. The APK is built and signed on this computer, so the app's key never
leaves it. Needs `gh` logged in and the tag v<version> already pushed:

    python scripts/release_apk.py [path/to/app-release.apk]

Refuses an APK that is not the one to hand out: another version than app.json's, without the
arm64 libraries of a phone, or without the key rotation that scripts/sign_release.py adds.
"""
import json
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

from sign_release import APK, ROOT, apksigner

NOTES = ROOT / '.github' / 'release-notes.md'


def run(*args: str, check: bool = True) -> subprocess.CompletedProcess:
    return subprocess.run(args, capture_output=True, text=True, encoding='utf-8', errors='replace', check=check, cwd=ROOT)


def main() -> None:
    apk = Path(sys.argv[1]) if len(sys.argv) > 1 else APK
    if not apk.exists():
        sys.exit(f'No existe {apk}')
    version = json.loads((ROOT / 'app.json').read_text(encoding='utf-8'))['expo']['version']
    tag = f'v{version}'

    signer = apksigner()
    aapt = signer.with_name('aapt2.exe' if signer.suffix == '.bat' else 'aapt2')
    badging = run(str(aapt), 'dump', 'badging', str(apk)).stdout
    if f"versionName='{version}'" not in badging:
        sys.exit(f'El APK no es de la versión {version} de app.json: vuelve a compilarlo.')
    with zipfile.ZipFile(apk) as z:
        if not any(name.startswith('lib/arm64-v8a/') for name in z.namelist()):
            sys.exit('El APK no lleva arm64-v8a: no se instala en un móvil.')
    lineage = run(str(signer), 'lineage', '--in', str(apk), '--print-certs', check=False)
    if lineage.returncode != 0 or lineage.stdout.count('SHA-256') < 2:
        sys.exit('El APK no lleva la rotación de la firma: pásale scripts/sign_release.py.')

    if run('gh', 'release', 'view', tag, check=False).returncode != 0:
        created = run('gh', 'release', 'create', tag, '--verify-tag', '--title', f'Entreno {version}', '--notes-file', str(NOTES), check=False)
        # ios.yml may have created it in between: only the upload below decides.
        if created.returncode != 0:
            print(created.stderr.strip())
    with tempfile.TemporaryDirectory() as folder:
        named = Path(folder) / f'Entreno-{version}.apk'
        shutil.copyfile(apk, named)
        uploaded = run('gh', 'release', 'upload', tag, str(named), '--clobber', check=False)
    if uploaded.returncode != 0:
        sys.exit(uploaded.stderr.strip() or 'No se pudo subir el APK.')
    print(run('gh', 'release', 'view', tag, '--json', 'url,assets', '--jq', '.url, (.assets[] | "\\(.name) \\(.size)")').stdout.strip())


if __name__ == '__main__':
    main()
