"""What a synthetic user is told: the whole prompt of a run, on stdout.

    python scripts/ux/brief.py p3 t14      the prompt of the run p3-t14
    python scripts/ux/brief.py --list      every profile (with its model) and every task

The prompt goes as it is to an agent that knows nothing of the app or the repo, on the model the
profile says. It carries the absolute path of ux.py on this machine, so it is made here and not kept.
"""
import datetime
import pathlib
import sys

import cases

UX = pathlib.Path(__file__).resolve().parent / 'ux.py'
WEEKDAYS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']
MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

TEMPLATE = """# Prueba de usabilidad: cómo se hace

Haces de usuario de una app de móvil. NO es una tarea de programación: no hay nada que arreglar ni que escribir en ningún fichero.

## Situación

{situation}

## Quién eres

{profile}

## Tu tarea

{task}

## Cómo manejas el móvil

Solo con esta herramienta, desde Bash, y mirando cada captura con la herramienta Read (cada orden te dice la ruta de la captura nueva).

    {ux} ver
    {ux} tocar X Y
    {ux} mantener X Y
    {ux} deslizar X1 Y1 X2 Y2
    {ux} bajar        (desplaza la pantalla para ver lo de más abajo)
    {ux} subir
    {ux} escribir "texto sin acentos"
    {ux} atras
    {ux} fin exito      (o: fin abandono)

Las coordenadas X Y son las de la captura, que mide 540 de ancho por 1170 de alto (0,0 es la esquina de arriba a la izquierda). Empieza con «ver» (la primera vez tarda medio minuto: prepara el móvil).

## Reglas

- Solo puedes usar esa herramienta y leer las capturas que te da. No leas ningún otro fichero (ni el código del proyecto, ni su documentación, ni otras tareas), no uses adb por tu cuenta ni ninguna otra herramienta. Si te saltas esto, la prueba no vale.
- Compórtate como la persona que eres: decide solo por lo que se ve en la pantalla. Antes de cada acción escribe una línea con qué ves, qué esperas encontrar y por qué tocas ahí.
- Tienes un máximo de acciones («ver» no cuenta); la herramienta te dice cuántas llevas. Si esa persona se habría rendido antes, ríndete antes.
- Cuando creas que lo has conseguido, o te rindas, termina con «fin exito» o «fin abandono».
- No cambies ni borres nada que la tarea no pida.

## Informe final

Es lo único que se va a leer de ti. En español, con este formato exacto y sin nada más (200 palabras como mucho):

RESULTADO: conseguido | abandonado · pantalla final: …
ACCIONES: N
CAMINO: pantalla → qué tocaste → pantalla → … (una línea)
PRIMER SITIO: dónde miraste primero y por qué (una línea)
TROPIEZOS:
- cada momento en que dudaste, fuiste a un sitio equivocado o algo no hizo lo que esperabas, y qué esperabas (4 como mucho; «ninguno» si no hubo)
DIFICULTAD: 1 (obvio) a 5 (imposible)
CAMBIARÍA:
- como usuario, no como programador (2 como mucho)
"""


def today():
    # The emulator's clock is UTC: near midnight its «Hoy» is not this machine's.
    d = datetime.datetime.now(datetime.timezone.utc).date()
    return f'{WEEKDAYS[d.weekday()]} {d.day} de {MONTHS[d.month - 1]} de {d.year}'


def main():
    out = sys.stdout
    out.reconfigure(encoding='utf-8')
    args = sys.argv[1:]
    if args == ['--list']:
        for key, profile in cases.PROFILES.items():
            out.write(f"{key} ({profile['model']}) {profile['text']}\n")
        for key, text in cases.TASKS.items():
            out.write(f'{key} [{cases.app_state(key)}] {text}\n')
        return
    if len(args) != 2 or args[0] not in cases.PROFILES or args[1] not in cases.TASKS:
        print(__doc__)
        sys.exit(2)
    profile, task = args
    out.write(
        TEMPLATE.format(
            situation=cases.SITUATION[cases.app_state(task)].format(today=today()),
            profile=cases.PROFILES[profile]['text'],
            task=cases.TASKS[task],
            ux=f'python "{UX}" {profile}-{task}',
        )
    )


if __name__ == '__main__':
    main()
