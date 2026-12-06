"""Mando a distancia del móvil para las pruebas con usuarios sintéticos.

    python ux.py <prueba> ver                    captura de la pantalla
    python ux.py <prueba> tocar X Y              un toque
    python ux.py <prueba> mantener X Y           mantener pulsado
    python ux.py <prueba> deslizar X1 Y1 X2 Y2   arrastrar el dedo
    python ux.py <prueba> bajar | subir          desplazar la pantalla
    python ux.py <prueba> escribir "texto"       teclear (sin acentos) en el campo activo
    python ux.py <prueba> atras                  el botón atrás del móvil
    python ux.py <prueba> fin exito|abandono     terminar la prueba

Las coordenadas son las de la captura (540 x 1170). Cada acción deja una captura nueva y una línea
en el registro de la prueba; `reiniciar` (sin límite ni registro) cierra la app y la abre en Hoy.
"""
# The text above is what a synthetic user sees when it gets a command wrong: it stays in Spanish.
#
# A run named <profile>-<task> (cases.py) starts, on its first action, a fresh emulator from the
# snapshot of its task (snapshot.py makes them). Any other name (`m1`) drives the emulator as it is:
# that is how a change is checked by hand. Screenshots and logs go outside the repo.
import io
import json
import os
import pathlib
import subprocess
import sys
import tempfile
import time

from PIL import Image

import cases

SDK = pathlib.Path(os.environ.get('ANDROID_HOME') or pathlib.Path(os.environ.get('LOCALAPPDATA', '')) / 'Android' / 'Sdk')
EXE = '.exe' if os.name == 'nt' else ''
ADB = SDK / 'platform-tools' / f'adb{EXE}'
EMULATOR = SDK / 'emulator' / f'emulator{EXE}'
AVD = os.environ.get('UX_AVD', 'Medium_Phone_API_36.0')
DEVICE = 'emulator-5554'
PACKAGE = 'com.fabgs.entreno'
# Outside the repo: the screenshots show whatever data the emulator holds.
OUT = pathlib.Path(os.environ.get('UX_OUT') or pathlib.Path(tempfile.gettempdir()) / 'entreno-ux')
SNAPSHOTS = {'base': 'ux-base', 'empty': 'ux-empty'}
SCALE = 2  # the screen is 1080 x 2340; the shots, half of it
LIMIT = {'base': 30, 'empty': 45}

DOWN = 'EL MOVIL NO RESPONDE (fallo del entorno, no de la app). No sigas: escribe en tu informe «ENTORNO CAIDO» y termina.'


def adb(*args, binary=False):
    try:
        out = subprocess.run([str(ADB), '-s', DEVICE, *args], capture_output=True, check=False, timeout=90)
    except subprocess.TimeoutExpired:
        print(DOWN)
        sys.exit(3)
    return out.stdout if binary else out.stdout.decode('utf-8', 'replace')


def shell(command):
    return adb('shell', command)


def shot(path):
    png = b''
    for _ in range(6):
        png = adb('exec-out', 'screencap', '-p', binary=True)
        if len(png) > 1000:
            break
        time.sleep(2)
    if len(png) <= 1000:
        print(DOWN)
        sys.exit(3)
    image = Image.open(io.BytesIO(png))
    image = image.resize((image.width // SCALE, image.height // SCALE), Image.LANCZOS)
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, optimize=True)


def booted():
    try:
        out = subprocess.run([str(ADB), '-s', DEVICE, 'shell', 'getprop', 'sys.boot_completed'], capture_output=True, timeout=15)
    except subprocess.TimeoutExpired:
        return False
    return out.stdout.decode('utf-8', 'replace').strip() == '1'


def open_app():
    shell(f'am force-stop {PACKAGE}')
    shell(f'monkey -p {PACKAGE} -c android.intent.category.LAUNCHER 1')


def prepare(snapshot, font_scale=None):
    """A fresh emulator started from the snapshot, with the app open. Loading a snapshot into a
    running emulator (`adb emu avd snapshot load`) is faster and crashed it on the second load
    (WHPX, 2026-12-06)."""
    subprocess.run([str(ADB), '-s', DEVICE, 'emu', 'kill'], capture_output=True, timeout=30)
    if os.name == 'nt':
        for _ in range(30):
            tasks = subprocess.run(['tasklist'], capture_output=True).stdout.decode('utf-8', 'replace')
            if 'qemu-system' not in tasks:
                break
            time.sleep(2)
        else:
            subprocess.run(['taskkill', '/F', '/IM', 'qemu-system-x86_64.exe'], capture_output=True)
            time.sleep(3)
    else:
        time.sleep(8)
    OUT.mkdir(parents=True, exist_ok=True)
    log = open(OUT / 'emulator.log', 'ab')
    detached = (
        {'creationflags': subprocess.DETACHED_PROCESS | subprocess.CREATE_NEW_PROCESS_GROUP}
        if os.name == 'nt'
        else {'start_new_session': True}
    )
    subprocess.Popen(
        [str(EMULATOR), '-avd', AVD, '-no-boot-anim', '-snapshot', snapshot, '-no-snapshot-save'],
        stdout=log, stderr=log, stdin=subprocess.DEVNULL, close_fds=True, **detached,
    )
    for _ in range(90):
        time.sleep(2)
        if booted():
            break
    else:
        print(DOWN)
        sys.exit(3)
    time.sleep(4)
    if font_scale:
        shell(f'settings put system font_scale {font_scale}')
        time.sleep(1)
    open_app()
    time.sleep(8)


def main():
    args = sys.argv[1:]
    if args[:1] == ['reiniciar']:
        open_app()
        time.sleep(6)
        path = OUT / 'estado.png'
        shot(path)
        print(path)
        return
    if len(args) < 2:
        print(__doc__)
        sys.exit(2)
    run, action, rest = args[0], args[1], args[2:]
    folder = OUT / 'runs' / run
    folder.mkdir(parents=True, exist_ok=True)
    log = folder / 'log.jsonl'
    entries = [json.loads(line) for line in log.read_text('utf-8').splitlines()] if log.exists() else []
    if any(e['action'] == 'fin' for e in entries):
        print('La prueba ya terminó.')
        return
    done = sum(1 for e in entries if e['action'] not in ('ver', 'fin'))
    counts = action not in ('ver', 'fin')
    case = cases.split_run(run)
    state = cases.app_state(case[1]) if case else 'base'
    limit = LIMIT[state]
    if not entries and case:
        prepare(SNAPSHOTS[state], cases.PROFILES[case[0]].get('font_scale'))
    if counts and done >= limit:
        print(f'Has llegado al límite de {limit} acciones: termina con «fin abandono» y escribe tu informe.')
        return

    n = [int(v) for v in rest] if action in ('tocar', 'mantener', 'deslizar') else []
    if action == 'ver':
        pass
    elif action == 'tocar' and len(n) == 2:
        shell(f'input tap {n[0] * SCALE} {n[1] * SCALE}')
    elif action == 'mantener' and len(n) == 2:
        x, y = n[0] * SCALE, n[1] * SCALE
        shell(f'input swipe {x} {y} {x} {y} 900')
    elif action == 'deslizar' and len(n) == 4:
        x1, y1, x2, y2 = (v * SCALE for v in n)
        shell(f'input swipe {x1} {y1} {x2} {y2} 350')
    elif action == 'bajar':
        shell('input swipe 540 1700 540 800 350')
    elif action == 'subir':
        shell('input swipe 540 800 540 1700 350')
    elif action == 'escribir' and rest:
        words = ' '.join(rest).split(' ')
        for i, word in enumerate(words):
            if i:
                shell('input keyevent 62')
            if word:
                shell("input text '" + word.replace("'", '') + "'")
            time.sleep(0.4)
    elif action == 'atras':
        shell('input keyevent 4')
    elif action == 'fin' and rest and rest[0] in ('exito', 'abandono'):
        pass
    else:
        print(__doc__)
        sys.exit(2)

    if action != 'ver':
        time.sleep(1.6)
    step = len(entries) + 1
    path = folder / f'{step:02d}.png'
    shot(path)
    with log.open('a', encoding='utf-8') as f:
        f.write(json.dumps({'t': round(time.time(), 1), 'step': step, 'action': action, 'args': rest}, ensure_ascii=False) + '\n')
    if action == 'fin':
        print('Prueba terminada. Escribe tu informe.')
        return
    used = done + (1 if counts else 0)
    print(f'Captura: {path}\nAcciones: {used} de {limit}')


if __name__ == '__main__':
    main()
