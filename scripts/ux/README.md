# Pruebas de usabilidad con usuarios sintéticos

Un agente que no conoce la app ni el código hace de usuario: recibe quién es, qué quiere conseguir y un mando para el emulador (capturas, toques, texto, atrás), y al acabar cuenta por dónde fue y dónde tropezó. Para qué vale y para qué no, y lo que salió de cada tanda, en [docs/pruebas.md](../../docs/pruebas.md) y [docs/ideas.md](../../docs/ideas.md), «Usabilidad».

**Una tanda no se lanza sin que el usuario la pida**: cada prueba son de 2 a 5 minutos y unos 65.000 tokens, y van de una en una. Y lo que salga de ella se le cuenta, con propuestas, antes de cambiar nada.

## Piezas

| Fichero | Qué es |
|---|---|
| [cases.py](cases.py) | Los cinco perfiles (con su modelo y, Paco, su letra al 130 %) y las tareas. `t…` se hacen con la app con datos; `v…`, recién instalada. |
| [brief.py](brief.py) | `python scripts/ux/brief.py p3 t14` escribe lo que se le dice al agente de la prueba `p3-t14`. `--list` enseña perfiles y tareas. |
| [ux.py](ux.py) | El mando. En su primera acción, una prueba `<perfil>-<tarea>` arranca un emulador nuevo desde la instantánea de su tarea; con otro nombre (`m1`) maneja el emulador como esté, para mirar algo a mano. Límite: 30 acciones (45 con la app vacía). |
| [snapshot.py](snapshot.py) | Hace y arranca las dos instantáneas del emulador: `ux-base` y `ux-empty`. |

Hace falta Python con Pillow (`pip install pillow`), el SDK de Android (`ANDROID_HOME`, o `%LOCALAPPDATA%\Android\Sdk`) y un AVD de 1080 × 2340 (`UX_AVD`; por defecto, `Medium_Phone_API_36.0`). Las capturas y los registros van a `UX_OUT` (por defecto, `entreno-ux` en la carpeta temporal del sistema), **nunca al repo**: enseñan los datos que tenga el emulador.

## Las instantáneas

No están en el repo: viven en el AVD de este equipo. Si se pierden, o en otro equipo:

- **`ux-empty`**: instalar el APK de release, abrir la app, aceptar las notificaciones y, en Hoy, `python scripts/ux/snapshot.py save empty`.
- **`ux-base`**: lo mismo con datos dentro. Las tareas dan por hechos unos datos como los del usuario: rutinas el lunes, el martes («Día 2: Pierna y Core»), el jueves y el viernes, con calentamiento y varios meses de historial; un plan de dieta con 300 g de leche en el desayuno; cardio en la semana y «Yoga» hecho hoy. Sirve restaurar una copia de seguridad (con el modo pruebas puesto) o crearlos a mano. Después, `save base`.

Con una versión nueva de la app, sobre las que ya hay:

```bash
python scripts/ux/snapshot.py install ux-base <ruta del .apk>     # abre la app: mirar la captura
python scripts/ux/snapshot.py save base
python scripts/ux/snapshot.py install ux-empty <ruta del .apk>    # con «clear» al final, como recién instalada
python scripts/ux/snapshot.py save empty
```

`adb` se lanza desde la raíz del proyecto (AGENTS.md: su servidor se queda con la carpeta desde la que arranca).

## Una prueba

1. `python scripts/ux/brief.py p4 v03` y su salida, tal cual, como encargo de un agente nuevo con el modelo del perfil (`--list` lo dice: Sonnet para p1–p3, Haiku para p4 y p5). El agente solo necesita Bash y Read.
2. De una en una: hay un solo emulador, y cada prueba lo arranca de cero.
3. Su informe (resultado, acciones, camino, tropiezos, dificultad y qué cambiaría) se apunta en una línea, fuera del repo. Sus capturas quedan en `UX_OUT/runs/<prueba>/`, con `log.jsonl`.
4. **Lo que diga de un fallo se comprueba** en sus capturas o a mano antes de creerlo: de nueve «fallos» de la segunda tanda, tres eran suyos (un toque fuera de la hoja, un «−» de más). Los perfiles de Haiku leen peor la tarea: lo que hagan al revés es un fallo de la prueba, no de la app.

## A mano

Para comprobar un cambio sin perfil ni límite que importe:

```bash
python scripts/ux/snapshot.py start base 1.3     # o «empty»; el 1.3 es la letra al 130 %
python scripts/ux/ux.py m1 ver                    # y tocar, escribir, atras…: cada orden da la ruta de su captura
```

Un nombre vale para 30 acciones; después, otro (`m2`).
