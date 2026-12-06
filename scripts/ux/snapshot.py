"""The two emulator snapshots every run starts from: `ux-base` (the app with data) and `ux-empty`
(just installed).

    python scripts/ux/snapshot.py install <snapshot> <apk> [clear]
        A fresh emulator from that snapshot, the APK installed over what it holds and the app open.
        `clear` wipes the app's data first: a new install (it asks for the notifications again).
    python scripts/ux/snapshot.py save base|empty
        Saves the emulator as it is. Leave the app open on Hoy, with no dialog on top.
    python scripts/ux/snapshot.py start base|empty [font scale]
        A fresh emulator from one of the two, to look at something by hand (`ux.py m1 ver`…).

A new version of the app: `install ux-base <apk>`, look, `save base`; and the same with `empty`.
A release APK does not install over a dev build (other key): uninstall first.
"""
import subprocess
import sys
import time

import ux


def main():
    args = sys.argv[1:]
    if len(args) >= 3 and args[0] == 'install':
        ux.prepare(args[1])
        out = subprocess.run([str(ux.ADB), '-s', ux.DEVICE, 'install', '-r', args[2]], capture_output=True, timeout=300)
        print(out.stdout.decode('utf-8', 'replace').strip()[-80:], out.stderr.decode('utf-8', 'replace').strip()[-200:])
        ux.shell(f'am force-stop {ux.PACKAGE}')
        if 'clear' in args[3:]:
            print(ux.shell(f'pm clear {ux.PACKAGE}').strip())
        ux.open_app()
        time.sleep(14)
        print(ux.shell(f'dumpsys package {ux.PACKAGE} | grep versionName').strip())
    elif len(args) == 2 and args[0] == 'save' and args[1] in ux.SNAPSHOTS:
        print(ux.adb('emu', 'avd', 'snapshot', 'save', ux.SNAPSHOTS[args[1]]).strip())
        time.sleep(5)
    elif len(args) >= 2 and args[0] == 'start' and args[1] in ux.SNAPSHOTS:
        ux.prepare(ux.SNAPSHOTS[args[1]], args[2] if len(args) > 2 else None)
    else:
        print(__doc__)
        sys.exit(2)
    path = ux.OUT / 'estado.png'
    ux.shot(path)
    print(path)


if __name__ == '__main__':
    main()
