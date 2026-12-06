"""Builds the big exercise catalog (PLAN.md §13, phase 39) from the exercemus list and our own table.

    python scripts/build_exercise_catalog.py path/to/exercemus/exercises.json [--left]

Reads `data/catalog/exercemus-es.tsv` (which exercises go in, their Spanish name and their muscles)
and writes `data/seed/exercise-catalog.json`. The exercemus file is not kept in the repo: download
`exercises.json` from github.com/exercemus/exercises (the table was written against commit 0ee5b74,
2025-07-31). From exercemus only the list of exercises and their equipment are used; exercises with
a license of their own (one from wger, CC-BY-SA) are refused.

No dependencies. Prints where our primary muscle group differs from theirs and, with --left, the
exercises of exercemus that were left out.
"""
import json
import pathlib
import sys
import unicodedata

ROOT = pathlib.Path(__file__).resolve().parent.parent
TABLE = ROOT / 'data' / 'catalog' / 'exercemus-es.tsv'
OUT = ROOT / 'data' / 'seed' / 'exercise-catalog.json'
OLD_CATALOG = ROOT / 'data' / 'seed' / 'catalog.json'

CATEGORIES = ('strength', 'olympic weightlifting')

# The 19 keys of src/domain/muscles.ts, in its order, with their group.
MUSCLES = {
    'chest': 'chest', 'lats': 'back', 'upper_back': 'back', 'traps': 'back', 'neck': 'back', 'lower_back': 'back',
    'front_delts': 'shoulders', 'side_delts': 'shoulders', 'rear_delts': 'shoulders',
    'biceps': 'arms', 'triceps': 'arms', 'forearms': 'arms',
    'quads': 'legs', 'hamstrings': 'legs', 'glutes': 'legs', 'adductors': 'legs', 'calves': 'legs',
    'abs': 'core', 'obliques': 'core',
}  # fmt: skip

# Muscles by family of movement, «primary/secondary», as the 22 exercises of the first catalog have them.
TEMPLATES = {
    'bench': 'chest/triceps,front_delts',
    'pushup': 'chest/triceps,front_delts',
    'incline': 'chest,front_delts/triceps',
    'fly': 'chest/front_delts',
    'cgbench': 'triceps/chest,front_delts',
    'diptri': 'triceps/chest,front_delts',
    'pullover': 'chest,lats/triceps',
    'ohp': 'front_delts/triceps,side_delts',
    'latraise': 'side_delts/',
    'frontraise': 'front_delts/',
    'rearfly': 'rear_delts/upper_back',
    'facepull': 'rear_delts/upper_back,traps',
    'rot': 'rear_delts/',
    'upright': 'side_delts/traps',
    'shrug': 'traps/',
    'neck': 'neck/',
    'row': 'lats,upper_back/biceps,rear_delts',
    'bbrow': 'lats,upper_back/lower_back,rear_delts,biceps',
    'pull': 'lats/upper_back,biceps',
    'curl': 'biceps/forearms',
    'revcurl': 'forearms/biceps',
    'wrist': 'forearms/',
    'tri': 'triceps/',
    'squat': 'quads,glutes/adductors,lower_back',
    'fsquat': 'quads/glutes,adductors',
    'legs': 'quads,glutes/adductors',
    'legpress': 'quads/glutes',
    'hack': 'quads/glutes',
    'legext': 'quads/',
    'legcurl': 'hamstrings/',
    'ghr': 'hamstrings/glutes',
    'rdl': 'hamstrings,glutes/lower_back,adductors',
    'dl': 'hamstrings,glutes,lower_back/quads,traps,forearms',
    'sumo': 'hamstrings,glutes/quads,adductors,lower_back,traps',
    'gm': 'hamstrings,lower_back/glutes',
    'hyper': 'lower_back/glutes,hamstrings',
    'thrust': 'glutes/hamstrings',
    'swing': 'glutes,hamstrings/lower_back',
    'kbsnatch': 'hamstrings,glutes,front_delts/lower_back,traps',
    'abd': 'glutes/',
    'add': 'adductors/',
    'calf': 'calves/',
    'abs': 'abs/',
    'obl': 'obliques/abs',
    'oly': 'quads,glutes,hamstrings/traps,lower_back',
    'snatch': 'quads,glutes,hamstrings/traps,lower_back,front_delts',
    'cj': 'quads,glutes,front_delts/hamstrings,traps,triceps',
    'jerk': 'front_delts,quads/triceps,glutes',
    'pushpress': 'front_delts/triceps,quads',
    'thruster': 'quads,front_delts/glutes,triceps',
    'ohsquat': 'quads,glutes/adductors,lower_back,front_delts',
}

# exercemus' first piece of equipment → ours. The first four are the codes of the first catalog
# (src/domain/format.ts); the rest is shown as written. «other» has to say which with «eq:».
EQUIPMENT = {
    'none': 'peso_corporal',
    'bench': 'peso_corporal',
    'barbell': 'barra',
    'ez curl bar': 'barra_z',
    'dumbbell': 'mancuernas',
    'cable': 'Polea',
    'machine': 'Máquina',
    'kettlebell': 'Kettlebell',
    'bands': 'Goma',
    'exercise ball': 'Fitball',
    'medicine ball': 'Balón medicinal',
}

# Their muscles → our groups, only to warn where we disagree on the primary.
THEIR_GROUP = {
    'chest': 'chest', 'serratus anterior': 'chest',
    'lats': 'back', 'middle back': 'back', 'traps': 'back', 'lower back': 'back', 'neck': 'back',
    'shoulders': 'shoulders',
    'biceps': 'arms', 'brachialis': 'arms', 'triceps': 'arms', 'forearms': 'arms',
    'quads': 'legs', 'hamstrings': 'legs', 'glutes': 'legs', 'adductors': 'legs', 'abductors': 'legs',
    'calves': 'legs', 'soleus': 'legs',
    'abs': 'core', 'obliques': 'core',
}  # fmt: skip


def fold(text):
    """As normalizeForSearch (src/domain/format.ts), and without spaces or signs: two names that fold alike clash."""
    plain = ''.join(c for c in unicodedata.normalize('NFD', text) if not unicodedata.combining(c))
    return ''.join(c for c in plain.lower() if c.isalnum())


def parse_muscles(spec, line):
    spec = TEMPLATES[spec] if spec in TEMPLATES else spec.removeprefix('=') if spec.startswith('=') else None
    if spec is None or spec.count('/') != 1:
        sys.exit(f'{line}: unknown muscles')
    primary, secondary = ([m for m in part.split(',') if m] for part in spec.split('/'))
    for m in primary + secondary:
        if m not in MUSCLES:
            sys.exit(f'{line}: unknown muscle {m}')
    if not primary or set(primary) & set(secondary) or len(set(primary + secondary)) != len(primary + secondary):
        sys.exit(f'{line}: bad muscles {spec}')
    order = list(MUSCLES)
    return sorted(primary, key=order.index), sorted(secondary, key=order.index)


def main():
    paths = [a for a in sys.argv[1:] if not a.startswith('--')]
    if len(paths) != 1:
        sys.exit(__doc__)
    source = json.loads(pathlib.Path(paths[0]).read_text(encoding='utf-8'))['exercises']
    theirs = {e['name']: e for e in source}
    old_names = {fold(e['name']) for e in json.loads(OLD_CATALOG.read_text(encoding='utf-8'))['exercises']}

    out, seen, used, differ = [], {}, set(), []
    for number, raw in enumerate(TABLE.read_text(encoding='utf-8').splitlines(), 1):
        if not raw.strip() or raw.startswith('#'):
            continue
        line = f'{TABLE.name}:{number}'
        cells = [c.strip() for c in raw.split('|')]
        if len(cells) not in (3, 4):
            sys.exit(f'{line}: 3 or 4 cells expected')
        english, name, spec = cells[:3]
        # «eq:» takes the rest of the cell: the equipment can have spaces.
        flags, _, equipment = (cells[3] if len(cells) == 4 else '').partition('eq:')
        flags, equipment = flags.split(), equipment.strip() or None
        if any(f not in ('1', 'bw') for f in flags):
            sys.exit(f'{line}: unknown option in «{cells[3]}»')
        single = '1' in flags
        bodyweight = 'bw' in flags

        primary, secondary = parse_muscles(spec, line)

        if english == '+':
            if not equipment:
                sys.exit(f'{line}: an exercise of our own needs «eq:»')
        else:
            their = theirs.get(english)
            if their is None:
                sys.exit(f'{line}: «{english}» is not in exercemus')
            if their['category'] not in CATEGORIES:
                sys.exit(f'{line}: «{english}» is {their["category"]}')
            if their.get('license'):
                sys.exit(f'{line}: «{english}» has its own license ({their["license"]["short_name"]})')
            if english in used:
                sys.exit(f'{line}: «{english}» twice')
            used.add(english)
            if equipment is None:
                equipment = EQUIPMENT.get(their['equipment'][0])
                if equipment is None:
                    sys.exit(f'{line}: «{english}» is «{their["equipment"][0]}»: say which with «eq:»')
            their_groups = {THEIR_GROUP[m] for m in their['primary_muscles']}
            if not their_groups & {MUSCLES[m] for m in primary}:
                differ.append(f'  {name}: {",".join(primary)} · exercemus: {",".join(their["primary_muscles"])}')

        if single:
            if equipment != 'mancuernas':
                sys.exit(f'{line}: «1» is for dumbbells')
            equipment = 'mancuerna'
        if equipment == 'peso_corporal':
            bodyweight = True

        key = fold(name)
        if key in seen:
            sys.exit(f'{line}: «{name}» clashes with line {seen[key]}')
        if key in old_names:
            sys.exit(f'{line}: «{name}» is already in catalog.json')
        seen[key] = number
        out.append({
            'name': name,
            'type': 'bodyweight' if bodyweight else 'external',
            'equipment': equipment,
            'primary': primary,
            'secondary': secondary,
        })

    text = '[\n' + ',\n'.join('  ' + json.dumps(e, ensure_ascii=False) for e in out) + '\n]\n'
    OUT.write_bytes(text.encode('utf-8'))

    pool = [e for e in source if e['category'] in CATEGORIES]
    left = sorted(e['name'] for e in pool if e['name'] not in used)
    by_equipment = {}
    for e in out:
        by_equipment[e['equipment']] = by_equipment.get(e['equipment'], 0) + 1
    print(f'{len(out)} exercises ({len(used)} of {len(pool)} from exercemus, {len(out) - len(used)} of our own) -> {OUT.relative_to(ROOT)}')
    print('by equipment:', ', '.join(f'{k} {v}' for k, v in sorted(by_equipment.items(), key=lambda kv: -kv[1])))
    print(f'primary group differs from exercemus in {len(differ)}:')
    print('\n'.join(differ))
    if '--left' in sys.argv:
        print(f'left out ({len(left)}):', '; '.join(left))


if __name__ == '__main__':
    main()
