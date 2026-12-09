"""Where the project stands, for the start of a working session (the /start-dev skill).

The version and the git state, what is left in PLAN.md §13, the unchecked boxes of docs/pruebas.md
and docs/historial.md, and the titles of docs/ideas.md. Local files and local git only: no network.

Usage: python scripts/dev_status.py [--full]   (--full prints whole lines instead of cutting them)
"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FULL = '--full' in sys.argv
CUT = 320

UNCHECKED = re.compile(r'^\s*- \[ \]')
CHECKED = re.compile(r'^\s*- \[[xX]\]')
HEADING = re.compile(r'^#{1,4} ')
BOLD_LEAD = re.compile(r'^\s*(?:- )?\*\*(.+?)\*\*')


def git(*args):
    r = subprocess.run(['git', *args], cwd=ROOT, capture_output=True, text=True, encoding='utf-8', errors='replace')
    return r.stdout.strip() if r.returncode == 0 else ''


def lines_of(rel):
    return (ROOT / rel).read_text(encoding='utf-8').splitlines()


def cut(text):
    text = text.strip()
    return text if FULL or len(text) <= CUT else text[:CUT].rstrip() + ' […]'


def title(text):
    print(f'\n== {text} ==')


def version():
    title('Versión y git')
    v = json.loads((ROOT / 'app.json').read_text(encoding='utf-8'))['expo']['version']
    tag = f'v{v}'
    if git('tag', '-l', tag):
        ahead = git('log', '--oneline', f'{tag}..HEAD').splitlines()
        print(f'app.json: {v} (etiqueta {tag}: sí; {len(ahead)} commits después)')
        for line in ahead[:10]:
            print(f'  {line}')
    else:
        print(f'app.json: {v} (sin etiqueta {tag}: no publicada)')
        print(f'  última etiqueta: {git("describe", "--tags", "--abbrev=0", "--match", "v*") or "ninguna"}')
    print(f'rama: {git("branch", "--show-current")}; sin subir: {git("rev-list", "--count", "@{u}..HEAD") or "?"} commits')
    dirty = git('status', '--short').splitlines()
    print(f'sin commit: {len(dirty)} ficheros')
    for line in dirty[:15]:
        print(f'  {line}')


def roadmap():
    """PLAN.md §13 from its first subsection on: all of it except the boxes already checked."""
    title('Hoja de ruta (PLAN.md §13)')
    rows = lines_of('PLAN.md')
    start = next((i for i, l in enumerate(rows) if l.startswith('## 13.')), None)
    if start is None:
        print('No encuentro «## 13.» en PLAN.md.')
        return
    end = next((i for i in range(start + 1, len(rows)) if rows[i].startswith('## ')), len(rows))
    done = 0
    inside = False
    for i in range(start + 1, end):
        line = rows[i]
        if line.startswith('### '):
            if inside and done:
                print(f'  ({done} casillas hechas)')
            inside, done = True, 0
            print(f'\n{line}')
        elif not inside or not line.strip() or line.strip() == '---':
            continue
        elif CHECKED.match(line):
            done += 1
        else:
            print(f'  PLAN.md:{i + 1}  {cut(line)}')
    if inside and done:
        print(f'  ({done} casillas hechas)')


def unchecked(rel, heading):
    title(heading)
    rows = lines_of(rel)
    context = ''
    shown = ''
    count = 0
    for i, line in enumerate(rows):
        if UNCHECKED.match(line):
            if context != shown:
                print(f'\n{context}')
                shown = context
            print(f'  {rel}:{i + 1}  {cut(line)}')
            count += 1
        elif HEADING.match(line):
            context = line.lstrip('# ').strip()
        elif not CHECKED.match(line) and (m := BOLD_LEAD.match(line)):
            context = m.group(1)
    if not count:
        print('Ninguna casilla sin marcar.')
    return rows


def tests():
    rows = unchecked('docs/pruebas.md', 'Pruebas pendientes (docs/pruebas.md)')
    # The last section also keeps pending things that are not boxes: paragraphs that open in bold
    # and are not the header of a list (those end with a colon).
    last = max((i for i, l in enumerate(rows) if l.startswith('## ')), default=None)
    if last is None:
        return
    notes = [(i, l) for i, l in enumerate(rows[last + 1:], last + 1) if l.startswith('**') and not l.rstrip().endswith(':')]
    if notes:
        print(f'\nNotas de «{rows[last].lstrip("# ").strip()}»')
        for i, line in notes:
            print(f'  docs/pruebas.md:{i + 1}  {cut(line)}')


def ideas():
    title('Ideas (docs/ideas.md): solo los títulos')
    for i, line in enumerate(lines_of('docs/ideas.md')):
        if line.startswith('**') and (m := BOLD_LEAD.match(line)):
            rest = line[m.end():].strip()
            print(f'  docs/ideas.md:{i + 1}  {m.group(1)}' + (f' — {rest[:110]}…' if rest else ''))


if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
version()
roadmap()
tests()
unchecked('docs/historial.md', 'Casillas sin marcar en fases ya terminadas (docs/historial.md)')
ideas()
