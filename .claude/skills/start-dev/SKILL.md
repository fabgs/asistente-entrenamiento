---
name: start-dev
description: Foto del proyecto al empezar una sesión de trabajo en Entreno, con la versión y el estado de git, las pruebas pendientes, lo que queda en la hoja de ruta, las ideas abiertas y una recomendación de por dónde seguir. Úsala cuando el usuario escriba /start-dev o cuando, al empezar una conversación, pregunte qué pruebas hay pendientes, qué plan de features hay, por dónde vamos o qué toca ahora.
argument-hint: "[tema opcional: dieta, sprints, widget…]"
---

# Inicio de sesión de trabajo

El usuario empieza casi todas las conversaciones preguntando lo mismo antes de decidir nada: qué pruebas quedan y qué hay planeado. Esta skill le da esa foto en una sola respuesta, corta, para que elija.

Es **solo de lectura**: no cambies ficheros, no compiles, no lances los tests ni abras el emulador. Y no empieces ninguna tarea hasta que él diga cuál.

## Pasos

1. Desde la raíz, `python scripts/dev_status.py`. Saca la versión y el estado de git, lo que queda en PLAN.md §13, las casillas sin marcar de docs/pruebas.md y de docs/historial.md, y los títulos de docs/ideas.md. Corta las líneas largas y da `fichero:línea`: lee la línea entera solo de lo que vayas a contar (o repite con `--full`).
2. Cruza lo que salga con la memoria (el índice ya está en el contexto; abre la nota que haga falta). Las notas dicen cosas que los documentos no: qué móvil usa a diario, qué sigue sin verse en él, qué quedó decidido. Si una nota y un documento se contradicen, dilo en vez de elegir uno.
3. Las casillas sin marcar de docs/historial.md son de fases ya terminadas y muchas están cerradas más tarde en la lista corta de docs/pruebas.md. Compáralas: lo que allí ya está confirmado no es una prueba pendiente, es una casilla que se quedó sin marcar. No lo arregles ahora; dilo en una línea al final.
4. Si viene un tema (`$ARGUMENTS`), centra la respuesta en él: lee además su sección de PLAN.md y su idea en docs/ideas.md, y deja el resto en una línea.

## Qué contestar

En español y que se lea en un minuto. Con este orden:

- **Dónde estamos**: versión, si está publicada, commits posteriores a la etiqueta, y si hay algo sin commit o sin subir. Una o dos líneas.
- **Pruebas pendientes**, agrupadas por quién puede hacerlas: él en el iPhone, él en el Android, él en la calle (caminatas, sprints), o yo en el emulador. Cada una en una línea: de qué versión es y qué hay que hacer exactamente, porque la va a hacer él con el móvil en la mano. Si de una prueba solo falta una parte, di cuál.
- **Plan**: lo que queda en §13, en su orden. Si hay una fase en curso, primero ella con las casillas que le faltan. Si no hay ninguna, dilo: entonces lo siguiente sale de «Planificado» o de las ideas.
- **Ideas abiertas**: de docs/ideas.md, solo las que siguen siendo algo por hacer (no las entradas que son el registro de una tanda de pruebas ni lo ya hecho), una línea cada una. Lee el párrafo de una idea antes de resumirla: el título solo no dice si sigue viva.
- **Qué haría yo ahora**: una recomendación, con su porqué en una frase. Una, no un menú.

Si no hay nada en un apartado, una línea que lo diga; no lo rellenes. Y termina ahí: la decisión es suya. Cuando elija, vale la regla 1 de AGENTS.md (leer de PLAN.md las secciones que se vayan a tocar) antes de escribir código.
