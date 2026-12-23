# Arquitectura de Entreno

Documentación técnica de la app: capas, pantallas y navegación, base de datos, flujos y lo que corre en segundo plano. Describe **lo que hace el código**; los requisitos y las decisiones están en [PLAN.md](PLAN.md) y las normas de trabajo en [AGENTS.md](AGENTS.md). Si este documento y el código no coinciden, manda el código (y hay que corregir esto). No hace falta leerlo entero: el índice y las secciones que toque el cambio (§7 dice cuáles).

| | |
|---|---|
| Versión de la app | **1.8.10** (`versionCode` 50, `buildNumber` 50 en iOS, [app.json](app.json)) |
| Esquema de la BD | **23** (`PRAGMA user_version`, 23 migraciones) |
| Revisado | 2026-12-23, versión 1.8.10 (fase 49: aplazar una rutina, `postpone.ts` en dominio, `postponements.ts` en repositorios, la tabla `routine_postponement` y la migración 23; la hoja «Aplazar» de Hoy; el recordatorio diario pasa a avisos con fecha el día que cambia). Antes: 2026-12-14, versión 1.8.9 (fase 48: una pantalla nueva, `/mis-rutas/mapa/:id`, el mapa grande de una ruta guardada, con lo común al de una caminata en `MapExplorer.tsx`; `showBusy` y `BusyHost` en `Dialog.tsx`, la tarjeta de «Leyendo el GPX…» sin `Modal`; `pickGpx` partido en `pickGpxFile` y `readGpx`). Antes: 2026-12-09, versión 1.8.8 (fase 47: el pitido de los sprints en iOS, `SprintBeep.swift`, y `busy` en los botones de `showDialog`, que deja el diálogo con un indicador mientras se trae o se restaura una copia; dos pantallas nuevas, `/progreso` y `/records/:year`, con `RecordRows.tsx`, y Récords sin `?otros=1`; el widget de Hoy del iPhone con `flat` en los modos tintado y traslúcido). Antes: 2026-12-07, versión 1.8.7 (fase 46: el buscador de una lista, fijo sobre ella: `top` en `Screen`, `PinnedTop`, `ExerciseList` con el suyo fuera de la `FlatList` y `solidHeader` en `/ejercicios`, `/ejercicio-suelto`, `/alimentos`, `/cardio/catalogo` y `/compra`; la imagen de un entreno dibuja las filas que caben, `shareLayout.ts` y `listRoom`); 2026-12-07, versión 1.8.6 (fase 45: en iOS, el sitio para el teclado pasa a ser un hueco al final del contenido, `useKeyboardSpace`, en vez de `automaticallyAdjustKeyboardInsets`, que movía el buscador; 18 deportes más en `cardioSport`, con su icono en la app, en el widget de Android y en el del iPhone; `other` en `showPrompt` y `wheels` y `onCancel` en `pickDate`, para elegir la fecha de nacimiento con la rueda; Dieta sin las filas «Lista de la compra» del final); 2026-12-07, versión 1.8.5 (fase 44: en iOS, el desplazamiento de `Screen` sin `footer` y el de `ExerciseList` dejan sitio al teclado, `automaticallyAdjustKeyboardInsets`); 2026-12-07, versión 1.8.4 (fase 43: la lista de la compra pasa a ser del usuario: `shopping_item` y la migración 22, `/compra` en baldosas, `/compra/preparar`, `Shopping.tsx`, `shoppingIcon.ts`, `SearchField` con `onSubmit`; y `drawnScale` en `RouteMap`, para la vista previa de Compartir); 2026-12-07, versión 1.8.3 (fase 42: el carrito de la cabecera de Dieta sin su palabra; `MuscleMap`, la silueta con «Ampliar» y su hoja de una vista, y `only` en `BodyMap`); 2026-12-06, versión 1.8.2 (fase 41: terminar un ejercicio suelto desde la serie, el descanso y el ⋮, `unfinishedText`; elegir en el calentamiento empieza el ejercicio; el peso «Solo hoy» de partida; `ActionHint` y `HeaderTextButton`; la pulsación larga de `ListRow` al soltar; la fecha de nacimiento escrita, `maskTypedDate` y `parseTypedDate`, y «Completa tu perfil» que pregunta; `moveSlotToTop`; `?recien=1` en `/slot/:id` y en la actividad de cardio, `?hoy=1` en la actividad nueva y `?buscar=` en `/ejercicios`; Hoy crea la rutina sin pasar por Rutinas; los grupos y los sinónimos a medias en los buscadores; `formatSetsDoneAndPlan`); 2026-12-06, versión 1.8.1 (fase 40: en el entreno, descartar o terminar sueltan antes la guarda de Atrás, `leave`; los buscadores, `search.ts` y `exerciseSearch.ts`; `Stepper` y `NumberRow` se escriben y repiten; el carrito en la cabecera de Dieta, el catálogo sobre las rutinas y «Nuevo ejercicio» en su «+»; «Ejercicios» y «Cambiar» en el entreno; el catálogo de cardio desde Hoy pregunta «Empezar ahora» o «Ya lo he hecho», `setCardioDone` con `value`; Hoy con rutinas sin día y el ejercicio suelto sin rutinas); 2026-12-06, versión 1.8.0 (el catálogo grande de ejercicios: `exercise-catalog.json`, `EXERCISE_CATALOG` y la migración 21, `ExerciseList`; el catálogo de cardio: `/cardio/catalogo` y `cardioCatalog.ts`, también desde «Hacer otro cardio» de Hoy (`todayCardio.ts`) y con sus actividades archivadas en `settings.cardio_hidden`; el cuello, músculo 19, en `muscles.ts` y `BodyMap`; los tests en GitHub, `tests.yml`); 2026-12-05, versión 1.7.2 (el diseño del widget de Hoy en los dos móviles, §5.18: tres layouts en Android, `TodayWidgetContent` en iOS, y su vista previa en GitHub, `widget-preview.yml`); 2026-12-05, versión 1.7.1 (el widget de Hoy en el iPhone: `TodayWidget.swift` y `TodayWidgetStore.swift`, la firma «ad hoc» de `ios.yml` y §5.18); 2026-12-05, versión 1.7.0 (la lista de la compra: `/compra`, `shopping.ts` y la migración 20; el mapa sin cobertura: `tileStore.ts` en dominio y servicios, `MapTile` y §5.17; el widget de Hoy en Android: `todayWidget.ts` en dominio y servicios, `TodayWidget.kt` y §5.18); 2026-12-05, versión 1.6.5 (en Compartir, la foto se encuadra en una capa a pantalla completa, `FramingScreen`; de la 1.6.4, dos pantallas nuevas, `/comido` y `/comido/:fecha`, «Lo comido»; Historial como calendario con `MonthCalendar`; el icono de lo que entrena un entreno, `workoutKind` y `sessionKinds`; las teselas de `RouteMap` montadas un píxel y el pellizco de `PhotoPager` cuando se levanta un dedo). Lo que cambió en cada versión, en el [registro de cambios](docs/historial.md#registro-de-cambios). |

**Índice**: [1. Capas](#1-resumen-y-capas) · [2. Pantallas](#2-pantallas) · [3. Mapa de navegación](#3-mapa-de-navegación) · [4. Base de datos](#4-base-de-datos) · [5. Flujos](#5-flujos-principales) · [6. Segundo plano y nativo](#6-segundo-plano-y-nativo) · [7. Mantener este documento](#7-cómo-mantener-este-documento)

---

## 1. Resumen y capas

App Android personal (un usuario, sin servidor) para entrenar fuerza con progresión de cargas, grabar cardio (GPS, fases, sprints), llevar la dieta y el perfil corporal, con copia de seguridad en GitHub. Todo vive en una SQLite cifrada en el móvil.

### 1.1 Pila

| Pieza | Qué se usa |
|---|---|
| Framework | Expo SDK 58 · React Native 0.88 · React 19.3 · TypeScript estricto · React Compiler (`experiments.reactCompiler`) |
| Navegación | `expo-router` (rutas en `src/app/`, `typedRoutes`): un `Stack` raíz con las pestañas dentro. En Android, las pestañas JS (`expo-router/js-tabs`); en iOS (1.5.6), las nativas (`expo-router/native-tabs`, la píldora de cristal de iOS 26). En las dos, cada pestaña es un `Stack` de una pantalla para tener cabecera nativa ([TabStack.tsx](src/components/TabStack.tsx)) |
| Datos | `expo-sqlite` con **SQLCipher** y SQL escrito a mano; migraciones con `PRAGMA user_version` |
| Avisos | `expo-notifications` (solo locales: `DATE` con `alarmClock` y `WEEKLY`) + módulo nativo propio `modules/rest-timer` |
| GPS | `expo-location` + `expo-task-manager` (servicio en primer plano); en los sprints, además, el GPS del chip con un oyente propio en `modules/rest-timer` (1.5.2) |
| Secretos | `expo-secure-store` (Keystore): clave de la BD, clave de las copias, token de GitHub |
| Gráficas y mapas | `react-native-svg` (propias), `react-native-webview` + MapLibre GL JS (mapa 3D), teselas OSM/PNOA |
| Fotos | `expo-image-picker` (cámara y selector de fotos del sistema), `expo-image-manipulator` (copia reducida a 2160 px), `expo-file-system` (carpeta `Documents/photos/`) |
| iOS (1.5.5) | Sin Mac: `expo prebuild --platform ios` + CocoaPods + `xcodebuild` sin firmar en GitHub Actions ([ios.yml](.github/workflows/ios.yml), `macos-26`, Xcode 26.6); la firma la pone SideStore en el iPhone con un Apple ID gratuito (7 días, renovable desde el móvil). Desde la 1.7.1, el paso «Declarar el App Group» firma antes la app y su extensión «ad hoc» (sin identidad) con un solo permiso, el App Group del widget de Hoy ([ios-app-group.entitlements](signing/ios-app-group.entitlements)): SideStore solo registra y firma los permisos que la app ya declara. `ios.bundleIdentifier` `com.fabgs.entreno`, sin notificaciones remotas, ubicación en segundo plano (`UIBackgroundModes: location`) |
| Tests en GitHub | [tests.yml](.github/workflows/tests.yml) (`ubuntu-latest`, Node 22): `npm ci`, tipos, lint y Jest en cada push a una rama y en cada *pull request*; `ios.yml` lo llama antes de compilar el `.ipa` (`needs: tests`). Los fallos quedan como anotaciones (`python scripts/ios_runs.py tests.yml`) |
| Publicar (1.8.0) | Una Release de GitHub por versión, con la etiqueta `v<versión>`: `ios.yml` le sube el `.ipa` (paso «Publicar en la Release», solo con etiquetas `v*`) y [release_apk.py](scripts/release_apk.py) el `.apk`, compilado y firmado en el equipo del autor (la clave no está en GitHub). El texto de la Release es [.github/release-notes.md](.github/release-notes.md) |
| Builds y firma | `expo prebuild` + Gradle; `fontScale` en `android:configChanges` ([withFontScaleConfigChange.js](plugins/withFontScaleConfigChange.js), 1.6.0: cambiar el tamaño de letra del sistema ya no recrea la actividad, que cerraba la app al navegar); release firmado con la clave propia ([withReleaseSigning.js](plugins/withReleaseSigning.js)) y la prueba de rotación desde la clave pública de la plantilla ([sign_release.py](scripts/sign_release.py), [entreno-rotation.lineage](signing/entreno-rotation.lineage)); ver AGENTS.md |
| Otros | `react-native-body-highlighter` (silueta), `react-native-view-shot` + `expo-sharing` + `expo-media-library` (imagen para compartir), `expo-crypto` (AES-GCM), `date-fns` |

### 1.2 Carpetas

| Carpeta | Qué contiene | Regla |
|---|---|---|
| [src/app/](src/app/) | Rutas de expo-router (nombres en español). Cada fichero es una pantalla. | Solo UI: lee y escribe a través de repositorios, hooks y servicios. |
| [src/components/](src/components/) | Sistema de diseño ([ui.tsx](src/components/ui.tsx)), capas ([Dialog.tsx](src/components/Dialog.tsx), [Sheet.tsx](src/components/Sheet.tsx)) y piezas compuestas (tarjetas, gráficas, mapas). | Igual que las pantallas. ESLint prohíbe `Text` de RN, colores literales y tamaños numéricos. |
| [src/hooks/](src/hooks/) | `useDb`, `useLoader`, `useNow` ([data.ts](src/hooks/data.ts)); lo que tapa el teclado en iOS, para dejarle sitio al final de un scroll (`useKeyboardSpace`, 1.8.6) ([keyboard.ts](src/hooks/keyboard.ts)); escrituras en cola y guardado ([editing.ts](src/hooks/editing.ts)); sesión de cardio en vivo y la ruta seguida, y de unos sprints los puntos del chip en cada lectura y, terminados, sus trazas ([walk.ts](src/hooks/walk.ts)); el mapa de calor, construido en dos pasos ([pathHeat.ts](src/hooks/pathHeat.ts)); la actividad elegida en el catálogo de cardio abierto desde Hoy, que Hoy hace al volver (`doCardioInToday`, `usePickedCardio`, 1.8.0) ([todayCardio.ts](src/hooks/todayCardio.ts)); el tamaño de una vista que se dibuja según él (`useLayoutSize`, 1.6.2: por `onLayout` y, como React Native puede descartar ese evento, midiéndola también al montarse y unas veces más mientras no llegue; en `RouteMap`, `LineChart`, `TrackChart` y `PhotoPager`) ([layout.ts](src/hooks/layout.ts)). | |
| [src/db/](src/db/) | Interfaz `Db` ([db.ts](src/db/db.ts)), [migrations.ts](src/db/migrations.ts), [seed.ts](src/db/seed.ts), copias y borrado ([maintenance.ts](src/db/maintenance.ts)), datos de prueba (`demo*.ts`). | Depende solo de `src/domain` (y de los JSON de `data/seed`). Testeado con `node:sqlite`. |
| [src/db/repositories/](src/db/repositories/) | Un repositorio por área, con SQL tipado. | Única puerta a SQLite desde la UI. |
| [src/domain/](src/domain/) | Lógica pura: progresión, máquina del entreno, nutrición, GPS, sprints, músculos, cifrado de copias, formatos. | **TS puro**: sin React Native ni Expo (solo `date-fns`). Siempre con tests. |
| [src/services/](src/services/) | Notificaciones, temporizadores, GPS, copias, cifrado, fotos, imagen para compartir. | Único sitio que toca `expo-notifications`, `expo-location`, la cámara y el selector de fotos, el módulo nativo y la red. |
| [modules/rest-timer/](modules/rest-timer/) | Módulo nativo Kotlin: cuenta atrás en la pantalla de bloqueo, «Entreno en curso», burbuja, pitido de los sprints, parar con un botón, el GPS del chip para los sprints, PBKDF2. | Solo lo llaman los servicios. |
| [data/seed/](data/seed/) | `catalog.json` (22 ejercicios y alimentos, va en la app) y `seed.json` (datos del Excel, solo pruebas). `exercise-catalog.json` (1.8.0): los 605 ejercicios del catálogo grande con su tipo, material y músculos, que `EXERCISE_CATALOG` ([migrations.ts](src/db/migrations.ts)) convierte en SQL; generado por `scripts/build_exercise_catalog.py` a partir de la tabla [data/catalog/exercemus-es.tsv](data/catalog/exercemus-es.tsv) y la lista de exercemus. | |
| [scripts/](scripts/) | Iconos (los de la app y, con `generate_widget_icons.py`, los del widget de Hoy), simulación de sprints en el emulador, descifrar una copia en el ordenador, el estado de las compilaciones de GitHub (`ios_runs.py`), subir el APK firmado a la Release de su versión (`release_apk.py`) las pruebas de usabilidad con usuarios sintéticos ([scripts/ux/](scripts/ux/README.md): perfiles, tareas y el mando del emulador, que también sirve para mirar un cambio a mano) y `render_widget.swift`, que dibuja el widget del iPhone en un Mac de GitHub ([widget-preview.yml](.github/workflows/widget-preview.yml): al subir una rama `preview/*`, deja los PNG en la rama `ci-previews`). | |

### 1.3 Reglas entre capas

- Las pantallas y componentes **no ejecutan SQL**: usan `src/db/repositories/` (comprobado: ningún `runAsync`/`getAllAsync`/`execAsync` en `src/app`, `src/components` ni `src/hooks`, salvo el `PRAGMA key` y `migrate()` que lanza [_layout.tsx](src/app/_layout.tsx) al abrir la BD).
- Las notificaciones y el módulo nativo **solo desde `src/services/`**. Excepción: [_layout.tsx](src/app/_layout.tsx) importa `expo-notifications` para escuchar el toque en una notificación y navegar.
- `src/domain/` no importa nada de React Native ni de Expo; recibe `now` como parámetro.
- Las pantallas no llaman a `Date.now()` para escribir: repositorios y servicios reciben `now` con valor por defecto.
- Unidades: kg, fechas locales `YYYY-MM-DD`, instantes en epoch ms, día de la semana ISO (1 = lunes). La conversión a la convención de `expo-notifications` (1 = domingo) solo está en [dailyReminder.ts](src/services/dailyReminder.ts) (`isoToExpoWeekday`).
- **Colores**: ninguna pantalla ni componente escribe un color ni decide por el modo: leen `colors` de [theme.ts](src/theme.ts), que se construye **una vez, al cargar el bundle**, con `buildColors` ([palette.ts](src/domain/palette.ts)) y la preferencia del móvil ([themePreference.ts](src/services/themePreference.ts)). Cambiar el tema reinicia el JavaScript (§5.15), así que los `StyleSheet.create` de módulo siempre tienen los colores del tema en uso. La imagen para compartir usa `imageColors` (siempre oscura).
- Todo cambio en rutinas, slots, días o cardio llama a `reschedule(db)` ([editing.ts](src/hooks/editing.ts)) → `rescheduleDailyReminders()`.

```mermaid
flowchart TB
  subgraph UI["Interfaz"]
    APP["src/app<br/>pantallas (expo-router)"]
    COMP["src/components<br/>diseño y piezas"]
    HOOKS["src/hooks<br/>useLoader · editing · walk"]
  end
  REPO["src/db/repositories<br/>SQL tipado"]
  DBC["src/db<br/>migrations · seed · maintenance"]
  SERV["src/services<br/>avisos · GPS · copias · cifrado"]
  DOM["src/domain<br/>TS puro + tests"]
  NAT["modules/rest-timer<br/>Kotlin"]
  EXPO["Expo y Android<br/>SQLCipher · notifications · location · task-manager · secure-store"]
  APP --> COMP
  APP --> HOOKS
  APP --> REPO
  APP --> SERV
  APP --> DOM
  COMP --> REPO
  COMP --> SERV
  COMP --> DOM
  HOOKS --> REPO
  HOOKS --> SERV
  SERV --> REPO
  SERV --> DOM
  SERV --> NAT
  SERV --> EXPO
  REPO --> DOM
  REPO --> DBC
  DBC --> DOM
  DBC --> EXPO
```

### 1.4 Arranque de la app

```mermaid
sequenceDiagram
  participant L as _layout.tsx
  participant S as secureDatabase.ts
  participant P as SQLiteProvider (onInit)
  participant B as Bootstrap
  Note over L: al cargar el bundle: theme.ts lee el tema (almacén seguro) y construye colors, se importa gpsTracker.ts (define la tarea entreno-gps), se configura el handler de notificaciones y Appearance.setColorScheme pone el modo en lo nativo
  L->>S: prepareDatabase()
  S-->>L: clave (o null si la BD sigue sin cifrar)
  L->>P: abre entreno.db
  P->>P: PRAGMA key · migrate() · resetIfNewInstallInDevMode() · importSeed(SEED) y, si era el primer arranque, setBackupLink(null)
  P->>B: monta Bootstrap y el Stack
  B->>B: ensureChannels · si se reinició para aplicar un tema, navigate(/ajustes) · pedir permiso de notificaciones
  B->>B: rescheduleDailyReminders · restoreWorkoutInProgress · restoreCardioInProgress · maybeAutoBackup · offerNewerCopy
  B->>B: getLastNotificationResponseAsync → router.navigate(data.url)
```

Mientras `prepareDatabase()` no responde se ve una vista vacía del color de fondo. `SnackbarHost` y `DialogHost` (diálogos, menús ⋮ y diálogos de texto) cuelgan del layout raíz, por encima del `Stack`.

### 1.5 Patrones transversales

| Patrón | Dónde | Qué hace |
|---|---|---|
| `useLoader(load)` | [data.ts](src/hooks/data.ts) | Carga al enfocar la pantalla y al volver la app a primer plano; `reload()` tras escribir. No hay estado global: la BD es la fuente de verdad. |
| `queueWrite(task)` | [editing.ts](src/hooks/editing.ts) | Encadena las escrituras de los editores para no abrir dos transacciones a la vez. |
| `useSavedAtOnce` | editing.ts | Controles que guardan al momento (días de una rutina, rutina en un día). |
| `useSaveGuard(dirty, save)` | editing.ts | Formularios con un «Guardar»: al salir con cambios, «¿Guardar los cambios?». Devuelve `leave()` (`back`, o `replace('/rutinas')` si no hay historial). |
| `emitDataChanged` / `useOnDataChanged` | editing.ts | Recarga pantallas abiertas tras un «Deshacer» de Snackbar. |
| `showDialog`, `showActions` (⋮), `showPrompt`, `showSnackbar`, `showBusy` | [Dialog.tsx](src/components/Dialog.tsx) | Capas propias (nunca la alerta del sistema). Un botón de `showDialog` con `busy` (1.8.8) deja el diálogo abierto, con un indicador y su texto y sin salida, mientras dura su trabajo: traer o restaurar una copia. `showBusy(texto, trabajo)` (1.8.9) saca la misma tarjeta fuera de un diálogo (leer y guardar un GPX): la dibuja `BusyHost`, montado en la raíz tras el `Stack`, como una capa sobre todo y no como un `Modal` (en iOS uno puede no abrirse mientras se cierra el selector de ficheros); Atrás no hace nada mientras está, y espera dos fotogramas antes del trabajo para que se vea aunque este ocupe el JavaScript. |
| `Sheet` | [Sheet.tsx](src/components/Sheet.tsx) | Hoja inferior sin campos de texto. |
| `BottomBar` con `actionKey` | [ui.tsx](src/components/ui.tsx) | Acción principal fija abajo; ignora toques 600 ms al cambiar (doble toque). |
| `layers.ts` | [layers.ts](src/components/layers.ts) | Altura de la barra inferior y de las pestañas, para colocar el Snackbar encima. |
| `headerOptions` / `solidHeader` | [theme.ts](src/theme.ts) | Cabecera de todas las pantallas. En iOS (1.6.1) sin color propio: la transparente de iOS 26, que desenfoca lo que pasa por debajo; por eso toda pantalla es un scroll con `contentInsetAdjustmentBehavior="automatic"` (`Screen`, y las `SectionList` de Historial y Pesajes), que empieza bajo la cabecera y acaba sobre la barra de pestañas. Las que no son un scroll (`cardio-sesion`, `ruta`, `recta`, `mapa-calor`, `foto`) llevan `solidHeader` en [_layout.tsx](src/app/_layout.tsx). Bajo la transparente la pantalla empieza arriba del todo: `Screen` con `footer` mide dónde empieza (`measureInWindow`) para el margen del teclado. Android: siempre `solidHeader`. |

### 1.6 Inventario de módulos

<details>
<summary><b>Repositorios</b> (src/db/repositories)</summary>

| Fichero | Tablas | Funciones principales |
|---|---|---|
| [routines.ts](src/db/repositories/routines.ts) | `routine`, `routine_weekday`, `routine_slot` | `listRoutines`, `listSlots`, `createRoutine`, `renameRoutine`, `setRoutineWarmup`, `setRoutineWeekdays`, `setRoutineOnWeekday`, `archiveRoutine`, `addSlot`, `updateSlotPrescription`, `archiveSlot`, `moveSlot`, `moveSlotToTop` (1.8.2), `looseSlotFor` (la ficha de un ejercicio suelto; los que no están en ninguna rutina, en la oculta `LOOSE_ROUTINE`) |
| [sessions.ts](src/db/repositories/sessions.ts) | `workout_session`, `set_log` (y `weight_change` al terminar) | `startSession` (con calentamiento si la rutina lo tiene), `endWarmup`, `endRest`, `openSlot` (marcan dónde empieza cada serie), `updateSessionState` (también `nextExtra`, 1.5.4), `isWarmingUp`, `lastWarmupOf`, `startLooseSession`, `addLooseExercise` (desde la 1.6.0 también «solo hoy» en un entreno de rutina), `sessionSlots` (con los ejercicios de hoy y los pesos de hoy, 1.6.0), `setWeightToday` (1.6.0), `logSet`, `logWarmupSet`, `deleteSet`/`restoreSet`, `finishSession`, `refreshRecommendations`, `discardSession`, `deleteFinishedSession`, `openNextSet`, `finishedSessionsOn`, `slotHistory` (las últimas `RULE_HISTORY` sesiones de un slot, lo que mira el motor) |
| [weightChanges.ts](src/db/repositories/weightChanges.ts) | `weight_change`, `routine_slot.weight_kg` | `listOpenChanges`, `createRecommendation`, `applyChange`, `dismissChange`, `undoChange`, `setSlotWeightManually`, `expireOpenChanges` |
| [exercises.ts](src/db/repositories/exercises.ts) | `exercise` | `listExercises`, `createExercise` (recupera uno archivado con el mismo nombre), `updateExercise`, `archiveExercise`, `listArchivedExercises`, `isExerciseArchived`, `restoreExercise` |
| [postponements.ts](src/db/repositories/postponements.ts) | `routine_postponement` | `listPostponements`, `postponeRoutine`, `undoPostponement`, `forgetPostponed` (al terminar un entreno: lo aplazado a un día posterior), `dropOrphanPostponements` (al cambiar los días de una rutina o archivarla) (1.8.10) |
| [muscles.ts](src/db/repositories/muscles.ts) | `exercise_muscle` (+ lecturas de `set_log` y `routine_slot`) | `allExerciseMuscles`, `setExerciseMuscles`, `workSetsBetween`, `workSetsOfSession`, `workSetsByDate` (Constancia, 1.6.0), `loadMuscleWeek` (también el último día de cada músculo, `lastWorkedDates`, y las semanas de Constancia), `plannedWeekSets`, `loadPlanWarnings` (Avisos del plan, 1.6.0: rutinas, días y cardio → `planWarnings`), `sessionKinds` (1.6.4: lo que entrenó cada entreno terminado, por sus series de trabajo → `workoutKinds`) |
| [progress.ts](src/db/repositories/progress.ts) | lecturas | `workoutHistory`, `exerciseSessions`, `exercisesWithHistory`, `exerciseWeightChanges`, `exerciseRest` (descanso entre series de las últimas sesiones cronometradas), `exerciseUnit` (reps, segundos o pasos, según sus fichas), `cardioEntries` (de unos sprints, cuántos, el mejor tiempo y la recta; desde la 1.5.2 ya no la velocidad máxima del GPS) |
| [cardio.ts](src/db/repositories/cardio.ts) | `cardio_activity`, `cardio_log`, `settings.cardio_hidden` | `listCardio` (cada día y, al final, las «sin día»: `weekday` null, columna `no_day`), `cardioLogOn`, `setCardioDone` (con `value`, 1.8.1: lo que se dijo a mano de un cardio sin grabar, «30 min»; no pisa el de una sesión), `addCardio` (a un día o sin día), `updateCardio`, `archiveCardio`, `unarchiveCardio`; `hiddenCardioPresets` y `setCardioPresetHidden` (las actividades archivadas del catálogo de cardio, 1.8.0) |
| [cardioSessions.ts](src/db/repositories/cardioSessions.ts) | `cardio_session`, `cardio_point`, `cardio_log` (y `cardio_activity.plan` desde los sprints) | `startCardioSession` (con la ruta a seguir), `storeTrackPoints` (guarda los puntos con su origen, `source` y `speed_accuracy`, y mueve el detector de la ruta seguida: devuelve qué avisar y si la sesión es de sprints), `addTrackPoints`, `setFollowRoute`, `pause/resumeCardioSession`, `finishCardioSession`, `setSprintLaps` (bloqueo optimista), `listSprintFixes` (los puntos fusionados y los del chip, con `gnss`), `lastTrackPoint` (el último punto, con su posición), `sprintLapFixes` (los `lap_fixes` de una sesión, una lista por sprint), `finishSprintSession`, `setCardioTitle`, `setSprintStraight(db, id, {straightM, straightEnds})` (la recta: en la sesión, en la línea de su día si está terminada y, si es la última sesión de su actividad, en la actividad; devuelve si la cambió, 1.5.2), `setSprintNumbers` (sprints, descanso y cuenta de una sesión en curso, y de su actividad; nunca menos de los hechos más uno), `cardioSessionsOn` (las sesiones terminadas un día, una fila de «Hecho» cada una), `discardCardioSession` (si la actividad tiene otra sesión ese día, el registro pasa a ella) |
| [diet.ts](src/db/repositories/diet.ts) | `food`, `diet_item`, `diet_plan`, `diet_day_meal`, `diet_log` | `listFoods`, `createFood`, `updateFood`, `archiveFood`, `listDietItems`, `addDietItem`, `updateDietItemGrams`, `removeDietItem`/`restoreDietItem`, `copyDietDay`/`restoreDietDays`; planes de día (1.5.1): `listDietPlans`, `createDietPlan`, `renameDietPlan`, `deleteDietPlan`, `dietPlanNameTaken`; el día: `dietDayOverrides`/`setDietDayOverrides`, `dietLogOn`, `setEaten`, `eatenByDate`, `loadDietDay`; lo de hoy fuera del plan (1.5.4): `setEatenGrams` (otra cantidad de un alimento del plan), `addEatenFood`, `updateEatenGrams`, `removeEatenFood`/`restoreEatenFood`; «Lo comido» (1.6.4): `eatenDays` (cada día con algo marcado, con sus kcal y sus comidas) y, para corregir un día pasado, sea la fila del plan o no, `setLoggedGrams` y `removeLogged`/`restoreLogged` (al restaurar, `item_id` vuelve solo si su alimento sigue en el plan) |
| [shopping.ts](src/db/repositories/shopping.ts) | `shopping_item`, `settings.shopping_days`, `diet_item`, `food` | `loadShopping` (los alimentos de todos los planes, los días, la lista y los alimentos que se pueden añadir por su nombre), `setShoppingDays`, `addFoodToList` (una fila por alimento), `addWrittenToList`, `setShoppingState` (comprado o de vuelta), `removeFromList` (un alimento del plan por comprar queda `home`; lo demás se borra) y `restoreToList` (su «Deshacer»), `applyShoppingReview` («Pasar a la lista», en una transacción) (1.7.0; rehecho en la 1.8.4) |
| [settings.ts](src/db/repositories/settings.ts) | `settings`, `profile`, `weight_log` | `getSettings`, `updateSettings`, `getProfile`, `updateProfile`, `listWeights`, `listWeightsPage`, `logWeight`, `deleteWeight`, `loadNutritionTargets` |
| [routes.ts](src/db/repositories/routes.ts) | `route`, `cardio_session.route_*`, `follow_route_id` | `importGpxRoute` (1.4.9), `followedRoute`, `saveWalkAsRoute` (copia la línea y enlaza las caminatas que la repiten), `linkToRepeatedRoute` (al terminar), `walkRoute` (la fila o la pregunta del detalle de una caminata), `linkWalk`, `unlinkWalk`, `setRouteDeclined`, `routeList`, `routeTimes`, `renameRoute`, `deleteRoute`, `routeCount`, `routeRecordOf` (¿mejoró el mejor tiempo de su ruta?, 1.4.10) |
| [photos.ts](src/db/repositories/photos.ts) | `photo` | `addPhoto`, `listPhotos` (por orden en que se hicieron), `listRoutePhotos` (las de todas las caminatas de una ruta), `getPhoto`, `deletePhoto`, `photoFilesOf`, `allPhotoFiles` |
| [records.ts](src/db/repositories/records.ts) | lecturas | `loadRecords` (totales y por año, con los kilos movidos desde la 1.6.0; mejor serie de cada ejercicio, tiempos y caminatas), `workoutCounts` (la fila del Perfil); desde la 1.8.8, `loadExerciseRecords` (solo los ejercicios con su mejor serie, para `/progreso`; cada fila lleva `sessionsBefore` y `equipment`), `trainedExerciseCount` (la fila de Rutinas) y `loadYearRecords` (un año: totales, meses, sus récords, lo más entrenado y sus caminatas); aviso de récord (1.4.10): `recordSetsOf` (con qué se compara una serie), `sessionRecordExercises` (la etiqueta del resumen), `walkRecordText` (al guardar una caminata) |
| [hints.ts](src/db/repositories/hints.ts) | `app_meta` (`hint:*`) | `hintsSeen`, `markHintSeen` (`walk-metric`, `walk-chart`, `sprint-how`, `sprint-volume`, `heat-map`, `diet-amount`, `shopping-hold`) |
| [pathHeat.ts](src/db/repositories/pathHeat.ts) | `cardio_session` (lectura), `app_meta` (`heat-map-mode`) | `listHeatWalks` (las caminatas con GPS terminadas, la última primero, con su línea codificada), `getHeatMode`, `setHeatMode` |
| [admin.ts](src/db/repositories/admin.ts) | `app_meta` (`admin`) | `getAdminOptions` (la primera vez, sí si ya hay copia en GitHub o modo pruebas), `setAdminOptions` |
| [backupLink.ts](src/db/repositories/backupLink.ts) | `app_meta` (`backup-sha`, `backup-fingerprint`, `backup-declined-2`, `backup-pending`); lee `settings.last_backup_at` y si hay rutinas, sesiones o pesajes | `getBackupLink` (de qué copia de GitHub vienen los datos del móvil, si ya había subido y si tiene datos), `setBackupLink` (1.5.3); la huella de los datos de esa copia y la copia rechazada (1.5.6); la huella de una copia en camino, hasta que GitHub responde (`get`/`set`/`clearPendingFingerprint`, 1.6.2) |

</details>

<details>
<summary><b>Dominio</b> (src/domain, TS puro)</summary>

| Fichero | Qué resuelve |
|---|---|
| [progression.ts](src/domain/progression.ts) | `recommend()`: subir, bajar o mantener el peso de un slot (PLAN §6.2), y la descarga tras tres sesiones que no avanzan (`deloadWeight`, 1.5.0); ejemplos de las reglas para Ajustes (`raiseExamples`, `lowerExamples`, `deloadExample`) |
| [workoutMachine.ts](src/domain/workoutMachine.ts) | `setsDone`, `nextPendingSlot`, `nextStep`, `slotToOpen`, `looseSlotIds`, `unfinishedText` (1.8.2: lo que queda al terminar antes de tiempo, en series si es un ejercicio a medias); «Hacer otra cosa» (1.6.0): `extraSlotIds`, `parseWeightToday`, `withWeightToday` |
| [warmup.ts](src/domain/warmup.ts) | Propuesta de aproximaciones (50 % × 10, 70 % × 5, 85 % × 3 o las de la última vez) |
| [nutrition.ts](src/domain/nutrition.ts) | Edad, TMB, gasto, objetivos, macros, desviación (PLAN §4–5); `targetMacros`, los objetivos como macros para compararlos con lo comido (1.6.4) |
| [diet.ts](src/domain/diet.ts) | La dieta de un día (1.5.1): de qué plan sale cada comida (`DietSource`, `mealSources`, `overridesOf`), cambiar el plan sin tocar lo marcado (`switchDayPlan`, `dayPlan`), el día frente a su plan (`dayProgress`), un día pasado por comidas con su total (`eatenDay`, 1.6.4) y sus textos (`dietLine`, `mealsLine`, `keptMealsLine`, `eatenLine`, `mealsCount`) |
| [bodyProfile.ts](src/domain/bodyProfile.ts) | Objetivo Perder/Mantener/Ganar ↔ `deficit_kcal`, niveles de actividad, qué falta del perfil |
| [schedule.ts](src/domain/schedule.ts) | Días ISO, fechas locales, `buildDailyMessage`, `isoToExpoWeekday`, frase de ánimo |
| [postpone.ts](src/domain/postpone.ts) | Aplazar una rutina (1.8.10): `routinesOn` (lo que toca en una fecha y lo aplazado de ella), `originOf`, `postponeDays` (los días a los que puede ir), sus textos, y `dailyReminders` con `DAILY_REMINDER_IDS` (los avisos de la semana, §5.11) |
| [muscles.ts](src/domain/muscles.ts) | 19 músculos (con el cuello, 1.8.0), series por músculo (1 / 0,5), niveles, `CATALOG_MUSCLES` y `CATALOG_MUSCLE_FIXES` (1.6.1, exercemus), patrón de movimiento; «Últimos días»: `lastWorkedPerMuscle`, `recencyLevel`, `calendarDaysBetween`, `formatDaysAgo`; Constancia (1.6.0): `recentWeeks`, `setsPerWeek`, `constancy`, `formatConstancy`; `formatSetsDoneAndPlan` («6 hechas · plan 11», 1.8.2) |
| [planWarnings.ts](src/domain/planWarnings.ts) | Avisos del plan (1.6.0): un músculo trabajado un solo día (`TRAINED_DAY_SETS`) y sprints el día después de isquios (`planWarnings`, `planWarningText`, `isSprint`) |
| [workoutTimes.ts](src/domain/workoutTimes.ts) | Tiempos del entreno: serie, descanso real (`restsOf`), atípicos, medianas frente al plan (`restStats`, `sessionTimes`, `exerciseTimes`, `exerciseRestAcross`), duración de una rutina (`workoutDuration`) |
| [records.ts](src/domain/records.ts) | Récords: mejor serie de un ejercicio en su unidad (`exerciseBest`, `recordReading`), entrenos por semana de un año, kilos movidos (`liftedKg`, `liftedFigure`, 1.6.0), caminatas por actividad (`walkRecords`); las listas de la 1.8.8: `sessionsBefore`, `latestRecords` («Últimos récords», con el umbral de 3 entrenos), `yearMonths` y `mostTrained`; aviso «Nuevo récord» (1.4.10): `recordOf` (¿bate la serie a la mejor?, con su umbral de 3 entrenos), `recordText`, `sessionHasRecord` (la etiqueta del resumen), `longestWalkText` |
| [shareLayout.ts](src/domain/shareLayout.ts) | Cuántas filas se dibujan en la imagen de un entreno o de unos sprints: las que caben, y «+N más» con su sitio cuando no caben todas (`rowsThatFit`, 1.8.7) |
| [cardioSport.ts](src/domain/cardioSport.ts) | El deporte de una actividad de cardio por su nombre, para su icono (`cardioSport`); 24 deportes desde la 1.8.6: todo el catálogo de cardio menos la elíptica |
| [search.ts](src/domain/search.ts) | Buscar (1.8.1): `parseSearch` (las palabras sin tildes, mayúsculas, plurales ni «de», «con»…; cada una, como se escribió y con su sinónimo), `searchRank` (manda la peor palabra: en qué grupo de campos coincide y, al final, a mitad de palabra), `startsWith` y `matchesSearch` (alimentos). Desde la 1.8.2, la última palabra vale también como principio de un sinónimo (`halfTypedSynonyms`: «nat» → natación → nadar) y, en `exerciseSearch.ts`, el nombre de un grupo muscular pone delante los ejercicios de ese grupo |
| [exerciseSearch.ts](src/domain/exerciseSearch.ts) | `searchExercises` (nombre → músculos principales, grupo y material → secundarios), `EXERCISE_SYNONYMS` y `COMMON_EXERCISES` (58 básicos, primero a igualdad) |
| [cardioCatalog.ts](src/domain/cardioCatalog.ts) | El catálogo de cardio (1.8.0): `CARDIO_CATALOG`, su búsqueda sin las archivadas o solo con ellas (`searchCardioCatalog`, con `CARDIO_SYNONYMS` y orden desde la 1.8.1), la duración de uno apuntado a mano (`formatDoneMinutes`), lo que guarda cada actividad elegida (`presetFields`), las archivadas como se guardan (`parseHiddenPresets`, `setPresetHidden`) y la actividad del usuario que corresponde a una del catálogo al hacerla desde Hoy (`activityOfPreset`) |
| [routeFollow.ts](src/domain/routeFollow.ts) | Seguir una ruta (1.4.9): la ruta en metros (`buildFollowLine`), el detector dentro/fuera con histéresis, el progreso con su ventana y el sentido (`followStep`), lo que dice la píldora y la notificación (`followView`, `followText`, `followNotice`) y lo que queda de la ruta por dibujar (`routeAhead`, 1.4.10) |
| [pathHeat.ts](src/domain/pathHeat.ts) | Mapa de calor (1.4.10): caminatas distintas por celda de 25 m con margen de 10 m (`addHeatWalks`), el peso por antigüedad y los niveles de «Últimos 30 días» (`recencyWeight`, `recentTone`) y de «Siempre» (`alwaysCuts`, `alwaysTone`), una línea por camino cortada por nivel y simplificada (`heatLines`), el encuadre (`heatFrame`), la lectura de un toque (`heatCellAt`, `heatReading`) y la leyenda (`heatLegend`) |
| [palette.ts](src/domain/palette.ts) | Los colores (1.4.10): las dos paletas, los cuatro acentos, `buildColors(modo, acento)`, la preferencia (`parseThemePreference`, `themeLabel`; «Sistema» desde la 1.6.0: `resolveMode`, `shouldFollowSystem`, `TAB_PATHS`) y utilidades de color (`contrast`, `over`, `mix`, `withAlpha`) |
| [gpx.ts](src/domain/gpx.ts) | GPX sin dependencias: leer (`parseGpx`, `checkGpxRoute`) y escribir (`toGpx`, `walkElevation`, `gpxFileName`) |
| [routes.ts](src/domain/routes.ts) | Mis rutas: ¿repite una caminata una ruta? (`routeMatch`: salida y llegada, distancia, celdas de 25 m, sentido; `bestRouteMatch`), por qué una vez no compite por el mejor (`exclusionOf`), comparación con las anteriores y sus textos (`visitLines`, `routeRecords`, `routeQuestion`) y el récord de una ruta (`routeRecordText`, 1.4.10) |
| [zoom.ts](src/domain/zoom.ts) | Geometría del zoom de las fotos (worklets): encaje, límites, pellizco sobre los dedos, página tras deslizar; el encuadre de la foto de la imagen para compartir (1.6.0: `PhotoFrame`, `coverRect`, `dragFrame`, `zoomFrame`) |
| [progress.ts](src/domain/progress.ts) | Volumen, récords, 1RM estimado (Epley, hasta 12 reps), escalas de ejes, agrupar por meses, y la fecha de un día como título (`formatDayTitle`: «Jue 3 dic», 1.6.4) |
| [todayWidget.ts](src/domain/todayWidget.ts) | La foto que dibuja el widget de Hoy (1.7.0): `widgetSnapshot` (los ítems de cada día de la semana, con lo aplazado en su fecha, 1.8.10; lo hecho con su fecha, textos y colores) y `widgetCardioIcon` (el mismo icono que `cardioIcon`; cada `WidgetIcon` tiene su dibujo en Android, `ICONS` de `TodayWidget.kt`, y su símbolo del sistema en el iPhone, `todaySymbols`, donde uno que ese iOS no tenga pasa a ser el ✓) |
| [shopping.ts](src/domain/shopping.ts) · [shoppingIcon.ts](src/domain/shoppingIcon.ts) | La lista de la compra (1.7.0; del usuario desde la 1.8.4): `planGrams` (la suma de cada alimento en los planes de los días de la semana elegidos), `shoppingList` (lo que queda, por nombre sin tildes, y lo comprado, lo último primero; cada baldosa con lo que el plan pide de ella), `shoppingReview` («Preparar la compra»: lo del plan, marcado salvo lo dejado en casa), `shoppingSuggestions` (lo que ofrece la caja al escribir) y `resolveWritten` (lo escrito es el alimento o la cosa de ese nombre, o algo nuevo), `cleanShoppingName`, `shoppingAmount` («840 g», «1,26 kg»), `shoppingLabel` («Quedan 15»), `shoppingDaysLabel` y `shoppingText` (lo que falta, para enviar); `parseShoppingDays`/`serializeShoppingDays`. `shoppingIcon` da la clase de dibujo de una cosa por su nombre (palabras en singular y sin tildes; una frase gana a sus palabras) y `shoppingInitial` su inicial |
| [calendar.ts](src/domain/calendar.ts) | El mes de Historial como calendario (1.6.4): `monthGrid` (semanas de lunes a domingo), `shiftMonth`, `monthRange` (del mes de lo primero registrado al de hoy) y `dayToOpen` (hoy, o el último día con algo de otro mes) |
| [workoutKind.ts](src/domain/workoutKind.ts) | Lo que entrena un entreno o un día de rutinas, para su icono (1.6.4): `workoutKind` (Empuje, Tirón, Torso, Pierna, Cuerpo completo o Core, de sus series por patrón de movimiento, con el 75 % como «casi todo») y `workoutKinds` (por grupos) |
| [cardioPlan.ts](src/domain/cardioPlan.ts) | Planes LISS/MISS/HIIT → fases y alarmas; `sharesLockCountdown` |
| [cardioPool.ts](src/domain/cardioPool.ts) | «Hacer otro cardio»: agrupar el cardio igual (`cardioKey`), qué se ofrece y en qué orden (`cardioPool`: lo hecho hoy, lo «sin día», lo de otros días), su última línea (`poolLine`) y las caminatas que se pueden empezar (`walksToStart`) |
| [gps.ts](src/domain/gps.ts) | Filtrado, distancia, tramos, muestras, parciales, polilínea |
| [walkStats.ts](src/domain/walkStats.ts) | Cifras del panel de la caminata |
| [trackChart.ts](src/domain/trackChart.ts) | Series, zoom y escalas de la gráfica de la ruta |
| [mapView.ts](src/domain/mapView.ts) | Teselas de OSM y encuadre del mapa estático (`fitView`; `fitViewExact`, entre niveles de zoom y con `maxScale` para algo tan corto como una recta) |
| [tileStore.ts](src/domain/tileStore.ts) | Las teselas guardadas en el móvil (1.7.0): el nombre de su fichero (`tileFileName`/`parseTileFileName`), cuándo se vuelve a pedir (`isStaleTile`, 30 días), cuáles se borran al pasar el límite (`tilesToDelete`, de 60 MB a 48 MB, las más antiguas) y con qué se dibuja una que falta (`tileSubstitute`: un trozo de una de menos zoom o los cuartos del nivel siguiente) |
| [sprint.ts](src/domain/sprint.ts) | Estado de los sprints a partir de las vueltas y transiciones; la cuenta previa del plan (`leadMs`) y la parada de un botón y la aplicada tarde (`stopLap`), 1.5.0. Medición (`measureSprint`, 1.5.2): elige la fuente (los puntos del chip si cubren el sprint; si no, los fusionados), corrige solo el punto que se aparta de sus dos vecinos (ya no la mediana de 3), lee más tarde una curva que despega tarde (`curveLag`) y deja en «weak» lo fusionado y lo que no cuadra entre posiciones y velocidades. La recta: `markedStraight` (extremos y metros), `straightElsewhere`; las cifras: `straightSpeedMs`, `bestSprint`, `gpsTopSpeed`, `formatSprintResult(laps, straightM)` («6 × 36 m · mejor 7,0 s»); el mapa del detalle: `sprintTraces`, `sprintsPlace`; `encodeLapFixes`/`decodeLapFixes` |
| [photos.ts](src/domain/photos.ts) | Fecha y GPS del EXIF de una foto y dónde va en la ruta (`placeFromFix`, `placeAtTime`, `photoPlace`, `walkTrackOf`); imágenes sin sesión (`photosWithoutSession`) |
| [secretTaps.ts](src/domain/secretTaps.ts) | Siete toques en la versión para ver u ocultar las opciones de administrador (`addTap`, `tapOutcome`) |
| [backupCipher.ts](src/domain/backupCipher.ts) | Formato de copia cifrada, PBKDF2/AES con un «kit» inyectado |
| [backupLink.ts](src/domain/backupLink.ts) | La copia de GitHub de la que viene el móvil (1.5.3): `mayReplaceCopy` (¿puede una subida sustituir la copia que hay sin preguntar?) y `copyContents` (qué trae una copia, para la pregunta antes de restaurarla) |
| [format.ts](src/domain/format.ts) | Formatos es-ES (kg, duraciones, fechas, tamaños de fichero, series con su unidad `formatSetGroups`/`formatSetValues`, `workoutTitle`) y la fecha que se escribe (1.8.2): `typedDateOf`, `maskTypedDate` (pone las barras de «DD/MM/AAAA») y `parseTypedDate` (la fecha o por qué no vale) |
| [types.ts](src/domain/types.ts) | Tipos compartidos (`IsoWeekday`, `RepTarget`, `Recommendation`…) |

</details>

<details>
<summary><b>Servicios</b> (src/services)</summary>

| Fichero | Qué hace | Lo usan |
|---|---|---|
| [notifications.ts](src/services/notifications.ts) | Handler, canales, permisos, abrir ajustes de Android, `resetNotifications` | `_layout`, Ajustes, backup, entreno |
| [restTimer.ts](src/services/restTimer.ts) | Alarma `rest-<sesión>` + cuenta atrás nativa del descanso | Entreno, Hoy |
| [workoutInProgress.ts](src/services/workoutInProgress.ts) | Notificación fija «Entreno en curso» y sus textos | Entreno, Hoy, `_layout` |
| [todayWidget.ts](src/services/todayWidget.ts) | `refreshTodayWidget`: le manda al widget de Hoy (Android y, desde la 1.7.1, iPhone) el plan de la semana y lo hecho hoy (§5.18); nunca falla | dailyReminder, Hoy |
| [dailyReminder.ts](src/services/dailyReminder.ts) | Los avisos de la semana, 7 semanales salvo con algo aplazado (y, al terminar, `refreshTodayWidget`: los mismos cambios son los que enseña el widget) | `_layout`, Ajustes, `editing.ts`, backup |
| [cardioSession.ts](src/services/cardioSession.ts) | Iniciar (siguiendo una ruta o no), pausar, reanudar, terminar (y enlazar la caminata a la ruta que repite o seguía) y descartar cardio; seguir o dejar de seguir una ruta (`followRoute`) y el aviso (`setRouteAlert`) | Hoy, sesión de cardio, ruta, `_layout` |
| [routeAlert.ts](src/services/routeAlert.ts) | Notificación inmediata al salirse de la ruta seguida, el recordatorio y la vuelta (`notifyFollow`), y quitarla (`dismissRouteAlert`) | `gpsTracker`, cardioSession, ruta |
| [gpx.ts](src/services/gpx.ts) | Elegir un GPX (`pickGpxFile`) y leerlo y comprobarlo (`readGpx`; separados en la 1.8.9 para enseñar «Leyendo el GPX…» entre los dos); exportar una caminata o una ruta (`shareWalkGpx`, `shareRouteGpx`) | Mis rutas, ruta, sesión de cardio |
| [cardioTimer.ts](src/services/cardioTimer.ts) | Alarmas de cambio de fase | cardioSession, sprintSession |
| [sprintSession.ts](src/services/sprintSession.ts) | Acciones de los sprints, pitido, cuenta atrás y la notificación del sprint en marcha; aplicar la parada de un botón (`applyButtonStop`, 1.5.0); arranca y para el oyente del chip con el GPS de los sprints y, al terminar, espera sus puntos hasta 2,5 s tras la última parada (1.5.2) | `SprintLive`, cardioSession |
| [gpsTracker.ts](src/services/gpsTracker.ts) | Tarea `entreno-gps` (guarda los puntos lote a lote, avisa si te sales de la ruta seguida y, en unos sprints, trae con cada lote los puntos del chip) y arrancar/parar el GPS; el GPS del chip (1.5.2): `storeSprintGnss` (guarda lo que el oyente dio desde la última vez, o lo arranca si no escuchaba), `startSprintGps`/`stopSprintGps`; `currentPlace` (dónde está el móvil, sin pedir permiso, para abrir un mapa) | cardioSession, sprintSession, `walk.ts`, Recta, `_layout` |
| [secureDatabase.ts](src/services/secureDatabase.ts) | Clave SQLCipher, cifrar una BD antigua, conexión de la tarea GPS | `_layout`, gpsTracker |
| [backup.ts](src/services/backup.ts) | Exportar/importar, GitHub (solo sube encima de la copia de la que viene el móvil: `ForeignCopyError`, `foreignCopyInGithub`, 1.5.3), modo pruebas, contraseña de las copias | Ajustes, Cifrado, Hoy, entreno, cardio, `_layout` |
| [backupCipher.ts](src/services/backupCipher.ts) | Kit nativo (PBKDF2 del módulo + AES-GCM de `expo-crypto`) y la clave guardada | backup |
| [githubBackup.ts](src/services/githubBackup.ts) | API de contenidos de GitHub: `getFileSha`, `putFile` (pregunta con el `sha` que hay antes de construir y mandar la copia, y devuelve el nuevo) y la descarga raw. Cada lectura con una URL distinta (`freshUrl`, 1.6.2): GitHub responde `max-age=60` y iOS lo guardaba en caché | backup |
| [photos.ts](src/services/photos.ts) | Hacer una foto o elegirla de la galería, guardar su copia reducida, quitarla y borrar las de una sesión; recuperar la que Android dejó a medias (`recoverPendingPhotos`); imágenes sin sesión | Sesión de cardio, Resumen, Foto, Compartir, cardioSession |
| [tileStore.ts](src/services/tileStore.ts) | Las teselas de los mapas en `Documents/tiles` (1.7.0): `isTileKept` y `keptTileUri`, `fetchTile` (descarga en cola de 4, con pausa de 10 s tras un fallo), `refreshIfStale`, `dropTile` (un fichero dañado), el recorte al pasar de 60 MB, `tileStoreBytes` y `clearTileStore` (§5.17) | `MapTile`, `RouteMap`, Ajustes |
| [shareImage.ts](src/services/shareImage.ts) | Captura de una vista, guardar en la galería, compartir | Compartir |
| [network.ts](src/services/network.ts) | ¿Se pueden cargar teselas ahora? | Compartir |
| [themePreference.ts](src/services/themePreference.ts) | El tema del móvil en el almacén seguro (lectura síncrona al cargar el bundle), aplicarlo reiniciando el JavaScript (`applyTheme` → `reloadAppAsync`) y volver a Ajustes; con «Sistema», reiniciar al volver a la app si el móvil cambió de modo y volver a la misma pestaña (`restartForSystemMode`, 1.6.0); `consumeThemeReturn` da la pantalla a la que volver | `theme.ts`, Apariencia, `_layout` |

</details>

<details>
<summary><b>Componentes</b> (src/components)</summary>

| Fichero | Qué es |
|---|---|
| [ui.tsx](src/components/ui.tsx) | Sistema de diseño: `AppText`, `Value`, `Screen` (con `top`, 1.8.7, algo fijo sobre el desplazamiento: el buscador de una lista, en un `PinnedTop`, y con `scrollKey`, lo que se busca: al cambiar, el desplazamiento vuelve a su principio; la ruta de esa pantalla lleva `solidHeader`, porque bajo la cabecera transparente de iOS lo fijo empezaría detrás de ella. En iOS su desplazamiento deja sitio al teclado: con `footer`, un `KeyboardAvoidingView`; sin él, un hueco del alto del teclado al final del contenido, `useKeyboardSpace`, 1.8.6: el ajuste automático de iOS de la 1.8.5 recolocaba el scroll sin contar la cabecera transparente y el buscador acababa bajo ella), `BottomBar`, `Card`, `ListGroup`/`ListRow`, `Section`, `Button`, `IconButton` (con `caption`, 1.8.2: una palabra pequeña bajo el icono, «Editar» en la tarjeta de una rutina), `Segmented`, `DayPicker` (hoy, con la palabra «hoy», 1.8.2), `Stepper`, `NumberRow` (los dos: tocar el valor lo escribe y mantener «−»/«+» repite, `useHoldRepeat`, 1.8.1; el valor lleva la raya de un campo, 1.8.2), `ActionHint` (1.8.2: la píldora «Cambiar» de una fila que se toca), `HeaderTextButton` (1.8.2: un icono de cabecera con su palabra, «Terminar» en un ejercicio suelto; «Compra» en Dieta hasta la 1.8.3), `TextField`, `DateField`, `TimeField`, `DurationField`, `Tag`, `CheckMark`, `EditableTitle`, `ExerciseIcon`, `WORKOUT_KIND_ICON` y `workoutIcon` (1.6.4: el icono de lo que entrena un entreno; sin clase, la mancuerna), `Figure`, `ROW_ICON_INSET`, `EmptyState`… |
| [Dialog.tsx](src/components/Dialog.tsx) · [Sheet.tsx](src/components/Sheet.tsx) · [layers.ts](src/components/layers.ts) | Diálogo, menú ⋮, diálogo de texto (con `format` y `validate`, 1.8.2: la fecha de nacimiento se escribe con su máscara y dice por qué no vale; y con `other`, 1.8.6: otra manera de contestar, bajo el campo, que cierra el diálogo: «Elegir con la rueda»), Snackbar; hoja inferior; colocación de capas |
| [RoutineCard.tsx](src/components/RoutineCard.tsx) · [Recommendation.tsx](src/components/Recommendation.tsx) | Tarjeta de rutina (modos Hoy y Rutinas); cajas y líneas de sugerencia de peso |
| [SlotRow.tsx](src/components/SlotRow.tsx) | Un ejercicio de una rutina como fila: icono, nombre, la carga como cifra a la derecha («35 kg», «15 kg / lastre») y la prescripción debajo. Rutinas, Hoy, editor de rutina y «Ejercicio suelto» |
| [Ring.tsx](src/components/Ring.tsx) | Anillo del descanso (Reanimated) |
| [LineChart.tsx](src/components/LineChart.tsx) · [TrackChart.tsx](src/components/TrackChart.tsx) · [MetricBoard.tsx](src/components/MetricBoard.tsx) | Gráfica de progreso/peso; gráfica de la ruta; panel de cifras de la caminata |
| [RecordRows.tsx](src/components/RecordRows.tsx) | Las filas de Récords que comparten tres pantallas (1.8.8): `ExerciseRecords` (un ejercicio con su mejor serie, que abre su progreso; admite una fila más al final) y `WalkSections` (un bloque por actividad con GPS) |
| [Routes.tsx](src/components/Routes.tsx) | Mis rutas: la fila de una ruta (`RouteRow`, con «Importada de un GPX»), en el detalle de una caminata la fila de su ruta o la tarjeta «¿Es una variante de…?» (`WalkRouteBlock`), la hoja «Seguir una ruta» (`FollowRouteSheet`) y la píldora bajo las cifras (`RouteFollowPill`) |
| [RouteMap.tsx](src/components/RouteMap.tsx) · [InteractiveMap.tsx](src/components/InteractiveMap.tsx) | Mapa estático SVG sobre teselas OSM, con una cámara donde se hizo cada foto (y miniatura, y la de las filas centrada en la columna de los iconos, `RouteRowThumbnail`), con velo solo en el modo oscuro y `palette` para dibujarse siempre en oscuro en la imagen para compartir; MapLibre en un WebView, que también pinta el mapa de calor (`heat`: caminos con su color, ancho y borde, teselas casi sin color y el toque ajustado al camino más cercano). Desde la 1.5.2, `RouteMap` dibuja `traces` (líneas finas sobre la ruta: el camino de cada sprint), admite `maxScale` con `exactFit` y un `label` de accesibilidad; `InteractiveMap` tiene el modo `pick` para marcar un sitio: una cruz fija en el centro, el mapa se mueve debajo sin girar, `onCenter` dice dónde está la cruz, una línea la une al extremo ya fijado (`anchor`) y `centerOn` lleva la cámara a un punto. Desde la 1.6.4 cada tesela de `RouteMap` se dibuja un píxel de pantalla más grande, por debajo de la siguiente (`TILE_BLEED`): Yoga redondea la posición y el tamaño de cada vista por separado y, dentro de una vista con el origen en medio píxel (la vista previa centrada de la imagen para compartir), dejaba rayas de un píxel entre teselas. Desde la 1.7.0 cada tesela es un [MapTile.tsx](src/components/MapTile.tsx): se dibuja desde su fichero en el móvil, la descarga la primera vez y, mientras falta, pone lo que otras guardadas enseñan de su sitio (§5.17); `onKept` dice si el mapa entero está guardado. Desde la 1.8.4, `drawnScale` es la escala a la que un padre lo dibuja (la vista previa de Compartir, con `transform: scale`): el píxel de más de cada tesela se divide por ella, para que siga siendo un píxel de los que se ven |
| [MapExplorer.tsx](src/components/MapExplorer.tsx) | Un mapa interactivo a pantalla completa (1.8.9, sacado de `/ruta/:id`): `InteractiveMap` con «Volver», 2D/3D (el último usado, guardado en el módulo), Mapa/Satélite con su aviso, ver la ruta entera, norte, las marcas de cada km (`kmMarks`) y los estados «Cargando…» y «Sin conexión». Lo que va encima de su parte de abajo (la hoja de una caminata, «Recentrar») llega como `children(offline)`, con `bottomInset` para su altura. Lo usan el mapa de una caminata y el de una ruta guardada |
| [ShareCard.tsx](src/components/ShareCard.tsx) | Imagen de caminata y de entreno: historia 1080 × 1920 o cuadrado 1080 × 1080 (`FRAMES`), estilos Mapa · Foto (la foto encuadrada con un valor compartido de Reanimated, 1.6.0) · Oscuro · Sin fondo con la ruta en el mismo sitio en los tres primeros (en Mapa, zoom entre niveles con `fitViewExact`); las cifras con su unidad más pequeña (la duración en partes, «1 h 56 min», `durationParts`, 1.5.4) y un hueco fijo entre columnas; la marca y «© OpenStreetMap» en la última línea; del entreno, las filas que caben entre las cifras y la marca (`listRoom` cuenta ese hueco con los tamaños de `shareType` y las líneas del título, y `rowsThatFit` dice cuántas son, 1.8.7; en la historia acaban donde Instagram empieza a tapar, `listEnd`) |
| [Photos.tsx](src/components/Photos.tsx) | Fotos de una sesión: tira de miniaturas con «Añadir» (o la fila «Añadir foto»), menú «Hacer una foto» · «Elegir de la galería» |
| [PhotoPager.tsx](src/components/PhotoPager.tsx) | Visor de fotos con páginas y zoom (pellizco, doble toque, arrastre) en un solo juego de gestos de `react-native-gesture-handler` 3 y Reanimated. En iOS el pellizco sigue vivo con un dedo y su punto medio salta a ese dedo: desde la 1.6.4 no se mueve nada con menos de dos (`numberOfPointers`) y, si vuelve el segundo, se ancla de nuevo (`anchorPinch`) |
| [MonthCalendar.tsx](src/components/MonthCalendar.tsx) | Un mes de Historial como calendario (1.6.4): cabecera con ‹ mes › y su resumen, una celda por día con el icono de su entreno y un punto si hubo cardio (`DayMark`), hoy con el número en el acento, los días por venir apagados y la leyenda de los iconos del mes |
| [Sprint.tsx](src/components/Sprint.tsx) · [SprintLive.tsx](src/components/SprintLive.tsx) | Sprints (1.5.2): las cifras (`SprintStats`: el mejor tiempo y, con recta, su velocidad media), la tabla (`SprintTable`: con recta, «# · Tiempo · Media · GPS»; el mejor tiempo en verde y lo del GPS en gris), la tarjeta de la recta (`StraightCard`: su mapa si se marcó y la fila que abre `/recta/:id`), las notas (`SprintNotes`) y el detalle de una sesión terminada (`SprintDetails`, con las trazas de cada sprint); la pantalla en directo: «Listo» (la secuencia dibujada, la tarjeta de la recta, la fila del plan con su hoja «Plan» y «Salida en N s»), cuenta, sprint, descanso y «Hechos» |
| [liveCardio.ts](src/services/liveCardio.ts) | iOS (1.5.7): la caminata en la Actividad en directo (`showLiveWalk`, con `liveWalk` de [liveActivity.ts](src/domain/liveActivity.ts): tiempo sin pausas, distancia y ritmo medio); la tarea del GPS la refresca cada 10 s (`refreshLiveWalk`); `startTracking` la pone, pausar la para, terminar o descartar la quitan, y al arrancar sin nada en curso se quita la que quedara (`clearStaleLiveActivity`) |
| [TabStack.tsx](src/components/TabStack.tsx) | El layout de cada pestaña (1.5.6): un `Stack` de una pantalla con su título, para tener cabecera nativa (las pestañas JS ya no dibujan la suya); en iOS, además, la altura de la barra nativa para el Snackbar (`setNativeTabBarHeight`: el área segura de la pestaña) |
| [CopySync.tsx](src/components/CopySync.tsx) | Dos móviles (1.5.6): `offerNewerCopy` y el diálogo «Hay una copia más nueva», que desde la 1.8.8 se queda con «Trayendo los datos del otro móvil…» mientras los trae (`busy`); montado en la raíz, sube lo cambiado al salir de la app y busca una copia más nueva al volver |
| [DatePicker.tsx](src/components/DatePicker.tsx) · [datePick.ts](src/components/datePick.ts) | `pickDate` (1.5.6): el diálogo de fecha u hora de Android, o en iOS una hoja con la rueda del sistema y «Listo» (`DatePickerHost`, en la raíz). Lo usan `TimeField` y `DateField`, y la fecha de nacimiento, que se escribe en un `showPrompt` (1.8.2) y desde la 1.8.6 ofrece también la rueda: `wheels` (en Android, ruedas de día, mes y año en vez del calendario) y `onCancel` (cerrado sin elegir) |
| [Diet.tsx](src/components/Diet.tsx) | Piezas de la pestaña Dieta (1.5.1): rejillas `PlanTotals` (frente a objetivos) y `EatenTotals` (lo comido frente al plan), `FoodRow` (editar) y `TickRow` (marcar; mantenerla pulsada, la cantidad de hoy, 1.5.4), `ExtraRow` (lo comido fuera del plan, 1.5.4), `EatenRow` (algo comido un día pasado, 1.6.4), `ShoppingRow` (un alimento de «Preparar la compra», con casilla cuadrada; hasta la 1.8.4, de la lista), `MealTickHeader`, `GramsEditor`, `CopyDays`. `EatenTotals` sirve también frente a los objetivos (`against`) |
| [Shopping.tsx](src/components/Shopping.tsx) | La lista de la compra en baldosas (1.8.4): `ShoppingGrid` (tres por fila, dos con la letra ampliada, `useShoppingColumns`; el ancho sale de la ventana menos los márgenes de `Screen`; tocar y, al soltar, mantener pulsado), `ShoppingDisc` (el dibujo en el círculo de una fila) y `SHOPPING_ICON`, el icono de cada clase de `shoppingIcon` |
| [BodyMap.tsx](src/components/BodyMap.tsx) · [MuscleWeek.tsx](src/components/MuscleWeek.tsx) · [MusclePicker.tsx](src/components/MusclePicker.tsx) | Silueta (única que importa la librería; las dos vistas o, con `only`, una); «Músculos» del Perfil en dos modos (Esta semana · Últimos días) y la silueta del resumen, las dos con «Ampliar» (`MuscleMap`, 1.8.3: una hoja con una vista a la vez, «De frente · De espalda», al doble de tamaño); leyenda (`HeatLegend`, también la del mapa de calor, con su rampa); hoja de músculos |
| [WeightSheet.tsx](src/components/WeightSheet.tsx) | Hoja de un pesaje |
| [DataSettings.tsx](src/components/DataSettings.tsx) | Secciones de Ajustes: copia de seguridad y modo pruebas |
| [FormRow.tsx](src/components/FormRow.tsx) · [SearchField.tsx](src/components/SearchField.tsx) | Fila de formulario; buscador, y con `onSubmit` caja para añadir por nombre (otro `icon`, la tecla del teclado envía sin cerrarlo, 1.8.4) |
| [ExerciseList.tsx](src/components/ExerciseList.tsx) | La lista de ejercicios del catálogo y de «Ejercicio suelto» (1.8.0): una `FlatList` con el aspecto de una tarjeta, que solo dibuja las filas a la vista, con su buscador fijo encima (`PinnedTop`, 1.8.7; antes era la cabecera de la lista y se iba con ella) y vuelta arriba al cambiar lo que se busca (`scrollKey`); en iOS deja sitio al teclado (`useKeyboardSpace`); `sortByName` |
| [Appearance.tsx](src/components/Appearance.tsx) | Ajustes → Apariencia (1.4.10): la fila «Tema y color» y su hoja (Oscuro · Claro · Sistema, cuatro muestras, mini vista previa con la paleta candidata y «Aplicar»); `SystemModeFollower` (1.6.0, montado en la raíz): con «Sistema», al volver a la app comprueba si el móvil cambió de modo |
| [Constancy.tsx](src/components/Constancy.tsx) | `WeeklyBars` (1.6.0): una barra por semana con la raya del plan, en Músculos y en la hoja de cada músculo |

</details>

---

## 2. Pantallas

### 2.1 Rutas

36 ficheros en `src/app/`: 2 layouts, 5 pestañas y 29 pantallas apiladas en el `Stack` raíz (todas registradas en [_layout.tsx](src/app/_layout.tsx) con su título por defecto; muchas lo cambian al cargar). Los parámetros van en la ruta (`:id`) o en la query (`?clave=valor`).

| Fichero | URL y parámetros | Título | Para qué |
|---|---|---|---|
| [_layout.tsx](src/app/_layout.tsx) | — | — | Raíz: BD cifrada, `Bootstrap`, `Stack`, hosts de diálogos y Snackbar |
| [(tabs)/_layout.tsx](src/app/(tabs)/_layout.tsx) | — | — | Barra de pestañas: Hoy · Rutinas · Historial · Dieta · Perfil (JS en Android, nativa en iOS, 1.5.6). Cada pestaña es una carpeta con su `_layout.tsx` (`TabStack`: un `Stack` con cabecera nativa) |
| [(tabs)/(hoy)/index.tsx](src/app/(tabs)/(hoy)/index.tsx) | `/` | Fecha larga («Martes, 3 de noviembre») | **Hoy**: lo que toca, lo hecho y «hacer otra cosa» |
| [(tabs)/rutinas/index.tsx](src/app/(tabs)/rutinas/index.tsx) | `/rutinas` | Rutinas | Semana, rutinas con pesos y sugerencias, accesos a editores |
| [(tabs)/historial/index.tsx](src/app/(tabs)/historial/index.tsx) | `/historial` | Historial | Entrenos · Ejercicios · Cardio, por meses; en Cardio, la fila «Mis rutas». Con el botón de la cabecera, un mes como calendario y el día elegido debajo (1.6.4) |
| [(tabs)/dieta/index.tsx](src/app/(tabs)/dieta/index.tsx) | `/dieta` | Dieta | «Hoy»: lo de hoy para marcarlo y cambiar su plan. «Planes»: los siete días y los planes de día, con totales frente a objetivos. En Hoy, «Esta semana» y «Días anteriores» llevan a lo comido (1.6.4); en las dos, «Lista de la compra» (1.7.0), desde la 1.8.1 también en la cabecera (carrito; con «Compra» al lado solo en la 1.8.2) |
| [(tabs)/perfil/index.tsx](src/app/(tabs)/perfil/index.tsx) | `/perfil` | Perfil | Músculos (esta semana o últimos días), Récords, peso, objetivos, mis datos |
| [workout/[sessionId].tsx](src/app/workout/[sessionId].tsx) | `/workout/:sessionId` | Nombre de la rutina o «Ejercicio suelto» («Entrenando» mientras carga) | Modo entrenamiento: lista · serie · descanso |
| [workout/resumen/[sessionId].tsx](src/app/workout/resumen/[sessionId].tsx) | `/workout/resumen/:sessionId` · `?nuevo=1` recién terminado | Vacío (título editable en la página) o «Corregir series» | Resumen, sugerencias, corregir o borrar |
| [ejercicio-suelto.tsx](src/app/ejercicio-suelto.tsx) | `/ejercicio-suelto` · `?sesion=:id` para añadir a una sesión suelta o, a una de rutina, solo para hoy (1.6.0) | «Ejercicio suelto», «Añadir otro ejercicio» o «Solo para hoy» | Elegir un ejercicio del catálogo |
| [progreso/index.tsx](src/app/progreso/index.tsx) | `/progreso` | Progreso | Los ejercicios con series y su mejor serie, con el buscador fijo (1.8.8) |
| [progreso/[id].tsx](src/app/progreso/[id].tsx) | `/progreso/:exerciseId` | Nombre del ejercicio | Gráfica, récords, sesiones y cambios de peso |
| [cardio-sesion/[id].tsx](src/app/cardio-sesion/[id].tsx) | `/cardio-sesion/:cardioSessionId` | En directo: nombre o píldora del GPS; terminada: vacío | Caminata, Fases o Sprints en directo, o su detalle |
| [ruta/[id].tsx](src/app/ruta/[id].tsx) | `/ruta/:cardioSessionId` · `?modo=3d` | Sin cabecera | Mapa a pantalla completa con gráfica |
| [mis-rutas/mapa/[id].tsx](src/app/mis-rutas/mapa/[id].tsx) | `/mis-rutas/mapa/:routeId` · `?modo=3d` | Sin cabecera | Una ruta guardada a pantalla completa, sin gráfica (1.8.9) |
| [mis-rutas.tsx](src/app/mis-rutas.tsx) | `/mis-rutas` | Mis rutas | La fila «Mapa de calor» y las caminatas guardadas como ruta, la última hecha arriba; «Importar GPX» |
| [mis-rutas/[id].tsx](src/app/mis-rutas/[id].tsx) | `/mis-rutas/:routeId` | Vacío (el nombre va en la página) | Una ruta: mapa con las fotos, mejor y última, gráfica de los tiempos y cada vez; «Seguir esta ruta» |
| [mapa-calor.tsx](src/app/mapa-calor.tsx) | `/mapa-calor` | Mapa de calor | Los caminos de todas las caminatas, con más color (el acento) cuanto más se andan: «Últimos 30 días» o «Siempre» |
| [recta/[id].tsx](src/app/recta/[id].tsx) | `/recta/:cardioSessionId` | Recta | La recta de unos sprints (1.5.2), en curso o terminados: marcarla en el mapa con una cruz fija, o escribir sus metros |
| [compartir/[tipo]/[id].tsx](src/app/compartir/[tipo]/[id].tsx) | `/compartir/cardio/:id` · `/compartir/entreno/:id` | Compartir | Imagen para compartir (historia o cuadrado) |
| [foto/[id].tsx](src/app/foto/[id].tsx) | `/foto/:photoId` | «Foto» o «2 de 5» | Las fotos de una sesión, una por página, con zoom |
| [rutina/[id].tsx](src/app/rutina/[id].tsx) | `/rutina/:id` | Vacío (el nombre va en la página) | Editor de rutina |
| [slot/[id].tsx](src/app/slot/[id].tsx) | `/slot/:slotId` (`?recien=1` recién añadido) | Nombre del ejercicio | Ejercicio de la rutina: peso y prescripción |
| [ejercicios.tsx](src/app/ejercicios.tsx) | `/ejercicios` · `?pickFor=:routineId` · `?sinMusculos=1,2,3` · `?archivados=1` | «Ejercicios», «Añadir ejercicio», «Sin músculos» o «Archivados» | Catálogo, selector para una rutina, filtro de ejercicios sin músculos o los archivados |
| [ejercicio/[id].tsx](src/app/ejercicio/[id].tsx) | `/ejercicio/:id` · `/ejercicio/nuevo` con `?pickFor=` y `?nombre=` | «Editar ejercicio» o «Nuevo ejercicio» | Editor del catálogo (con músculos) |
| [cardio.tsx](src/app/cardio.tsx) | `/cardio` · `?dia=1..7` | «Cardio semanal» o el nombre del día | Cardio de la semana, o editor de un día (sus rutinas y su cardio) |
| [cardio/actividad/[id].tsx](src/app/cardio/actividad/[id].tsx) | `/cardio/actividad/:id` (`?recien=1` recién añadida del catálogo) · `/cardio/actividad/nueva?dia=N` (`?hoy=1` desde «Hacer otro cardio») | «Editar actividad» o «Nueva actividad» | Editor de una actividad de cardio |
| [cardio/catalogo.tsx](src/app/cardio/catalogo.tsx) | `/cardio/catalogo?dia=N` · `?dia=sin` · `?hoy=1` · `?archivadas=1` | Añadir actividad · Hacer otro cardio · Actividades archivadas | Catálogo de cardio (1.8.0): las actividades habituales, para añadir una a un día o hacerla hoy; y las que el usuario archivó |
| [musculos.tsx](src/app/musculos.tsx) | `/musculos` | Músculos | Series por músculo de la semana frente al plan |
| [records.tsx](src/app/records.tsx) | `/records` | Récords | Totales (con los kilos movidos, 1.6.0), por año, los últimos récords, tiempos y caminatas |
| [records/[year].tsx](src/app/records/[year].tsx) | `/records/:year` | El año | Un año (1.8.8): totales, por mes, sus récords, lo más entrenado y sus caminatas |
| [objetivos.tsx](src/app/objetivos.tsx) | `/objetivos` | Objetivos del día | Calorías y macros, objetivo, actividad y proteína, grasa y agua por kilo |
| [pesos.tsx](src/app/pesos.tsx) | `/pesos` | Pesajes | Todos los pesajes, por meses, de 30 en 30 |
| [alimentos.tsx](src/app/alimentos.tsx) | `/alimentos` · `?pickDay=1..7&pickMeal=desayuno` (o comida, merienda, cena) · `?pickPlan=:id&pickMeal=…` (un plan de día, 1.5.1) · `?pickDate=AAAA-MM-DD&pickMeal=…` (lo comido ese día fuera del plan, 1.5.4; desde la 1.6.4, también un día pasado) | «Alimentos» o «Añadir a la comida»… | Catálogo de alimentos o selector para una comida |
| [alimento/[id].tsx](src/app/alimento/[id].tsx) | `/alimento/:id` · `/alimento/nuevo?nombre=` | «Alimento» o «Nuevo alimento» | Editor de alimento |
| [comido.tsx](src/app/comido.tsx) | `/comido` | Lo comido | Cada día con algo marcado en Dieta, por meses y el último arriba, con sus kcal y sus comidas (1.6.4) |
| [comido/[fecha].tsx](src/app/comido/[fecha].tsx) | `/comido/:fecha` (`AAAA-MM-DD`) | La fecha («Jue 3 dic») | Un día como se comió: el total frente a los objetivos de ahora y cada comida; corregir gramos, quitar o añadir (1.6.4) |
| [compra.tsx](src/app/compra.tsx) | `/compra` | Lista de la compra | Lo que el usuario pone, por escrito o desde «Preparar la compra», en baldosas con su dibujo: tocar una la compra, y lo comprado espera debajo; compartir lo que falta (1.7.0; rehecha en la 1.8.4) |
| [compra/preparar.tsx](src/app/compra/preparar.tsx) | `/compra/preparar` | Preparar la compra | La suma de los planes de los días de la semana elegidos, una fila por alimento, para marcar lo que falta y pasarlo a la lista (1.8.4) |
| [ajustes.tsx](src/app/ajustes.tsx) | `/ajustes` | Ajustes | Entrenamiento, sugerencias de peso, recordatorio, permisos, apariencia (tema y color), copia, modo pruebas (GitHub y modo pruebas, solo con las opciones de administrador) |
| [cifrado.tsx](src/app/cifrado.tsx) | `/cifrado` | «Cifrar las copias» o «Cambiar la contraseña» | Contraseña de las copias |
| [dev/componentes.tsx](src/app/dev/componentes.tsx) | `/dev/componentes` | Componentes | Catálogo de componentes; solo `__DEV__` (en release redirige a `/`) |

Todas las rutas también se pueden abrir por deep link con el esquema `entreno://` (p. ej. `entreno://workout/12`); el código solo usa esa vía desde las notificaciones (§3.6).

### 2.2 Ficha de cada pantalla

Notación: **→** navega (`push` salvo que se diga), **↩** vuelve (`back`), **⇄** `replace`, **⤒** vuelve a Hoy cerrando lo apilado (`dismissTo('/')`). «Capas» son hojas, diálogos y menús ⋮ que no cambian de ruta.

#### Hoy · `/`
- **Llega desde**: pestaña; recordatorio diario (`data.url = '/'`); «Listo» del resumen y del cardio (⤒); descartar entreno (⤒); reiniciar datos (⤒); «Ir a Hoy» del Historial vacío; cualquier pantalla sin historial que cae a `/`.
- **Lleva a**:
  - Cabecera: etiqueta «Pruebas» (solo con modo pruebas) → `/ajustes`.
  - «Monta tu semana» (sin rutinas ni cardio): «Crear una rutina» → diálogo del nombre → `createRoutine` → `/rutina/:id` (1.8.2; antes, `/rutinas`); «Planificar el cardio de la semana» → `/cardio`.
  - Tarjeta «Entreno en curso» (si hay un entreno activo que no es una rutina de hoy pendiente, o tiene más de 12 h): «Continuar entreno» → `/workout/:id` (antes `openNextSet`); «Terminar o descartar…» (más de 12 h) → diálogo «Entreno sin terminar»: «Terminar» → `/workout/resumen/:id`, «Descartar» se queda.
  - Fila del cardio en curso (etiqueta «En curso») → `/cardio-sesion/:id`.
  - Para hoy · cardio: círculo ✓ marca o desmarca (sin navegar); «Iniciar» / «Ver» (GPS, Fases, Sprints) → `/cardio-sesion/:id`; una caminata con rutas guardadas abre antes la hoja «Seguir una ruta» (una ruta o «Empezar sin ruta» → `/cardio-sesion/:id`).
  - Para hoy · `RoutineCard`: «Empezar rutina» / «Continuar entreno» → `/workout/:id`; el chevron despliega ejercicios y sugerencias («Aplicar las N», sin navegar); «Aplazar» → hoja (1.8.10), y lo aplazado hoy queda en una fila con «Deshacer», sin navegar.
  - «Completa tu perfil» → `/perfil`.
  - Hecho: fila de entreno → `/workout/resumen/:id`; una fila por sesión de cardio terminada hoy → `/cardio-sesion/:id` (1.5.0: repetir una actividad son dos filas); lo que solo se marcó, con su ✓ para desmarcarlo («Sin grabar» si es de GPS, Fases o Sprints).
  - Fila «Dieta» (1.5.1; las comidas del día, si el plan de hoy tiene algo y «Comidas en Hoy» está activo) → `/dieta` (`navigate`).
  - «Hacer otro cardio» → hoja (sin nada propio que ofrecer, → `/cardio/catalogo?hoy=1`); «Entrenar otra rutina» → hoja; «Hacer un ejercicio suelto» → `/ejercicio-suelto`. En un día de descanso con rutinas sin día (1.8.1): «Entrenar «X»» → `/workout/:sessionId` (con varias, la hoja de rutinas).
- **Capas**: hoja «Aplazar «X»» (1.8.10; elegir un día la cierra y aplaza); hoja «Entrenar otra rutina» (elegir → `/workout/:id`); hoja «Hacer otro cardio» (lo hecho hoy, lo «sin día» y lo de otros días; tocar la fila: Marcar = marca y el resto → `/cardio-sesion/:id`; tocar su círculo: hecha sin grabar, 1.5.0; la primera fila, «Otra actividad» → `/cardio/catalogo?hoy=1`, 1.8.0, arriba desde la 1.8.2); diálogos «Hay un entreno en curso» («Ver entreno» → `/workout/:id`), «Hay sprints en curso» / «Hay un cardio en curso» («Ver sprints» / «Ver cardio» → `/cardio-sesion/:id`), «No se puede grabar la ruta», «No hay GPS» («Seguir sin GPS» → `/cardio-sesion/:id`; «Cancelar» descarta la sesión).

#### Rutinas · `/rutinas`
- **Llega desde**: pestaña; «Sin rutinas todavía» del Perfil (`navigate`); fallback de `useSaveGuard` sin historial (⇄).
- **Lleva a**: «+» de la cabecera → menú (1.8.1): «Nueva rutina» → diálogo → `/rutina/:id`, o «Nuevo ejercicio» → `/ejercicio/nuevo`; tarjeta Semana: un día (tira o fila) → `/cardio?dia=N` (en la tira, cada día con rutina lleva el icono de lo que entrena, 1.6.4: `workoutKind` de los ejercicios de sus rutinas por sus series), «Editar cardio» → `/cardio`; `RoutineCard`: lápiz → `/rutina/:id`, un ejercicio desplegado → `/slot/:id`, «Aplicar» de una sugerencia (sin navegar); «Series por músculo» → `/musculos`; «Catálogo de ejercicios» → `/ejercicios`; «Progreso por ejercicio» (1.8.8, con cuántos tienen series: `trainedExerciseCount`) → `/progreso`.
- **Capas**: diálogo de texto «Nueva rutina».

#### Historial · `/historial`
- **Llega desde**: pestaña.
- **Lleva a**: segmentado Entrenos · Ejercicios · Cardio (se recuerda mientras la app está abierta; desde la 1.6.1 va dentro de la lista y se desplaza con ella). Entreno → `/workout/resumen/:id` (su icono es el de lo que entrenó, 1.6.4: `sessionKinds` → `workoutIcon`); ejercicio → `/progreso/:id`; cardio con sesión → `/cardio-sesion/:id` (el cardio solo marcado no navega); en Cardio, desde la primera caminata con GPS, la fila «Mis rutas» → `/mis-rutas`; vacío: «Ir a Hoy» → `/` (`navigate`). La fila de unos sprints lleva como cifra el mejor tiempo y, debajo, «6 × 36 m» (sin recta, «6 sprints»), 1.5.2.
- **Calendario** (1.6.4): el botón de la cabecera («Ver como calendario» / «Ver como lista», se recuerda mientras la app está abierta) cambia la lista por un mes (`MonthCalendar` como cabecera de la misma `SectionList`, sin segmentado). ‹ › cambian de mes, entre el de lo primero registrado y el de hoy (`monthRange`); tocar un día lo elige y sus filas van debajo: entrenos → `/workout/resumen/:id`, cardio con sesión → `/cardio-sesion/:id` y, si se marcó algo ese día, «Dieta» → `/comido/:fecha`. Sin nada, «Nada este día». Al llegar a un mes queda elegido el día de `dayToOpen`.

#### Dieta · `/dieta`
- **Llega desde**: pestaña; fila «Dieta» de Hoy (1.5.1).
- **Vistas** (1.5.1, segmentado «Hoy · Planes»; abre en Hoy): en **Hoy**, la fila del plan del día abre la hoja «Plan de hoy», y cada alimento y cada cabecera de comida marcan o desmarcan (`setEaten`); mantener pulsado un alimento abre la hoja de su cantidad de hoy, y cada comida termina en «Añadir alimento» (1.5.4). **Planes** es el editor: `DayPicker` y los chips de los planes de día.
- **Lleva a**: «Lista de la compra» (carrito de la cabecera y ⋮, 1.8.1; hasta la 1.8.5, también una fila al final de Hoy y de Planes) → `/compra`; ⋮ «Objetivos del día» → `/objetivos`, «Catálogo de alimentos» → `/alimentos`; en Planes y, desde la 1.8.1, en Hoy, «Completa tu perfil para ver objetivos» → `/perfil` (en Hoy, con perfil y sin plan, «Objetivos del día» → `/objetivos`) y «Añadir alimento» de una comida → `/alimentos?pickDay=N&pickMeal=…` (o `?pickPlan=:id` con un plan de día a la vista); en Hoy (1.5.4), «Añadir alimento» de una comida y «Añadir en otra comida» (las que hoy no tienen nada; con varias, primero la hoja «¿En qué comida?») → `/alimentos?pickDate=<hoy>&pickMeal=…`; cada día de «Esta semana» → `/comido/:fecha` y la fila «Días anteriores» → `/comido` (1.6.4).
- **Capas**: hoja «Plan de hoy» (el día de la semana, los planes de día y «Como otro día»; elegir cambia el plan de hoy, Snackbar «Deshacer»). En Planes: ⋮ «Copiar el <día> a…» o «Copiar a un día…» (si el plan tiene alimentos) → hoja de días, y con un plan de día «Cambiar nombre» (diálogo de texto) y «Borrar plan» (diálogo); chip «+ Plan de día» → hoja «Nuevo plan de día»; tocar un alimento → hoja de gramos con «Guardar» y «Quitar» (Snackbar «Deshacer»). En Hoy (1.5.4): mantener pulsado un alimento → hoja de gramos «solo hoy» (`setEatenGrams`, que lo marca si no lo estaba); tocar algo comido fuera del plan → hoja de gramos con «Quitar» (Snackbar «Quitado de hoy» con «Deshacer»); la pista de un solo uso «Mantén pulsado un alimento…» (`hint:diet-amount`) hasta abrir esa hoja una vez. El ⋮ es un botón fijo de la cabecera que llama a la última versión del menú por una ref, porque sus acciones cambian con la vista y el plan elegidos.

#### Perfil · `/perfil`
- **Llega desde**: pestaña; «Completa tu perfil» de Hoy, Dieta y Objetivos.
- **Lleva a**: engranaje → `/ajustes`; Músculos: «Sin rutinas todavía» → `/rutinas` (`navigate`), «N ejercicios sin músculos» → `/ejercicio/:id` (si es uno) o `/ejercicios?sinMusculos=…`, «Series por músculo» → `/musculos`; «Récords» → `/records`; «Todos los pesajes» (solo con más de 3) → `/pesos`; «Objetivos del día» → `/objetivos`.
- **Capas**: segmentado «Esta semana · Últimos días» (se guarda en `settings.muscle_map_mode`); tocar la silueta muestra la lectura del músculo, y el botón de su esquina la amplía en una hoja («De frente · De espalda», misma selección y lectura; 1.8.3); `WeightSheet` («Registrar peso» o tocar un pesaje: guardar o borrar con «Deshacer», nunca el único); fecha de nacimiento con el calendario nativo; altura y sexo guardan al momento.

#### Entrenando · `/workout/:sessionId`
- **Llega desde**: Hoy («Empezar rutina», «Continuar entreno», hoja «Entrenar otra rutina», «Ver entreno» de los diálogos); `/ejercicio-suelto` (⇄); notificación «¡Descanso terminado!» (`router.navigate`, no apila otra copia).
- **Lleva a** (cuatro vistas en la misma ruta, según `warmup_started_at`/`warmup_ended_at`, `rest_ends_at` y `current_slot_id`):
  - **Calentamiento** (rutina con `warmup`, 1.4.7): «Empezar · <ejercicio>» → `endWarmup` → vista serie; «Cambiar» → la lista, y elegir allí un ejercicio lo empieza (`endWarmup` con él, 1.8.2; antes volvía al calentamiento); ⋮ «Descartar entreno» ⤒.
  - **Lista**: fila de ejercicio → vista serie (o, si se está descansando, lo marca como siguiente y vuelve al descanso; uno ya terminado, como «Serie extra», 1.5.4); «Añadir ejercicio solo hoy» (rutina, fuera del descanso, 1.6.0) → `/ejercicio-suelto?sesion=:id`, que lo añade al final con la etiqueta «Solo hoy»; «Añadir ejercicio a la rutina» (rutina) → `/ejercicios?pickFor=:routineId`; «Añadir otro ejercicio» (suelto, fuera del descanso) → `/ejercicio-suelto?sesion=:id`; «Terminar…» ⇄ `/workout/resumen/:id?nuevo=1` (⤒ si era una sesión suelta vacía); ⋮ «Descartar entreno» ⤒; mini barra del descanso → vista descanso.
  - **Serie**: ⋮ «Editar ejercicio de la rutina» → `/slot/:id` (además «Dejar para después» y «Añadir aproximación», sin navegar, y «Ver todos los ejercicios», que como el botón «Ejercicios» de la cabecera y «Cambiar» en la fila «Siguiente» del descanso y del calentamiento enseña la lista, 1.8.1). Desde la 1.8.2: ⋮ «Terminar entreno», con alguna serie hecha, y en un ejercicio suelto «Terminar» junto a «Serie 2 de 3» y en la cabecera del descanso → la pregunta de terminar (`unfinishedText`) ⇄ el resumen; el peso se cambia «Solo hoy» de partida (`weight_today`); y bajar las series a las ya hechas pasa a la lista.
  - **Descanso**: sin navegación propia; al acabar (`endRest`, que marca el inicio de la serie siguiente), vista serie o lista. Si la serie recién hecha batió la mejor del ejercicio (1.4.10), su fila lleva la etiqueta «Récord». Tras la última serie de un ejercicio, «+ Una serie más» (1.5.4) pone una serie extra de él como siguiente (`next_extra`), con Snackbar «Deshacer».
  - Si la sesión ya no está `in_progress` → `<Redirect>` a `/workout/resumen/:id`.
- **Atrás**: desde serie, descanso o calentamiento vuelve a la lista (`usePreventRemove`; con el calentamiento, la lista muestra abajo `WarmupBar` y elegir un ejercicio lo pone como siguiente y vuelve al calentamiento); desde la lista sale. En una sesión suelta sin series, Atrás la descarta y sale **en el mismo render** (`repeat`, que suelta el botón de atrás y repite la acción; en dos renders, la cabecera se actualizaba con su pantalla ya quitándose y react-native-screens cerraba la app, 1.5.0). **Salir del todo** (descartar, o terminar hacia el resumen) pasa por `leave`, que suelta antes la guarda (`disablePrevention`, lo que devuelve `usePreventRemove`): sin eso, «Descartar entreno» desde el calentamiento se tomaba por un Atrás y la pantalla se quedaba en la lista de un entreno ya borrado (fase 40).
- **Capas**: hojas de corrección de serie, aproximación y «Cambiar peso»/«Cambiar lastre» (con «Desde hoy · Solo hoy», 1.6.0: el peso solo de esta sesión va a `weight_today` con `setWeightToday`); diálogos «¿Terminar ya?», «¿Descartar el entreno?»; Snackbar con «Deshacer» (serie borrada, ejercicio saltado) y, sin acción, «Nuevo récord · 42,5 kg · antes 40 kg» al hacer una serie que bate la mejor del ejercicio (1.4.10).

#### Resumen · `/workout/resumen/:sessionId`
- **Llega desde**: fin del entreno (⇄, con `?nuevo=1`); Hoy (fila de Hecho, «Terminar» del entreno viejo); Historial · Entrenos; Progreso (fila de sesión); `<Redirect>` del entreno terminado.
- **Lleva a**: compartir → `/compartir/entreno/:id`; nombre de un ejercicio → `/progreso/:exerciseId`; una foto → `/foto/:id`; con `?nuevo=1`: «Compartir» y «Listo» ⤒; ⋮ «Borrar entreno» ↩ (o ⤒, y borra sus fotos).
- **Capas**: ⋮ «Corregir series» (también un botón de texto sobre los ejercicios si no está recién terminado, 1.8.1; modo corrección en la misma pantalla, hoja con reps y peso, «Borrar» con «Deshacer»); título editable (diálogo de texto); cajas de sugerencia («Subir a…» / «Mantener…») y «Aplicar las N»; la etiqueta «Récord» en la tarjeta de un ejercicio cuya mejor serie se batió en ese entreno (1.4.10, `sessionRecordExercises`); «Tiempos» (1.4.7, solo con datos): calentamiento y descanso entre series frente al plan (`sessionTimes`), y en cada tarjeta «12 min · descansos 2:41 · 3:15»; «Músculos» (1.4.5): la silueta del entreno (`SessionMusclesSection`, `workSetsOfSession`) y, al tocar una zona, sus series (con «Ampliar» en su esquina, como en el Perfil, 1.8.3); al final, «Añadir foto» o la tira de fotos (menú «Hacer una foto» · «Elegir de la galería»; abren la cámara o el selector del sistema).

#### Ejercicio suelto · `/ejercicio-suelto`
- **Llega desde**: Hoy «Hacer un ejercicio suelto»; lista de un entreno suelto «Añadir otro ejercicio» y de uno de rutina «Añadir ejercicio solo hoy» (1.6.0), los dos con `?sesion=` (sin los ejercicios que ya están en la sesión, `sessionSlots`).
- **Lleva a**: elegir (todo el catálogo, por orden alfabético; `looseSlotFor` da la ficha) → ⇄ `/workout/:nuevaSesion`; con `?sesion=` → `addLooseExercise` y ↩; si ya hay otro entreno, diálogo «Ver entreno» ⇄ `/workout/:activo`.

#### Progreso (lista) · `/progreso`
- **Llega desde**: Rutinas («Progreso por ejercicio»); Récords («Todos los ejercicios»). 1.8.8.
- **Lleva a**: fila de un ejercicio → `/progreso/:exerciseId`.
- **Capas**: ninguna. El buscador (`SearchField`, `searchExercises`) va fijo sobre la lista (`top` de `Screen`, `solidHeader`). Sin buscar, «Tus rutinas» y «Otros ejercicios» con cuántos son; buscando, una sola lista o «Ningún ejercicio con series coincide». Sin series todavía, «Sin ejercicios todavía» (`loadExerciseRecords`).

#### Progreso · `/progreso/:exerciseId`
- **Llega desde**: Progreso (lista); Historial · Ejercicios; Resumen (nombre del ejercicio); «Ver progreso» del ejercicio de la rutina y del ejercicio del catálogo (su fila de arriba y su ⋮); Récords («Últimos récords») y Récords de un año («Récords de…» y «Lo más entrenado»).
- **Lleva a**: fila de sesión → `/workout/resumen/:sessionId`; ⋮ «Editar ejercicio» (1.8.8) → `/ejercicio/:id`. Segmentado Peso · Reps · 1RM (se recuerda; 1RM con dos sesiones que lo estimen) y el récord «1RM estimado» encima de los otros; con dos sesiones cronometradas, «Descanso entre series» (`exerciseRest`).

#### Cardio (sesión) · `/cardio-sesion/:id`
- **Llega desde**: Hoy («Iniciar», «Ver», fila «En curso», fila de cardio hecho, hoja «Hacer otro cardio», diálogos «Ver cardio/sprints» y «Seguir sin GPS»); Historial · Cardio; Récords (caminatas); Mis rutas → Ruta (cada vez, «Seguir esta ruta»); Recta (↩ al guardar la recta de unos sprints, 1.5.2); alarma de fase (`cardio-<id>-*`, `navigate`) y aviso de la ruta seguida (`route-<id>`); Ajustes · Modo pruebas «Añadir caminata/sprints de prueba» (solo desarrollo).
- **Lleva a**:
  - Caminata en directo: tocar el mapa o «ampliar» → `/ruta/:id`; la cámara de la cabecera abre la cámara del sistema y la foto se queda en ese punto de la ruta. Siguiendo una ruta, el mapa pinta en gris solo lo que queda de ella (`useFollowedRoute` → `routeAhead`, 1.4.10) y encuadra la ruta entera.
  - Caminata terminada: mapa o «ampliar» → `/ruta/:id`; «3D» → `/ruta/:id?modo=3d`; compartir → `/compartir/cardio/:id`; la fila de su ruta (entre las cifras y el mapa) → `/mis-rutas/:routeId`; el Snackbar «Ruta guardada» → «Ver» → `/mis-rutas/:routeId`.
  - Terminada (caminata, Fases, sprints): una foto de la tira → `/foto/:id`.
  - Sprints en directo (1.5.2): en «Listo» (sin salida pendiente) y en «Hechos» (el plan completo), la tarjeta de la recta (`StraightCard`: su mini-mapa si está marcada y la fila «Recta · 36 m», o «Marcar la recta» en ámbar) → `/recta/:id`. Ni en la cuenta, ni corriendo, ni en el descanso hay navegación.
  - Sprints terminados: compartir → `/compartir/cardio/:id`; la tarjeta de la recta (el mapa de 160 dp con la recta y las trazas de cada sprint, o su fila) → `/recta/:id`.
  - Recién terminada: «Compartir» (caminata, sprints) y «Listo» ⤒.
  - ⋮ «Descartar …» (en curso) o «Borrar …» (terminada) ↩ (o ⤒; con un sprint en marcha o en la cuenta, `SprintLive` suelta el botón de atrás en ese mismo render, `allowLeaving`); en sprints también «Terminar ahora» (el «Recta…» de la 1.5.0 ya no está: la recta se marca desde su tarjeta, 1.5.2); en una caminata terminada, «Guardar como ruta» (sin ruta) o «Quitar de la ruta» (enlazada) y «Exportar GPX» (menú de compartir de Android); en una caminata en curso, «Seguir una ruta…» (hoja) o «Dejar de seguir la ruta» y «No avisar / Avisar si me salgo».
- **Capas**: «¿Terminar y guardar?» y, al guardar una caminata que mejora el tiempo de su ruta o es la más larga de su actividad, el Snackbar «Nuevo récord en esta ruta · 52:10 · antes 54:20» o «Nuevo récord de distancia · …» (1.4.10); «Guardar como ruta» pide el nombre (diálogo de texto); la tarjeta «¿Es una variante de «…»?» con Sí / No (Snackbar «Deshacer» tras No) y Snackbars «Ruta guardada» (con «Ver») y «Quitada de «…»» (con «Deshacer»); en sprints, «¿Terminar con N de M sprints?», ⋮ «Quitar el sprint N» (tocando la última fila) y Snackbars con «Deshacer»; en «Listo», la fila «6 sprints · Descanso 1:30 · cuenta 5 s» abre la hoja «Plan» (Sprints, Descanso y Cuenta previa; guardan al momento en la sesión y en la actividad, `setSprintNumbers`, 1.5.2); el Snackbar «Recta de 36 m guardada» con «Deshacer» que deja la pantalla Recta al volver (la sesión se recarga con `useOnDataChanged`); título editable al terminar; «Añadir foto» (menú «Hacer una foto» · «Elegir de la galería») al terminar.

#### Mapa · `/ruta/:id`
- **Llega desde**: sesión de cardio (caminata, en directo o terminada).
- **Lleva a**: «Volver» (botón flotante; no hay cabecera) ↩. Dentro: 2D/3D, Mapa/Satélite, ver la ruta entera, norte, hoja con la gráfica, «Recentrar», «Reintentar» sin conexión. En directo y siguiendo una ruta, en gris lo que queda de ella; de una caminata terminada, solo su línea (1.4.10). Desde la 1.8.9 el mapa, sus botones y sus estados son `MapExplorer` ([MapExplorer.tsx](src/components/MapExplorer.tsx)); la pantalla pone la gráfica, el directo y «Recentrar» encima.

#### Mapa de una ruta · `/mis-rutas/mapa/:id`
- **Llega desde**: Ruta (`/mis-rutas/:id`): su mapa, «Ampliar el mapa» o «3D» (`?modo=3d`), 1.8.9.
- **Lleva a**: «Volver» (botón flotante; sin cabecera desde el primer fotograma, `headerShown: false` en `_layout.tsx`) ↩. Dentro, lo de `MapExplorer`: 2D/3D (abre en el último usado, salvo con `?modo=3d`), Mapa/Satélite, ver la ruta entera, norte, las marcas de cada km y «Reintentar» sin conexión. Sin hoja: una ruta no guarda tiempos ni altitud por punto.
- **Capas**: ninguna. Si la ruta ya no existe, «No se encontró esta ruta».

#### Mis rutas · `/mis-rutas`
- **Llega desde**: Historial · Cardio (fila «Mis rutas», desde la primera caminata con GPS o la primera ruta).
- **Lleva a**: «Mapa de calor» (primera fila, siempre) → `/mapa-calor`; una ruta → `/mis-rutas/:routeId`; «Importar GPX» → selector de ficheros → «Leyendo el GPX…» → nombre → «Guardando la ruta…» → `/mis-rutas/:routeId`.
- **Capas**: las dos tarjetas de `showBusy` al importar (1.8.9), el diálogo de texto «Nombre de la ruta» y, si el fichero no vale, «No se pudo importar». Sin rutas, la fila del mapa de calor y debajo «Sin rutas todavía» y cómo se guarda una (`routeList`: la última hecha arriba; las que no tienen caminatas al final).

#### Mapa de calor · `/mapa-calor`
- **Llega desde**: Mis rutas (primera fila).
- **Lleva a**: nada (Atrás ↩). Dentro: el mapa interactivo con los caminos, «ver todo» y norte; abajo, el segmentado «Últimos 30 días · Siempre» (se recuerda, `app_meta('heat-map-mode')`) y una línea con la leyenda o la lectura del camino tocado (tocar fuera la quita); «Reintentar» sin conexión.
- **Capas**: ninguna. La pista de la primera vez («Cuanto más repites un camino, más color coge.») va sobre el mapa hasta el primer toque. Sin caminatas con GPS, «Sin caminatas todavía».

#### Ruta · `/mis-rutas/:id`
- **Llega desde**: Mis rutas (también tras importar un GPX); la fila de la ruta y el «Ver» de «Ruta guardada» en el detalle de una caminata.
- **Lleva a**: el mapa o «Ampliar el mapa» → `/mis-rutas/mapa/:id`; «3D» → `/mis-rutas/mapa/:id?modo=3d` (1.8.9); cada vez → `/cardio-sesion/:id`; «Seguir esta ruta» → `/cardio-sesion/:id` (la caminata en curso o una nueva; con varias, `showActions`); ⋮ «Exportar GPX» (menú de compartir) y «Borrar ruta» ↩.
- **Capas**: título editable («Nombre de la ruta»); ⋮ «Borrar ruta» → «¿Borrar la ruta «…»?» (sus caminatas siguen). Hasta la 1.8.8 el mapa no se tocaba; desde la 1.8.9 lleva «3D» y «Ampliar el mapa» en su esquina, como el de una caminata. Bajo el mapa, una línea dice si está en el móvil («Mapa guardado: lo verás sin cobertura») o si falta algo («El mapa se guarda al verlo con conexión») (1.7.0, §5.17).

#### Recta · `/recta/:id`
- **Llega desde**: la tarjeta de la recta (`StraightCard`) de unos sprints (1.5.2): en directo, en «Listo» y en «Hechos»; y en el detalle de una sesión de sprints terminada.
- **Lleva a**: ninguna ruta. «Fijar salida» y, con la cruz en la llegada, «Guardar · 36 m» (entre 10 y 400 m; fuera, deshabilitado) → `setSprintStraight` y ↩ con el Snackbar «Recta de 36 m guardada» y «Deshacer» (que avisa con `emitDataChanged`). En la cabecera, «Escribir los metros» (diálogo de texto «Recta»): guarda el número sin extremos, o vacío quita la recta («Recta quitada»), y ↩ igual.
- **Dentro**: `InteractiveMap` en modo `pick`, en satélite, zoom 19, norte arriba y sin giro, con una cruz fija en el centro: se mueve el mapa, no la cruz. «Lleva la cruz a la salida»; tras fijarla, los metros en vivo, «Lleva la cruz a la llegada» y «Cambiar salida» sobre el mapa. Botones flotantes: satélite ↔ mapa y, con la sesión en curso, «Centrar en mi posición» (solo mueve el mapa: los extremos se fijan a ojo). Abre en la llegada ya marcada; si no, en el último punto de la sesión en curso o donde se corrió la terminada (`sprintsPlace` de sus `lap_fixes`); si no, donde está el móvil (`currentPlace`).
- **Capas**: diálogo de texto «Recta». Sin conexión, «Sin conexión» con «Reintentar» y «Escribir los metros»; sin ninguna posición, «Sin posición» y «Escribir los metros»; si la sesión no es de sprints, «Sesión no encontrada».

#### Compartir · `/compartir/:tipo/:id`
- **Llega desde**: Resumen (`tipo = entreno`); sesión de cardio terminada, caminata o sprints (`tipo = cardio`).
- **Lleva a**: ninguna ruta. «Guardar» (galería) y «Compartir» (menú de Android); sin permiso de galería, el Snackbar abre los ajustes de la app (`Linking.openSettings`). Estilos Mapa · Foto (si la sesión tiene fotos; empieza en él) · Oscuro · Sin fondo, formato Historia · Vertical · Cuadrado (9:16, 4:5 y 1:1; no en Sin fondo) y, con varias fotos, una fila para elegir cuál; en Foto, «Encuadrar la foto» (o tocar la vista previa) abre la capa de encuadre; el título se guarda en la sesión. De unos sprints (1.5.2): «6 × 36 m», Mejor y Vel. media (la del mejor sprint sobre la recta) y cada sprint con su tiempo y su velocidad; sin recta, cuántos, Mejor y Duración, y solo los tiempos. Nada de lo que midió el GPS.
- **Capas**: «Encuadrar la foto» (1.6.5, `FramingScreen`): un `Modal` a pantalla completa con otra copia de la imagen, tan grande como cabe, y toda la pantalla para los gestos (`PhotoFraming`, 1.6.0, con su propio `GestureHandlerRootView`: la app no tiene uno en la raíz, solo el visor de fotos pone el suyo): arrastrar mueve la foto, pellizcar la acerca y el doble toque o «Centrar» la centran; «Listo» o Atrás la cierran. El encuadre es un valor compartido de Reanimated que leen las dos copias, así que la vista previa, que es la que se captura, ya está como se dejó. Hasta la 1.6.4 los gestos iban sobre la vista previa, dentro del scroll de la pantalla.

#### Foto · `/foto/:id`
- **Llega desde**: la tira de fotos del detalle de una sesión de cardio y del Resumen.
- **Lleva a**: deslizar pasa a las otras fotos de la misma sesión (a su tamaño; pellizcar o el doble toque amplían y, ampliada, se arrastra: `PhotoPager`); ⋮ «Quitar foto» → «¿Quitar esta foto?» → quita la fila y su fichero; si era la última, ↩.

#### Editar rutina · `/rutina/:id`
- **Llega desde**: Rutinas («+» tras el diálogo, «Editar» de la tarjeta); Hoy, «Crear una rutina» de «Monta tu semana» (1.8.2).
- **Lleva a**: fila de ejercicio → `/slot/:id`; «Añadir ejercicio» (al final) y «Añadir» (en la cabecera de «Ejercicios», 1.8.2) → `/ejercicios?pickFor=:id`; ⋮ «Borrar rutina» ↩. En «Ordenar», subir, bajar y «al principio» (`moveSlot`, `moveSlotToTop`), sin navegar.
- **Capas**: tocar el título → diálogo «Nombre de la rutina»; días (`DayPicker`), «Calentamiento al empezar» (`setRoutineWarmup`) y «Ordenar» guardan al momento. Al final, «Avisos del plan» (1.6.0, `loadPlanWarnings` filtrado por esta rutina): filas ámbar sin navegación.

#### Ejercicio de la rutina · `/slot/:id`
- **Llega desde**: Rutinas (ejercicio de una tarjeta desplegada); Editar rutina; ⋮ de la serie en el entreno; `/ejercicios?pickFor` (⇄, tras añadir); `/ejercicio/nuevo?pickFor` (⇄, tras crear); las dos con `?recien=1` (1.8.2), que pone arriba «Ya está en «Torso». Ajusta el peso y las series si quieres».
- **Lleva a**: la fila «Ver progreso» de arriba (con historial; 1.8.2, antes «Últimas sesiones» al final) y ⋮ «Ver progreso» (1.8.1) → `/progreso/:exerciseId`; «Guardar» (sin cambios, «Listo») ↩; ⋮ «Quitar de la rutina» ↩.
- **Capas**: sugerencia abierta (aplicar o mantener); «¿Guardar los cambios?» al salir con cambios.

#### Ejercicios · `/ejercicios`
- **Llega desde**: Rutinas «Catálogo de ejercicios»; Editar rutina y lista del entreno (`?pickFor`); Perfil y Músculos «N ejercicios sin músculos» (`?sinMusculos`); el propio catálogo, «Ejercicios archivados · N» al final (`?archivados=1`); «Ver» del aviso de un ejercicio recién creado (`?buscar=<nombre>`, 1.8.2: abre con el buscador ya escrito).
- **Lleva a**: fila → `/ejercicio/:id` (catálogo) o, con `?pickFor`, `addSlot` y ⇄ `/slot/:nuevo?recien=1`; «+» (no en `?sinMusculos`) → `/ejercicio/nuevo` (con `pickFor` si lo hay); sin resultados, «Crear «texto»» → `/ejercicio/nuevo?nombre=…`; «Ejercicios archivados» → `/ejercicios?archivados=1` (sin «+»; cada uno abre su ficha). Buscador por nombre o músculo, fijo sobre la lista (1.8.7).

#### Ejercicio (catálogo) · `/ejercicio/:id`
- **Llega desde**: Ejercicios (fila, «+», «Crear…»); hoja de un músculo en Músculos; «N ejercicios sin músculos» si es uno.
- **Lleva a**: la fila «Ver progreso» de arriba (con historial, con «Última vez: …»; 1.8.8, antes «Últimas sesiones» al final) y ⋮ «Ver progreso» → `/progreso/:id`; «Guardar» ↩ (uno nuevo sin `pickFor`, 1.8.2: el aviso «ya está en el catálogo» con «Ver» → `/ejercicios?buscar=<nombre>`); nuevo con `pickFor`: «Añadir a la rutina» ↩ y ⇄ `/slot/:nuevo?recien=1`; ⋮ «Archivar ejercicio» ↩ o, si está archivado (lo dice arriba), «Recuperar ejercicio» ↩.
- **Capas**: hoja de músculos principales/secundarios (`MusclePickerSheet`); «¿Guardar los cambios?».

#### Cardio semanal / día · `/cardio`
- **Llega desde**: Rutinas («Editar cardio» → semana; un día → `?dia=N`); Hoy «Planificar el cardio de la semana».
- **Lleva a**: actividad → `/cardio/actividad/:id`; «Añadir actividad» → `/cardio/catalogo?dia=N` (1.8.0; antes, directo al formulario), o `?dia=sin` desde la sección «Sin día» (tras el domingo, 1.5.0). Con `?dia=N`, las rutinas del día son casillas que guardan al momento.

#### Catálogo de cardio · `/cardio/catalogo` (1.8.0)
- **Llega desde**: Cardio semanal o de un día, «Añadir actividad» (`?dia=N` o `?dia=sin`); Hoy, la fila «Otra actividad» de la hoja «Hacer otro cardio», o «Hacer otro cardio» sin nada propio (`?hoy=1`); él mismo, «Actividades archivadas» (`?archivadas=1`).
- **Lleva a**: una actividad de la lista → `addCardio` con su seguimiento y su plan por defecto, y ⇄ `/cardio/actividad/:nueva` (su editor); «+» de la cabecera → ⇄ `/cardio/actividad/nueva?dia=N`; sin resultados, «Crear «texto»» → ⇄ `/cardio/actividad/nueva?dia=N&nombre=…`. La lista es `CARDIO_CATALOG` (dominio), no una tabla.
- **Con `?hoy=1`**: una actividad → menú «Empezar ahora» · «Ya lo he hecho» (1.8.1; la que solo se marca, directa a lo segundo: una hoja con la duración y «Apuntar como hecha») → la del usuario con ese nombre y esa forma de registro (`activityOfPreset`) o, si no hay, `addCardio` «sin día»; `doCardioInToday(id, hecho)` y ← Hoy, que al recargarse la marca con su duración (`tickCardio`) o la hace (`usePickedCardio`, que la recoge con `takePicked`, una función fuera del hook: dentro, el compilador de React daba por constante la variable del módulo y el «hecho» llegaba vacío; → `pickCardio`: la marca, o → `/cardio-sesion/:id`, con la hoja «Seguir una ruta» si toca). «+» y «Crear» → ⇄ el formulario de una «sin día» con `?hoy=1` (1.8.2): al añadirla se hace, `doCardioInToday`, marcada si solo se marca («Añadir y marcar hecha») o empezada («Añadir y empezar»). Con `?dia=N`, tocar una la añade al día y ⇄ su editor con `?recien=1` («Ya está en el miércoles…», «Listo»).
- **Archivar**: mantener pulsada una actividad y soltar (1.8.2, `ListRow`) → `setCardioPresetHidden` (su nombre a `settings.cardio_hidden`) y Snackbar «Deshacer»; al final, «Actividades archivadas · N» → `/cardio/catalogo?archivadas=1`, donde tocar una la devuelve (también con «Deshacer»; `emitDataChanged` recarga el catálogo de debajo).

#### Actividad · `/cardio/actividad/:id`
- **Llega desde**: Cardio semanal o de un día (una que ya existe); el catálogo de cardio (la recién añadida, o `nueva` para una propia).
- **Lleva a**: «Añadir»/«Guardar» ↩; ⋮ «Quitar actividad» ↩ con Snackbar «Deshacer». En una de Sprints: cuántos, «Cuenta previa», el descanso y «Recta» (un campo de texto en metros, 1.5.0; vacío, «Sin marcar», con la ayuda «Se marca en el mapa, desde los sprints.»). Desde la 1.5.2 la recta marcada en el mapa conserva sus extremos (`straightEnds`) solo si el número no cambia: otro número es otra recta, sin extremos. No navega a Recta.

#### Músculos · `/musculos`
- **Llega desde**: Rutinas y Perfil («Series por músculo»).
- **Lleva a**: «N ejercicios sin músculos» → `/ejercicio/:id` o `/ejercicios?sinMusculos=…`; un músculo → hoja con sus últimas semanas (Constancia, 1.6.0) y los ejercicios que suman → `/ejercicio/:id`.
- **Capas**: la sección «Constancia» (1.6.0, `WeeklyBars`): 8 semanas y esta frente al plan de ahora, solo para leer.

#### Récords · `/records`
- **Llega desde**: Perfil (fila «Récords»).
- **Lleva a**: un año de «Por año» → `/records/:year` (1.8.8); fila de un ejercicio de «Últimos récords» → `/progreso/:exerciseId`; «Todos los ejercicios» → `/progreso`; «Más larga» y «Mejor km» de una caminata → `/cardio-sesion/:id`.
- **Capas**: ninguna. Totales (y los kilos movidos, 1.6.0), por año, «Últimos récords» (tres, `latestRecords`; sin ninguno que pase el umbral, «Ejercicios» con la fila sola), «Tiempos» y un bloque por actividad con GPS; los vacíos no se pintan (`loadRecords`). Hasta la 1.8.7 llevaba la lista entera de ejercicios y `?otros=1`.

#### Récords de un año · `/records/:year`
- **Llega desde**: Récords (una fila de «Por año»). 1.8.8.
- **Lleva a**: fila de un ejercicio de «Récords de 2026» o de «Lo más entrenado» → `/progreso/:exerciseId`; «Más larga» y «Mejor km» de una caminata → `/cardio-sesion/:id`.
- **Capas**: ninguna. El título es el año, puesto desde el primer fotograma. Totales, «Por mes» (solo los meses con entrenos), los ejercicios cuya mejor serie de siempre es de ese año (cinco, y «Todos los récords de…» despliega el resto en la misma pantalla), los cinco más entrenados y las caminatas del año (`loadYearRecords`); un año sin entrenos o que no es un año, «Sin entrenos ese año».

#### Objetivos del día · `/objetivos`
- **Llega desde**: Perfil («Objetivos del día»); ⋮ de Dieta.
- **Lleva a**: «Completa tu perfil» → `/perfil` (`navigate`).
- **Capas**: hojas «Objetivo» (Perder · Mantener · Ganar y kcal de 50 en 50) y «Actividad» (5 niveles), y «Proteína», «Grasa» y «Agua» por kilo (`NumberRow`, gramos al día, hidratos que quedan, «Volver a…»); guardan al momento. Fila ámbar «No quedan hidratos» si proteína y grasa pasan de las kcal.

#### Pesajes · `/pesos`
- **Llega desde**: Perfil «Todos los pesajes» (solo con más de 3).
- **Lleva a**: ninguna ruta; tocar un pesaje → `WeightSheet` (corregir o borrar con «Deshacer»).

#### Alimentos · `/alimentos`
- **Llega desde**: ⋮ de Dieta (catálogo); «Añadir alimento» de una comida en Planes (selector, `?pickDay&pickMeal` o `?pickPlan&pickMeal`) o en Hoy (`?pickDate&pickMeal`, 1.5.4); «Añadir alimento» de un día de Lo comido (`?pickDate` con su fecha, 1.6.4).
- **Lleva a**: catálogo: fila → `/alimento/:id`; «+» o «Crear alimento» → `/alimento/nuevo` (con `?nombre=`). Selector: fila → hoja de gramos → «Añadir» (`addDietItem` al plan, o `addEatenFood` a ese día con «Solo hoy: el plan no cambia.», o «Solo ese día» si la fecha no es hoy) y ↩ a Dieta o al día de Lo comido.

#### Alimento · `/alimento/:id`
- **Llega desde**: Alimentos.
- **Lleva a**: «Guardar» ↩; ⋮ «Borrar alimento» ↩. Un alimento creado desde el selector no se añade solo a la comida: se vuelve al selector.

#### Lo comido · `/comido`
- **Llega desde**: Dieta → Hoy, fila «Días anteriores» (1.6.4).
- **Lleva a**: un día → `/comido/:fecha`. Solo los días con algo marcado (`eatenDays`), por meses; vacío, «Sin días todavía».

#### Día comido · `/comido/:fecha`
- **Llega desde**: Lo comido; un día de «Esta semana» en Dieta → Hoy; la fila «Dieta» de un día del calendario de Historial.
- **Lleva a**: «Añadir alimento» → hoja «¿En qué comida?» → `/alimentos?pickDate=<fecha>&pickMeal=…` (al añadir, ↩ aquí).
- **Capas**: tocar un alimento → hoja de sus gramos de ese día (`setLoggedGrams`) con «Quitar» (`removeLogged`; Snackbar «Quitado de ese día» con «Deshacer» → `restoreLogged`); hoja «¿En qué comida?». El título es la fecha desde el primer fotograma (`formatDayTitle`); sin nada marcado, «Nada marcado este día» y «Añadir alimento».

#### Lista de la compra · `/compra`
- **Llega desde**: Dieta: el carrito de la cabecera y el ⋮ (1.8.1); hasta la 1.8.5, también la fila «Lista de la compra» al final de Hoy y de Planes.
- **Lleva a**: «Preparar la compra» → `/compra/preparar`. Compartir (cabecera) abre la hoja del sistema con el texto (`Share.share`, de React Native; `expo-sharing` solo comparte ficheros).
- **Capas**: la caja «Añadir a la lista» (`SearchField` con `onSubmit`), fija sobre la lista desde la 1.8.7 (`top` de `Screen`): al escribir, la lista deja su sitio a `shoppingSuggestions`; una fila o la tecla del teclado añaden (`addFoodToList`, `addWrittenToList` o `setShoppingState` si ya se compró antes) y lo dicen bajo la caja. Tocar una baldosa → `setShoppingState` (comprada, o de vuelta desde «Comprado»), con 400 ms sin contar otro toque. Mantenerla pulsada → hoja «Quitar de la lista» / «Quitar de Comprado» (`removeFromList`), Snackbar con «Deshacer» (`restoreToList`); la pista de ese gesto se muestra hasta usarlo (`shopping-hold`). «Ver todo (N)» en «Comprado». Sin nada, «Nada que comprar»; con todo comprado, «Todo comprado»; «No queda nada por comprar» al compartir sin nada. El botón de la cabecera está desde el primer fotograma.

#### Preparar la compra · `/compra/preparar`
- **Llega desde**: la fila «Preparar la compra» de la lista.
- **Lleva a**: de vuelta a la lista (`router.back()`) al pasar, con el Snackbar «12 alimentos en la lista».
- **Capas**: `DayPicker` múltiple («Comprar para», `setShoppingDays`, lo único que se guarda al momento); cada fila es una casilla (`ShoppingRow`), en memoria hasta «Pasar N a la lista» / «No me falta nada» (`applyShoppingReview`), que va en una `BottomBar`. Sin días, «Ningún día elegido»; con días sin alimentos, «Nada que comprar»; en los dos casos, sin botón.

#### Ajustes · `/ajustes`
- **Llega desde**: engranaje del Perfil; etiqueta «Pruebas» de Hoy.
- **Lleva a**: «Cifrar las copias» / «Copias cifradas» → `/cifrado`; modo pruebas: «Reiniciar datos ahora» y «Cargar datos de prueba (Excel)» ⤒; «Añadir caminata de prueba» / «Añadir sprints de prueba» → `/cardio-sesion/:id`; «Catálogo de componentes» → `/dev/componentes` (estas tres y «Cargar datos de prueba», solo en desarrollo). Las filas de permisos piden el permiso o abren el ajuste de Android correspondiente (`expo-intent-launcher`).
- **Opciones de administrador** (1.4.5): la copia en GitHub y el modo pruebas solo se ven con ellas (el modo pruebas, también mientras esté activo); siete toques en «Entreno vX» del pie las muestran u ocultan; desde el tercero el pie dice cuántos faltan (un Snackbar taparía la versión) y al séptimo sale el Snackbar ([secretTaps.ts](src/domain/secretTaps.ts), `app_meta('admin')`).
- **Dieta** (1.5.1): el interruptor «Comidas en Hoy» (`settings.diet_in_today`) pone o quita la fila «Dieta» de la pestaña Hoy.
- **Mapas guardados** (1.7.0): en «Copia de seguridad», con «Fotos sin sesión», la fila «Mapas guardados · Para verlos sin cobertura · 4,2 MB» sale si hay teselas guardadas; tocarla pregunta «¿Borrar los mapas guardados?» y las borra (§5.17).
- **Apariencia** (1.4.10): la fila «Tema y color · Oscuro · Verde» abre una hoja con «Oscuro · Claro · Sistema» (1.6.0), cuatro colores, una mini vista previa y «Aplicar», que reinicia el JavaScript y vuelve a Ajustes (§5.15); con un entreno o un cardio en curso no deja aplicar.
- **Capas**: hoja «Apariencia»; hoja «Descanso entre series»; «Sugerencias de peso» ([WeightRules.tsx](src/components/WeightRules.tsx)): hojas «Incremento», «Cuándo subir el peso» y «Cuándo bajar el peso» (con ejemplos de `raiseExamples`/`lowerExamples`); hoja «Avisos y permisos» (detalles), formulario de GitHub desplegable, diálogos «¿Restaurar la copia?» (con la fecha y lo que trae), «Copia cifrada» (contraseña), «En GitHub hay otra copia» («Subir encima», al pulsar «Subir ahora» si la de GitHub no es la del móvil), «Ya hay una copia en GitHub» («Restaurar…», al guardar la configuración de GitHub en un móvil cuyos datos no vienen de ella) y «¿Reiniciar los datos?».

#### Cifrar las copias · `/cifrado`
- **Llega desde**: Ajustes.
- **Lleva a**: «Guardar» ↩; ⋮ «Dejar de cifrar» (con confirmación) ↩.

#### Componentes · `/dev/componentes`
- **Llega desde**: Ajustes · Modo pruebas, solo en builds de desarrollo. En release, `<Redirect href="/">`.

---

## 3. Mapa de navegación

Flechas continuas: navegación desde un control. Punteadas: entradas externas (notificaciones). `⇄` = `replace`.

### 3.1 General

```mermaid
flowchart LR
  subgraph TABS["Pestañas"]
    HOY["Hoy<br/>/"]
    RUT["Rutinas"]
    HIS["Historial"]
    DIE["Dieta"]
    PER["Perfil"]
  end
  subgraph ENT["Entreno"]
    WO["Entrenando<br/>/workout/:id"]
    RES["Resumen"]
    SUE["Ejercicio suelto"]
    PROL["Progreso (lista)<br/>/progreso"]
    PRO["Progreso"]
  end
  subgraph CAR["Cardio"]
    CS["Sesión de cardio<br/>/cardio-sesion/:id"]
    MAP["Mapa<br/>/ruta/:id"]
    MR["Mis rutas<br/>/mis-rutas"]
    RT["Ruta<br/>/mis-rutas/:id"]
    RTM["Mapa de una ruta<br/>/mis-rutas/mapa/:id"]
    HM["Mapa de calor<br/>/mapa-calor"]
    RC["Recta<br/>/recta/:id"]
  end
  SHARE["Compartir"]
  FOTO["Foto<br/>/foto/:id"]
  subgraph EDI["Editores"]
    RE["Editar rutina"]
    SL["Ejercicio de la rutina<br/>/slot/:id"]
    EJS["Ejercicios"]
    EJ["Ejercicio"]
    CW["Cardio semanal / día"]
    ACT["Actividad"]
    MUS["Músculos"]
  end
  REC["Récords<br/>/records"]
  RECY["Récords de un año<br/>/records/:year"]
  subgraph BOD["Cuerpo y dieta"]
    OBJ["Objetivos del día"]
    PES["Pesajes"]
    ALS["Alimentos"]
    AL["Alimento"]
    COM["Lo comido<br/>/comido"]
    CD["Día comido<br/>/comido/:fecha"]
    COMP["Lista de la compra<br/>/compra"]
    PREP["Preparar la compra<br/>/compra/preparar"]
  end
  subgraph CONF["Ajustes"]
    AJ["Ajustes"]
    CIF["Cifrar las copias"]
    DEV["Componentes (dev)"]
  end
  HOY --> WO
  HOY --> SUE
  HOY --> RES
  HOY --> CS
  HOY --> RUT
  HOY --> CW
  HOY --> PER
  HOY --> AJ
  HOY --> DIE
  SUE --> WO
  WO --> SUE
  WO --> RES
  WO --> EJS
  WO --> SL
  RES --> PRO
  RES --> SHARE
  RES --> FOTO
  PRO --> RES
  HIS --> RES
  HIS --> PRO
  HIS --> CS
  HIS --> MR
  HIS --> CD
  MR --> RT
  RT --> CS
  RT --> RTM
  CS --> RT
  CS --> MAP
  CS --> RC
  CS --> SHARE
  CS --> FOTO
  RUT --> RE
  RUT --> SL
  RUT --> CW
  RUT --> MUS
  RUT --> EJS
  RUT --> EJ
  RE --> SL
  RE --> EJS
  EJS --> EJ
  EJS --> SL
  EJ --> SL
  EJ --> PRO
  SL --> PRO
  CW --> ACT
  MUS --> EJ
  MUS --> EJS
  PER --> AJ
  PER --> OBJ
  PER --> PES
  PER --> MUS
  PER --> EJ
  PER --> EJS
  PER --> RUT
  PER --> REC
  REC --> PRO
  REC --> PROL
  REC --> RECY
  RECY --> PRO
  RECY --> CS
  RUT --> PROL
  PROL --> PRO
  PRO --> EJ
  REC --> CS
  DIE --> OBJ
  DIE --> ALS
  DIE --> PER
  DIE --> COM
  DIE --> CD
  DIE --> COMP
  COM --> CD
  CD --> ALS
  OBJ --> PER
  ALS --> AL
  AJ --> CIF
  AJ --> DEV
  AJ --> CS
  NR(["Recordatorio diario"]) -.-> HOY
  ND(["¡Descanso terminado!"]) -.-> WO
  NF(["Alarma de fase"]) -.-> CS
```

### 3.2 Entreno

```mermaid
flowchart TD
  HOY["Hoy"]
  WO["Entrenando<br/>/workout/:id<br/>calentamiento · lista · serie · descanso"]
  RES["Resumen<br/>/workout/resumen/:id"]
  SUE["Ejercicio suelto<br/>/ejercicio-suelto"]
  EJS["Ejercicios<br/>?pickFor=:routineId"]
  SL["Ejercicio de la rutina<br/>/slot/:id"]
  PRO["Progreso<br/>/progreso/:id"]
  SHARE["Compartir<br/>/compartir/entreno/:id"]
  FOTO["Foto<br/>/foto/:id"]
  HIS["Historial"]
  HOY -->|"Empezar rutina / Continuar entreno"| WO
  HOY -->|"hoja Entrenar otra rutina"| WO
  HOY -->|"Hacer un ejercicio suelto"| SUE
  HOY -->|"fila de Hecho"| RES
  HOY -->|"Terminar o descartar… → Terminar"| RES
  SUE -->|"elegir ⇄"| WO
  WO -->|"Añadir otro ejercicio (suelto)"| SUE
  SUE -->|"elegir con ?sesion ↩"| WO
  WO -->|"Añadir ejercicio a la rutina"| EJS
  EJS -->|"elegir ⇄"| SL
  WO -->|"⋮ Editar ejercicio de la rutina"| SL
  SL -->|"Guardar ↩"| WO
  WO -->|"Terminar ⇄ ?nuevo=1"| RES
  WO -->|"⋮ Descartar entreno ⇄"| HOY
  RES -->|"Listo ⤒"| HOY
  RES -->|"compartir / Compartir"| SHARE
  RES -->|"una foto"| FOTO
  FOTO -->|"Quitar la última ↩"| RES
  RES -->|"nombre del ejercicio"| PRO
  PRO -->|"fila de sesión"| RES
  HIS -->|"Entrenos: fila"| RES
  HIS -->|"Ejercicios: fila"| PRO
  ND(["Notificación ¡Descanso terminado!"]) -.->|"navigate"| WO
```

### 3.3 Cardio

```mermaid
flowchart TD
  HOY["Hoy"]
  HIS["Historial · Cardio"]
  AJ["Ajustes · Modo pruebas (dev)"]
  CS["Sesión de cardio<br/>/cardio-sesion/:id<br/>caminata · Fases · Sprints"]
  MAP["Mapa<br/>/ruta/:id"]
  SHARE["Compartir<br/>/compartir/cardio/:id"]
  FOTO["Foto<br/>/foto/:id"]
  MR["Mis rutas<br/>/mis-rutas"]
  RT["Ruta<br/>/mis-rutas/:id"]
  RTM["Mapa de una ruta<br/>/mis-rutas/mapa/:id"]
  HM["Mapa de calor<br/>/mapa-calor"]
  RC["Recta<br/>/recta/:id"]
  MR -->|"fila Mapa de calor"| HM
  HOY -->|"Iniciar / Ver"| CS
  HOY -->|"fila En curso"| CS
  HOY -->|"hoja Hacer otro cardio"| CS
  HOY -->|"Otra actividad (hoja Hacer otro cardio)"| CCATH["Catálogo de cardio<br/>/cardio/catalogo?hoy=1"]
  CCATH -->|"actividad: vuelve a Hoy, que la hace"| HOY
  HOY -->|"fila de cardio hecho"| CS
  HOY -->|"diálogo Ver cardio / Seguir sin GPS"| CS
  HIS -->|"fila con sesión"| CS
  HIS -->|"fila Mis rutas"| MR
  MR -->|"una ruta"| RT
  RT -->|"una vez"| CS
  CS -->|"fila de su ruta · Ver"| RT
  RT -->|"Borrar ruta ↩"| MR
  RT -->|"mapa · ampliar · 3D ?modo=3d"| RTM
  RTM -->|"Volver ↩"| RT
  RT -->|"Seguir esta ruta"| CS
  HOY -->|"hoja Seguir una ruta"| CS
  MR -->|"Importar GPX"| RT
  NR(["Notificación route-id"]) -.->|"navigate"| CS
  AJ -->|"Añadir caminata / sprints de prueba"| CS
  CS -->|"mapa · ampliar"| MAP
  CS -->|"3D ?modo=3d"| MAP
  MAP -->|"Volver ↩"| CS
  CS -->|"sprints: tarjeta de la recta"| RC
  RC -->|"Guardar · Escribir los metros ↩"| CS
  CS -->|"compartir (caminata, sprints)"| SHARE
  CS -->|"una foto"| FOTO
  FOTO -->|"Quitar la última ↩"| CS
  CS -->|"Listo ⤒"| HOY
  NF(["Alarma de fase cardio-id-n"]) -.->|"navigate"| CS
```

### 3.4 Rutinas, ejercicios y cardio semanal

```mermaid
flowchart TD
  RUT["Rutinas"]
  HOY["Hoy"]
  PER["Perfil"]
  RE["Editar rutina<br/>/rutina/:id"]
  SL["Ejercicio de la rutina<br/>/slot/:id"]
  EJS["Ejercicios<br/>/ejercicios"]
  EJ["Ejercicio<br/>/ejercicio/:id o nuevo"]
  PROL["Progreso (lista)<br/>/progreso"]
  PRO["Progreso<br/>/progreso/:id"]
  CW["Cardio semanal<br/>/cardio"]
  CWD["Día<br/>/cardio?dia=N"]
  ACT["Actividad<br/>/cardio/actividad/:id o nueva"]
  CCAT["Catálogo de cardio<br/>/cardio/catalogo"]
  CW -->|"Añadir actividad"| CCAT
  CWD -->|"Añadir actividad"| CCAT
  CCAT -->|"actividad, + o Crear (replace)"| ACT
  CCAT -->|"Actividades archivadas"| CCAT
  MUS["Músculos<br/>/musculos"]
  RUT -->|"+ · Nueva rutina y diálogo de nombre"| RE
  RUT -->|"+ · Nuevo ejercicio"| EJ
  RUT -->|"lápiz de la tarjeta"| RE
  RUT -->|"ejercicio de la tarjeta"| SL
  RUT -->|"día de la Semana"| CWD
  RUT -->|"Editar cardio"| CW
  RUT -->|"Series por músculo"| MUS
  RUT -->|"Catálogo de ejercicios"| EJS
  RUT -->|"Progreso por ejercicio"| PROL
  PROL -->|"fila"| PRO
  PRO -->|"⋮ Editar ejercicio"| EJ
  HOY -->|"Crear una rutina"| RE
  HOY -->|"Planificar el cardio de la semana"| CW
  RE -->|"fila de ejercicio"| SL
  RE -->|"Añadir ejercicio ?pickFor"| EJS
  EJS -->|"fila (catálogo)"| EJ
  EJS -->|"fila con ?pickFor ⇄"| SL
  EJS -->|"+ / Crear «texto»"| EJ
  EJ -->|"nuevo con pickFor: Añadir a la rutina ⇄"| SL
  EJ -->|"Ver progreso (fila y ⋮)"| PRO
  SL -->|"Ver progreso"| PRO
  CW -->|"actividad"| ACT
  CW -->|"Añadir actividad"| ACT
  CWD -->|"actividad / Añadir actividad"| ACT
  MUS -->|"hoja del músculo → ejercicio"| EJ
  MUS -->|"N sin músculos (uno)"| EJ
  MUS -->|"N sin músculos ?sinMusculos"| EJS
  PER -->|"N sin músculos"| EJ
  PER -->|"Series por músculo"| MUS
```

### 3.5 Perfil, dieta y ajustes

```mermaid
flowchart TD
  HOY["Hoy"]
  PER["Perfil"]
  DIE["Dieta"]
  OBJ["Objetivos del día<br/>/objetivos"]
  PES["Pesajes<br/>/pesos"]
  ALS["Alimentos<br/>/alimentos"]
  AL["Alimento<br/>/alimento/:id o nuevo"]
  COM["Lo comido<br/>/comido"]
  CD["Día comido<br/>/comido/:fecha"]
  COMP["Lista de la compra<br/>/compra"]
  PREP["Preparar la compra<br/>/compra/preparar"]
  HIS["Historial · calendario"]
  AJ["Ajustes<br/>/ajustes"]
  CIF["Cifrar las copias<br/>/cifrado"]
  DEV["Componentes<br/>/dev/componentes"]
  RUT["Rutinas"]
  REC["Récords<br/>/records"]
  RECY["Récords de un año<br/>/records/:year"]
  PROL["Progreso (lista)<br/>/progreso"]
  PRO["Progreso<br/>/progreso/:id"]
  HOY -->|"Completa tu perfil"| PER
  HOY -->|"etiqueta Pruebas"| AJ
  HOY -->|"fila Dieta (navigate)"| DIE
  PER -->|"engranaje"| AJ
  PER -->|"Objetivos del día"| OBJ
  PER -->|"Todos los pesajes (más de 3)"| PES
  PER -->|"Sin rutinas todavía"| RUT
  PER -->|"Récords"| REC
  REC -->|"un año"| RECY
  REC -->|"Últimos récords: fila"| PRO
  REC -->|"Todos los ejercicios"| PROL
  RECY -->|"fila de un ejercicio"| PRO
  PROL -->|"fila"| PRO
  DIE -->|"⋮ Objetivos del día"| OBJ
  DIE -->|"⋮ Catálogo de alimentos"| ALS
  DIE -->|"Añadir alimento ?pickDay, ?pickPlan o ?pickDate, &pickMeal"| ALS
  DIE -->|"Completa tu perfil"| PER
  DIE -->|"Días anteriores"| COM
  DIE -->|"un día de Esta semana"| CD
  DIE -->|"Lista de la compra (carrito, ⋮ o fila)"| COMP
  COMP -->|"Preparar la compra"| PREP
  COM -->|"un día"| CD
  HIS -->|"fila Dieta del día elegido"| CD
  CD -->|"Añadir alimento ?pickDate, &pickMeal"| ALS
  ALS -->|"selector: Añadir ↩"| CD
  OBJ -->|"Completa tu perfil"| PER
  ALS -->|"fila (catálogo)"| AL
  ALS -->|"+ / Crear alimento"| AL
  ALS -->|"selector: Añadir ↩"| DIE
  AJ -->|"Cifrar las copias / Copias cifradas"| CIF
  AJ -->|"Catálogo de componentes (dev)"| DEV
  AJ -->|"Reiniciar datos / Cargar datos de prueba ⇄"| HOY
```

### 3.6 Entradas externas

| Origen | Identificador | Qué abre | Cómo |
|---|---|---|---|
| Fin del descanso | `rest-<sesión>` | `/workout/:sessionId` (si ya terminó, redirige al resumen) | `data.url` → `router.navigate` en [_layout.tsx](src/app/_layout.tsx) |
| Cambio de fase / fin de Fases | `cardio-<sesión>-<n>`, `cardio-<sesión>-end` | `/cardio-sesion/:id` | ídem |
| Recordatorio diario | `daily-1` … `daily-7` (y `daily-N-1` … `daily-N-3` con algo aplazado, 1.8.10) | `/` | ídem |
| Fuera de la ruta / de vuelta (1.4.9) | `route-<sesión>` | `/cardio-sesion/:id` | ídem |
| «Entreno en curso», cuenta atrás, burbuja (módulo nativo) | notificación 7341 | La app donde estaba (intent de lanzamiento, sin ruta) | `PendingIntent` del servicio |
| «Grabando la ruta» / «Sprints» (expo-location) | servicio en primer plano | La app donde estaba | expo-location |
| Alarma de respaldo del pitido | `AlarmClockInfo` | La app (intent de lanzamiento) | `SprintBeep.showIntent` |
| Widget de Hoy (Android, 1.7.0) | `TodayWidgetProvider` | La app donde estaba (intent de lanzamiento, sin ruta) | `PendingIntent` de las `RemoteViews` |
| Widget de Hoy (iPhone, 1.7.1) | `TodayWidget` ([TodayWidget.swift](targets/live/TodayWidget.swift)) | La app donde estaba (sin ruta) | El toque en un widget de iOS, sin `widgetURL` |
| Deep link | `entreno://<ruta>` | Cualquier ruta de §2.1 | expo-router |

Con la app cerrada, el toque se recoge al arrancar con `getLastNotificationResponseAsync()` y luego se limpia.

### 3.7 Rarezas y puntos a revisar

- **Resuelto en la 1.4.1: volver a Hoy con `router.replace('/')`.** Desde una pantalla apilada («Listo» del resumen y del cardio, descartar, reiniciar datos) creaba otra copia de las pestañas: comprobado en el emulador, tras «Listo» hacían falta dos «Atrás» para salir de la app. Ahora es `router.dismissTo('/')`, que cierra lo apilado y vuelve a la Hoy que ya existe: un «Atrás» sale.
- Las notificaciones del módulo nativo y del GPS no llevan ruta: abren la app en la pantalla que tuviera (tras un arranque en frío, Hoy).
- `/pesos` solo es accesible con más de 3 pesajes; `/dev/componentes` está registrada también en release pero redirige a `/`.
- `useSaveGuard` cae en `replace('/rutinas')` sin historial, también en editores a los que se llega desde Perfil o Músculos (solo pasa con un deep link).
- A las pestañas se llega con `router.push` (Hoy, Dieta) o con `router.navigate` (Objetivos, «Esta semana», «Ir a Hoy»); funcionan igual, pero no es uniforme.
- [cardio.tsx](src/app/cardio.tsx) convierte con `as Href` el enlace a `/cardio/actividad/…` «hasta que se regeneren las rutas tipadas»: el cast ya no hace falta.
- En Hoy, los ejercicios de una `RoutineCard` no abren su editor (en Rutinas sí).

---

## 4. Base de datos

### 4.1 Convenciones

- SQLite con SQLCipher, fichero `entreno.db` en `Documents/SQLite/`. Al abrir: `PRAGMA key`, `journal_mode = WAL`, `foreign_keys = ON`.
- Ids `INTEGER PRIMARY KEY AUTOINCREMENT`; pesos en kg (`REAL`); fechas locales `TEXT 'YYYY-MM-DD'`; instantes en epoch ms (`INTEGER`); booleanos `INTEGER 0/1`; día de la semana ISO 1–7; borrado lógico con `archived = 1` (en la interfaz siempre «Borrar» o «Quitar»).
- `profile` y `settings` tienen una sola fila (`id = 1`, con `CHECK`).
- Repositorios contra la interfaz mínima `Db` ([db.ts](src/db/db.ts)): en Jest se usa `node:sqlite` en memoria (`src/db/__tests__/testDb.ts`).

### 4.2 Diagrama

```mermaid
erDiagram
  routine ||--o{ routine_weekday : "días"
  routine ||--o{ routine_postponement : "aplazada"
  routine ||--o{ routine_slot : "ejercicios"
  exercise ||--o{ routine_slot : "es"
  exercise ||--o{ exercise_muscle : "músculos"
  routine |o--o{ workout_session : "rutina (NULL = suelta)"
  workout_session ||--o{ set_log : "series"
  routine_slot |o--o{ set_log : "slot"
  exercise ||--o{ set_log : "ejercicio"
  routine_slot ||--o{ weight_change : "sugerencias"
  workout_session |o--o{ weight_change : "origen"
  cardio_activity |o--o{ cardio_session : "actividad"
  cardio_activity |o--o{ cardio_log : "actividad"
  cardio_session |o--o{ cardio_log : "resultado"
  cardio_session ||--o{ cardio_point : "puntos GPS"
  cardio_session |o--o{ photo : "fotos"
  route |o--o{ cardio_session : "veces (NULL = sin ruta)"
  route |o--o{ cardio_session : "seguida (follow_route_id)"
  workout_session |o--o{ photo : "fotos"
  food ||--o{ diet_item : "alimento"
  diet_plan |o--o{ diet_item : "plan de día (NULL = día de la semana)"
  diet_plan |o--o{ diet_day_meal : "comida de una fecha"
  food ||--o{ diet_log : "comido"
  food ||--o| shopping_item : "en la lista"
  diet_item |o--o{ diet_log : "marcado (NULL = fuera del plan)"

  profile {
    INTEGER id PK "siempre 1"
    TEXT name
    TEXT sex "male o female"
    TEXT birth_date
    REAL height_cm
    REAL activity_factor
    REAL deficit_kcal "negativo = superávit"
    REAL protein_g_per_kg
    REAL fat_g_per_kg
    REAL water_l_per_kg
  }
  settings {
    INTEGER id PK "siempre 1"
    INTEGER rest_seconds_default
    REAL default_increment_kg
    TEXT progression_mode "average o strict"
    INTEGER sessions_below_to_decrease
    INTEGER daily_reminder_enabled
    TEXT daily_reminder_time "HH:mm"
    INTEGER keep_awake
    INTEGER rest_overlay
    INTEGER dev_mode
    TEXT backup_owner
    TEXT backup_repo
    TEXT backup_path
    INTEGER last_backup_at
    TEXT last_backup_error
    TEXT cardio_hero
    TEXT distance_unit "km o m"
    TEXT cardio_chart "pace speed altitude"
    TEXT cardio_live_panel "map chart splits"
    TEXT muscle_map_mode "week o days"
  }
  app_meta {
    TEXT key PK
    TEXT value
  }
  weight_log {
    INTEGER id PK
    TEXT date UK
    REAL weight_kg
  }
  exercise {
    INTEGER id PK
    TEXT name UK
    TEXT type "external o bodyweight"
    TEXT equipment
    REAL increment_kg
    TEXT notes
    INTEGER archived
    INTEGER pair "dos mancuernas"
  }
  exercise_muscle {
    INTEGER exercise_id PK, FK
    TEXT muscle PK "clave de MUSCLE_KEYS"
    TEXT role "primary o secondary"
  }
  routine {
    INTEGER id PK
    TEXT name
    INTEGER position
    INTEGER archived
    INTEGER warmup "calentamiento al empezar"
  }
  routine_weekday {
    INTEGER routine_id PK, FK
    INTEGER weekday PK "ISO 1-7"
  }
  routine_postponement {
    INTEGER routine_id PK, FK
    TEXT from_date PK
    TEXT to_date "posterior a from_date"
  }
  routine_slot {
    INTEGER id PK
    INTEGER routine_id FK
    INTEGER exercise_id FK
    INTEGER position
    REAL weight_kg "NULL = peso corporal"
    INTEGER sets
    TEXT target_kind "range fixed failure"
    INTEGER rep_min
    INTEGER rep_max
    INTEGER fixed_reps
    INTEGER failure_minus
    INTEGER per_side
    TEXT unit "reps steps seconds"
    TEXT progression "load o manual"
    INTEGER allow_decrease
    REAL increment_kg
    INTEGER rest_seconds
    TEXT note
    INTEGER archived
  }
  workout_session {
    INTEGER id PK
    INTEGER routine_id FK "NULL = suelta"
    TEXT date
    INTEGER started_at
    INTEGER finished_at
    TEXT status "in_progress o finished"
    INTEGER imported
    TEXT notes
    INTEGER rest_ends_at
    TEXT rest_notification_id
    INTEGER current_slot_id "sin FK"
    TEXT skipped_slot_ids "JSON"
    TEXT title
    INTEGER warmup_started_at "NULL = sin calentamiento"
    INTEGER warmup_ended_at "NULL = calentando"
    INTEGER set_started_at "serie en curso"
    INTEGER next_extra "1 = tras el descanso, serie extra"
    TEXT weight_today "JSON slot → kg solo de hoy (1.6.0)"
  }
  set_log {
    INTEGER id PK
    INTEGER session_id FK "ON DELETE CASCADE"
    INTEGER slot_id FK
    INTEGER exercise_id FK
    INTEGER set_index
    REAL weight_kg "copia del slot"
    INTEGER reps
    INTEGER is_extra
    INTEGER completed_at
    INTEGER is_warmup
    INTEGER started_at "NULL antes de la 1.4.7"
    INTEGER rest_seconds "descanso previsto"
  }
  weight_change {
    INTEGER id PK
    INTEGER slot_id FK
    INTEGER session_id FK "ON DELETE SET NULL"
    REAL from_kg
    REAL to_kg
    TEXT reason
    TEXT source "progression manual import"
    TEXT status "pending applied dismissed expired"
    INTEGER created_at
    INTEGER decided_at
  }
  cardio_activity {
    INTEGER id PK
    INTEGER weekday
    INTEGER no_day "1 = sin día"
    TEXT name
    TEXT target
    TEXT intensity
    TEXT notes
    INTEGER position
    INTEGER archived
    TEXT tracking "check gps timer sprint"
    TEXT plan "JSON"
  }
  cardio_log {
    INTEGER id PK
    TEXT date "UNIQUE con activity_id"
    INTEGER activity_id FK
    TEXT name
    INTEGER done
    TEXT value
    TEXT notes
    INTEGER session_id FK
  }
  cardio_session {
    INTEGER id PK
    INTEGER activity_id FK
    TEXT name
    TEXT date
    TEXT tracking "gps timer sprint"
    TEXT status "in_progress o finished"
    INTEGER started_at
    INTEGER finished_at
    INTEGER paused_at
    INTEGER paused_ms
    INTEGER segment
    TEXT plan "JSON"
    REAL distance_m
    TEXT route "polilínea"
    TEXT samples "JSON"
    TEXT title
    TEXT laps "JSON"
    TEXT lap_fixes "JSON"
    INTEGER route_id FK "ON DELETE SET NULL"
    TEXT route_relation "same reverse variant"
    INTEGER route_declined
    INTEGER follow_route_id FK "ON DELETE SET NULL"
    TEXT follow_state "JSON"
  }
  route {
    INTEGER id PK
    TEXT name
    TEXT source "walk o gpx"
    TEXT path "polilínea con tramos"
    REAL distance_m
    REAL climb_m
    INTEGER created_at
  }
  cardio_point {
    INTEGER id PK
    INTEGER session_id FK "ON DELETE CASCADE"
    INTEGER segment
    INTEGER t
    REAL lat
    REAL lon
    REAL accuracy
    REAL speed
    REAL altitude
    INTEGER received_at
    INTEGER source "0 fusionada, 1 chip"
    REAL speed_accuracy "solo del chip"
  }
  photo {
    INTEGER id PK
    INTEGER cardio_session_id FK "ON DELETE CASCADE"
    INTEGER workout_session_id FK "ON DELETE CASCADE"
    TEXT file "en Documents/photos"
    INTEGER width
    INTEGER height
    INTEGER taken_at
    REAL lat
    REAL lon
    INTEGER created_at
  }
  food {
    INTEGER id PK
    TEXT name UK
    REAL fat_per_100g
    REAL carbs_per_100g
    REAL protein_per_100g
    INTEGER archived
  }
  diet_item {
    INTEGER id PK
    INTEGER weekday "relleno si es de un plan de día"
    INTEGER plan_id FK "NULL = del día de la semana"
    TEXT meal "desayuno comida merienda cena"
    INTEGER food_id FK
    REAL grams
    INTEGER position
  }
  diet_plan {
    INTEGER id PK
    TEXT name
    INTEGER position
  }
  diet_day_meal {
    TEXT date PK
    TEXT meal PK
    INTEGER weekday "o plan_id: uno de los dos"
    INTEGER plan_id FK
  }
  diet_log {
    INTEGER id PK
    TEXT date
    TEXT meal
    INTEGER food_id FK
    REAL grams
    INTEGER item_id FK "ON DELETE SET NULL"
    INTEGER created_at
  }
  shopping_item {
    INTEGER id PK
    INTEGER food_id FK "UNIQUE, ON DELETE CASCADE"
    TEXT name
    TEXT state
    INTEGER changed_at
  }
```

### 4.3 Qué guarda cada tabla

| Tabla | Qué guarda | Notas |
|---|---|---|
| `profile` | Datos del cuerpo y de los objetivos | El peso no va aquí: es el último de `weight_log`. Los g/kg de proteína y grasa y los L/kg de agua se editan en Objetivos del día (el agua en ml/kg). `name` no se usa. |
| `settings` | Ajustes de la app y estado de la copia | `progression_mode`, `sessions_below_to_decrease` y `default_increment_kg` se editan en Ajustes → «Sugerencias de peso» y `getSettings` los limpia (`sanitizeProgression`). `cardio_hero`, `cardio_chart`, `cardio_live_panel` y `distance_unit` recuerdan la vista de la caminata. `cardio_hidden` (1.8.0) son los nombres de las actividades archivadas del catálogo de cardio, una lista JSON que `parseHiddenPresets` lee sin fiarse. |
| `app_meta` | Datos internos que sobreviven a un reinicio de datos | `install-stamp` (modo pruebas), `hint:<pista>` (pistas de un solo uso), `heat-map-mode` (el modo del mapa de calor, 1.4.10), `admin` (opciones de administrador), `backup-sha` (la copia de GitHub de la que vienen los datos del móvil, 1.5.3; un reinicio la deja vacía) y `photo-pending` (la foto mientras la cámara o la galería están abiertas). No va en la copia. |
| `weight_log` | Un pesaje por día | `logWeight` hace *upsert* por fecha. |
| `exercise` | Catálogo de ejercicios | `pair = 1`: el peso es de cada mancuerna y el volumen cuenta las dos. Crear uno con el nombre de un archivado lo recupera. |
| `exercise_muscle` | Músculos principales y secundarios de cada ejercicio | Un músculo es principal o secundario, no ambos. Claves desconocidas se ignoran al leer. |
| `routine` / `routine_weekday` | Rutinas y en qué días tocan | Archivar una rutina borra sus días. Dos rutinas archivadas guardan fichas que no son de ninguna rutina: «Ejercicios sueltos» (`LOOSE_ROUTINE`, las de los ejercicios sueltos que no están en ninguna, 1.4.6) y, en los datos del usuario, «Notas antiguas» (las sesiones importadas de sus notas, manuales y al fallo). Nada las muestra. |
| `routine_postponement` | Una rutina movida de una fecha a otra, solo esa vez (1.8.10) | Una cadena si se vuelve a aplazar (lunes → miércoles, miércoles → sábado). Se borra al deshacer, al entrenarla antes, y al archivar la rutina o quitarle el día del que venía |
| `routine_slot` | Un ejercicio dentro de una rutina con su prescripción | **El peso actual vive aquí**; solo cambia al aplicar una sugerencia o a mano. |
| `workout_session` | Un entreno | `routine_id` NULL = sesión suelta (sus ejercicios salen de `set_log.slot_id` y `current_slot_id`). `rest_ends_at`, `current_slot_id` y `skipped_slot_ids` guardan el estado en curso. `imported` = vino del Excel. Descartar **borra** la fila (el estado `abandoned` existe en el tipo pero no se escribe). `warmup_started_at`/`warmup_ended_at` (calentamiento) y `set_started_at` (inicio de la serie en curso, null durante el descanso), desde la 1.4.7. `next_extra` (1.5.4): durante el descanso, lo siguiente es una serie más de `current_slot_id` aunque ya esté hecho; lo borran `logSet`, `endRest`, `endWarmup`, `openSlot` y cambiar de ejercicio sin decirlo. `weight_today` (1.6.0): JSON slot → kg con los pesos solo de ese entreno; `sessionSlots` los pone en los slots (`withWeightToday`) y `trainedSlots` deja fuera de las sugerencias esos ejercicios. Una sesión de rutina también tiene los ejercicios añadidos solo para hoy: los slots de sus series y el de `current_slot_id` que no son de la rutina (`extraSlotIds`). |
| `set_log` | Cada serie | `weight_kg` copia el peso del slot al registrar (el historial no cambia si el slot sube). `is_warmup = 1` = aproximación: no cuenta para series, volumen, récords ni progresión. `started_at` (inicio) y `rest_seconds` (descanso previsto entonces) cronometran series y descansos desde la 1.4.7 (`workoutTimes.ts`). |
| `weight_change` | Sugerencias y cambios de peso | Abiertas = `pending` + `dismissed`. Como mucho una abierta por slot. |
| `cardio_activity` | Cardio de la semana, por día | `plan`: JSON de Fases (`liss`/`miss`/`hiit`) o de sprints (`{kind:'sprint', sprints, restSec, leadSec, straightM, straightEnds}`: la cuenta previa y los metros de la recta desde la 1.5.0; `straightEnds`, su salida y su llegada `{start, end}` con 6 decimales cuando se marcó en el mapa, 1.5.2, sin migración). Lo cambian el editor y, desde unos sprints, `setSprintNumbers` y `setSprintStraight`. |
| `cardio_log` | Cardio hecho un día | `UNIQUE(date, activity_id)`; desmarcar pone `done = 0`. Con `session_id` si se grabó. |
| `cardio_session` | Una sesión grabada | `route` (polilínea) y `samples` (`[[s, d, a], …]`) al terminar; `plan` es su copia del plan (en unos sprints, con su recta, que se puede marcar después); `laps` es todo el estado de los sprints; `lap_fixes`, sus puntos GPS para recalcular y para las trazas del detalle: por sprint, desde 3 s antes del pitido hasta 8 s después de la parada (1.5.2; antes 3 s), cada punto `[ms desde el pitido, lat·1e6, lon·1e6, precisión·10, velocidad·100, ms de retraso]` y, los del chip, dos campos más (`1` y la precisión de la velocidad·100). Una caminata repetida apunta a su ruta (`route_id`, `route_relation`); `route_declined = 1` tras «No» o «Quitar de la ruta» (no se vuelve a preguntar ni a enlazar sola). La ruta que se sigue va en `follow_route_id` (se conserva al terminar, para su gris) y el estado de su detector en `follow_state` (lo escribe la tarea del GPS; null al terminar). |
| `route` | Una caminata guardada como ruta (Mis rutas, 1.4.8) | Su propia copia de la línea (`path`, con sus tramos), la distancia y el desnivel: borrar la caminata de la que salió no la cambia. No guarda de qué caminata salió ni el mejor tiempo: se calcula con sus caminatas al leer. |
| `cardio_point` | Puntos GPS de la sesión en curso | Se borran al terminar. No van en la copia. `source` (1.5.2): 0 = la ubicación fusionada de expo-location, 1 = el GPS del chip (solo en los sprints, que guardan las dos); `speed_accuracy`, cuánto se fía el chip de su velocidad (m/s). En un punto del chip, `received_at` no es cuándo llegó: `received_at − t` es cuánto va su hora GPS por detrás del reloj de los toques (diagnóstico). |
| `photo` | Fotos de una sesión de cardio o de un entreno (exactamente uno, con `CHECK`) | `file` es el nombre de su copia reducida en `Documents/photos/`; la fila va en la copia, la imagen no. `taken_at` y `lat`/`lon` (su sitio en la ruta) cuando se saben. Borrar la sesión borra las filas (también en el repositorio, sin depender de `foreign_keys`) y la pantalla borra los ficheros (`deletingPhotosOf`). |
| `shopping_item` (1.8.4) | La lista de la compra: lo que queda por comprar, lo comprado y lo dejado en casa | Una fila por alimento (`food_id`, único) o por cosa escrita (`name`); una de las dos, nunca las dos (`CHECK`). `state`: `pending`, `bought` o `home` (solo un alimento del plan: desmarcado en «Preparar la compra» o quitado sin comprar; no vuelve marcado). La cantidad no se guarda: sale de `diet_item` y de los días de `settings.shopping_days` («1234567»). Sustituye a `shopping_tick` (1.7.0), que solo tenía las marcas. |
| `food` / `diet_item` | Alimentos (macros por 100 g) y lo que se come en cada plan | Borrar un alimento lo archiva: sigue en los días que lo usan. Un alimento de un plan de día (`plan_id`) guarda en `weekday` un 1 de relleno; el repositorio da `weekday = null`. |
| `diet_plan` / `diet_day_meal` / `diet_log` (1.5.1) | Planes de día del usuario; las comidas de una fecha que siguen otro plan que el de su día; lo marcado como comido | Sin fila en `diet_day_meal`, una comida sigue el día de la semana de su fecha. `diet_log` copia comida, alimento y gramos al marcar: el plan puede cambiar después, lo comido no. Las marcas de **hoy** sí siguen al plan (gramos, salvo si se cambiaron en Hoy, 1.5.4) y se van con el alimento que sale de él. `item_id` NULL es lo comido fuera del plan: añadido en Hoy (1.5.4) o, en días anteriores, un alimento que salió del plan después. |

Índices: `set_log(session_id)`, `set_log(slot_id, completed_at)`, `set_log(exercise_id, completed_at)`, `workout_session(status)`, `workout_session(date)`, `weight_change(slot_id, status)`, `diet_item(weekday)`, `diet_item(plan_id)`, `diet_log(date)`, `diet_log(item_id)`, `cardio_log(date)`, `cardio_point(session_id, t)`, `cardio_session(status)`, `cardio_session(route_id)`, `photo(cardio_session_id)`, `photo(workout_session_id)`.

### 4.4 Migraciones

[migrations.ts](src/db/migrations.ts): lista que solo crece; cada una corre en su transacción y deja `user_version = índice + 1`. **Nunca se edita una publicada.**

| # | Versión | Qué hace |
|---|---|---|
| 1 | 1.0.0 | Esquema inicial: `profile`, `settings`, `weight_log`, `exercise`, `routine`, `routine_weekday`, `routine_slot`, `cardio_activity`, `cardio_log`, `workout_session`, `set_log`, `weight_change`, `food`, `diet_item` e índices |
| 2 | 1.0.0 | `settings.rest_overlay` (burbuja) |
| 3 | 1.0.0 | `settings.dev_mode` (`DEFAULT 1`), `settings.last_backup_error`, tabla `app_meta` |
| 4 | 1.1.0 | `cardio_activity.tracking` y `plan`; tablas `cardio_session` y `cardio_point`; `cardio_log.session_id`; `CARDIO_TRACKING_DEFAULTS` (caminar → GPS; HIIT y bici → Fases) |
| 5 | 1.3.0 | `set_log.is_warmup`, `workout_session.title`, `cardio_session.title`, `settings.cardio_hero`, `distance_unit`, `cardio_chart`, `cardio_live_panel` |
| 6 | 1.3.0 | Solo datos: tildes en 9 alimentos del catálogo (`FOOD_NAME_FIXES`) |
| 7 | 1.3.3 | `exercise.pair` y `EXERCISE_PAIR_DEFAULTS` (material «mancuernas») |
| 8 | 1.3.4 | `cardio_session.laps` y `lap_fixes`, `cardio_point.received_at`; `SPRINT_TRACKING_DEFAULTS` (Fases HIIT con «sprint» en el nombre → Sprints 6 × 1:30) |
| 9 | 1.4.0 | Tabla `exercise_muscle` y `EXERCISE_MUSCLE_DEFAULTS` (los 22 del catálogo, por nombre, sin tocar los que ya tengan) |
| 10 | 1.4.3 | Tabla `photo` y sus dos índices |
| 11 | 1.4.7 | `routine.warmup`; `workout_session.warmup_started_at`, `warmup_ended_at` y `set_started_at`; `set_log.started_at` y `rest_seconds`; `settings.muscle_map_mode` |
| 12 | 1.4.8 | Tabla `route`; `cardio_session.route_id` (`ON DELETE SET NULL`), `route_relation` y `route_declined`; índice `cardio_session(route_id)` |
| 13 | 1.4.9 | `cardio_session.follow_route_id` (`ON DELETE SET NULL`) y `follow_state`; `settings.route_alert` |
| 14 | 1.5.0 | `cardio_activity.no_day` (una actividad «sin día»: `weekday` es `NOT NULL` con `CHECK` y no se puede relajar, así que guarda un 1 de relleno y el repositorio da `null`) |
| 15 | 1.5.1 | Tablas `diet_plan`, `diet_day_meal` y `diet_log`; `diet_item.plan_id` (`ON DELETE CASCADE`; con él, `weekday` es relleno); `settings.diet_in_today`; índices `diet_item(plan_id)`, `diet_log(date)` y `diet_log(item_id)` |
| 16 | 1.5.2 | `cardio_point.source` (`DEFAULT 0`: 0 la ubicación fusionada, 1 el GPS del chip) y `speed_accuracy`; `SPRINT_FUSED_WEAK` (solo datos: en los `laps` de las sesiones de sprints, «good» pasa a «weak»: todo lo medido hasta ahora venía de la ubicación fusionada) |
| 17 | 1.5.4 | `workout_session.next_extra` (`DEFAULT 0`): la serie más elegida durante el descanso sobrevive a que se cierre la app |
| 18 | 1.6.0 | `workout_session.weight_today` (JSON, null sin nada): «Cambiar peso · Solo hoy»; el slot conserva su peso y ese ejercicio no recibe sugerencia al terminar |
| 19 | 1.6.1 | Solo datos: `EXERCISE_MUSCLE_FIXES`, los músculos de exercemus en cinco ejercicios del catálogo (Floor Press, australianas, búlgara, zancadas y peso muerto rumano), solo en los que siguen exactamente con los de la migración 9 (una tabla temporal con sus ids; uno editado o sin músculos no cambia) |
| 20 | 1.7.0 | Tabla `shopping_tick` (`food_id` como clave, `ON DELETE CASCADE`) y `settings.shopping_days` (`DEFAULT '1234567'`): lo marcado y los días de la lista de la compra |
| 21 | 1.8.0 | El catálogo grande de ejercicios (`EXERCISE_CATALOG`): 605 filas en `exercise` y sus músculos en `exercise_muscle`, solo los que no existan ya por nombre (`COLLATE NOCASE`); no toca los del usuario. También al instalar, tras «borrar todo» y al restaurar una copia anterior a la 21. Y `settings.cardio_hidden` (`DEFAULT '[]'`): las actividades archivadas del catálogo de cardio |
| 22 | 1.8.4 | Tabla `shopping_item` en lugar de `shopping_tick`, que se borra. Con alguna marca, la lista que se veía pasa a ella (`SHOPPING_FROM_PLAN`: los alimentos de los planes de los días elegidos, `pending`, y los marcados, `bought`); sin marcas, queda vacía |
| 23 | 1.8.10 | Tabla `routine_postponement` (`routine_id`, `from_date`, `to_date`; PK (`routine_id`, `from_date`), `CHECK (to_date > from_date)`), vacía |

### 4.5 Cifrado de la base (SQLCipher)

[secureDatabase.ts](src/services/secureDatabase.ts), antes de abrir la BD (`prepareDatabase`, una vez por proceso):

1. Lee la clave de `expo-secure-store` (`database-key`): 256 bits aleatorios creados en el móvil; nunca sale de él.
2. Sin clave → la crea. Sin fichero → BD nueva cifrada.
3. Fichero en claro (empieza por `SQLite format 3`) → `ATTACH … KEY` + `sqlcipher_export` a `entreno-cifrada.db`, copia `user_version`, comprueba que abre y tiene las mismas filas de `set_log`, y la pone en su sitio. Si falla, sigue con la de siempre (`key = null`) y lo reintenta en el próximo arranque.
4. Fichero cifrado sin su clave en el móvil → lo aparta como `entreno-ilegible-<ms>.db` y empieza vacía (hay que restaurar una copia).
5. Se abre con `PRAGMA key = "x'…'"` (clave en bruto) como primera sentencia de `onInit`. La tarea GPS abre su propia conexión con la misma clave (`openDatabaseInBackground`).

`android.allowBackup: false`: ni la BD ni el almacén seguro van a la copia de Google. En iOS (1.5.5) la clave se guarda con `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`: la lee la tarea del GPS con el móvil bloqueado y no viaja en una copia de iCloud (una base restaurada desde iCloud en otro iPhone se aparta, como en el punto 4, y se restaura la copia de GitHub).

### 4.6 Almacén seguro (Keystore)

| Clave | Qué guarda | Lo escribe |
|---|---|---|
| `database-key` | Clave hex de SQLCipher | `secureDatabase.ts` |
| `backup-key` | Clave derivada de la contraseña de las copias y su KDF (`{kdf, key}`) | `backupCipher.ts` / `backup.ts` |
| `github-backup-token` | Token *fine-grained* de GitHub | `backup.ts` (`githubToken`) |
| `theme` | El tema del móvil, `{mode, accent}` (1.4.10): aquí y no en la base porque hace falta leerlo de forma síncrona al cargar el bundle, antes de abrir la base cifrada; no va en la copia y un reinicio de los datos no lo toca | `themePreference.ts` |
| `theme-return` | La pantalla a la que volver tras reiniciar por el tema: `/ajustes` al aplicarlo, o la pestaña en la que estaba al seguir el modo del móvil (1.6.0; antes `1`, que es Ajustes); el arranque siguiente la abre y la borra | `themePreference.ts` |

Además, el módulo nativo usa `SharedPreferences`: posición de la burbuja (`rest_timer_overlay`) y latencia aprendida del pitido (`sprint-beep`).

### 4.7 Copia de seguridad: qué entra y cómo se restaura

- **Entra** (`BACKUP_TABLES`, en orden de claves ajenas): `profile`, `settings`, `weight_log`, `exercise`, `exercise_muscle`, `routine`, `routine_weekday`, `routine_postponement`, `routine_slot`, `cardio_activity`, `route` (antes de las caminatas que la apuntan), `cardio_session`, `cardio_log`, `workout_session`, `set_log`, `photo`, `weight_change`, `food`, `shopping_item`, `diet_plan` (antes de sus alimentos), `diet_item`, `diet_day_meal`, `diet_log`.
- **No entra**: `cardio_point` (puntos de una caminata en curso), `app_meta`, las imágenes de las fotos (`Documents/photos/`: solo sus filas), todo el almacén seguro (clave de la BD, clave de las copias, token) y las `SharedPreferences` nativas.
- **Fotos**: borrar los datos (modo pruebas, restaurar) no borra las imágenes, así que restaurar la copia en el mismo móvil las recupera. En otro móvil las filas llegan sin imagen y no se muestran (`isOnPhone`). Las imágenes que ya no tiene ninguna fila (fotos de pruebas) se quedan en la carpeta.
- **Formato**: `{ app: 'entreno', schemaVersion, exportedAt, tables }`. Cifrada: `{ app, format: 'entreno-cifrada-1', kdf: { name: 'pbkdf2-sha256', iterations, salt }, cipher: 'AES-256-GCM', data }` (`data` = base64 de IV · texto cifrado · etiqueta).
- **Restaurar** (`restoreBackup` en [maintenance.ts](src/db/maintenance.ts)): rechaza un `schemaVersion` mayor que el de la app; borra e inserta todo en **una transacción**; ignora columnas desconocidas; las que faltan toman su valor por defecto. Como las migraciones no corren sobre filas restauradas, aplica los arreglos de datos según la versión de la copia:

| Copia anterior a | Se aplica |
|---|---|
| 4 | `CARDIO_TRACKING_DEFAULTS` |
| 6 | `FOOD_NAME_FIXES` |
| 7 | `EXERCISE_PAIR_DEFAULTS` |
| 8 | `SPRINT_TRACKING_DEFAULTS` |
| 9 | `EXERCISE_MUSCLE_DEFAULTS` |
| 16 | `SPRINT_FUSED_WEAK` (los sprints de la copia dejan de contar como bien medidos) |
| 19 | `EXERCISE_MUSCLE_FIXES` (después de los de la 9) |
| 21 | `EXERCISE_CATALOG` |
| 22 | Si la copia trae marcas en `shopping_tick`: `SHOPPING_FROM_PLAN` y esos alimentos como comprados, como la migración 22; sin marcas, la lista queda vacía |

  Siempre deja `dev_mode = 0`. Después (`restoreFrom`): adopta la clave de la copia si el móvil no tenía contraseña, `resetNotifications()` y `rescheduleDailyReminders()`.

### 4.8 Datos iniciales

- **Instalación nueva** (`SEED`, [seedData.ts](src/db/seedData.ts)): perfil vacío con valores por defecto, ajustes por defecto (descanso 150 s, incremento 2,5 kg, modo `average`, recordatorio **apagado** a las 07:00), y el catálogo de [catalog.json](data/seed/catalog.json) (22 ejercicios con sus músculos: los de la migración 9 y, encima, `EXERCISE_MUSCLE_FIXES`; y los alimentos), más los 605 del catálogo grande (1.8.0, `EXERCISE_CATALOG`: los deja la migración 21 y, tras «borrar todo», el propio `importSeed`). Sin rutinas, cardio ni dieta.
- **Datos de prueba** (`DEMO_SEED`, [demoSeed.ts](src/db/demoSeed.ts) → [seed.json](data/seed/seed.json)): el Excel completo, con historial importado y sugerencias pendientes. Solo en tests y en builds de desarrollo.
- `importSeed` solo actúa si no hay fila en `profile`, en una transacción.

---

## 5. Flujos principales

### 5.1 Entrenar una rutina

```mermaid
sequenceDiagram
  actor U as Usuario
  participant H as Hoy
  participant W as /workout/:id
  participant R as sessions.ts
  participant T as restTimer.ts
  participant N as rest-timer (nativo)
  participant A as AlarmManager
  U->>H: Empezar rutina
  H->>R: startSession + openNextSet
  H->>W: push /workout/:id
  W->>N: startOngoing (Entreno en curso)
  U->>W: Serie hecha
  W->>R: logSet (copia el peso del slot)
  W->>T: scheduleRestEnd(endsAt)
  T->>N: startRestCountdown
  T->>A: rest-id con alarmClock
  W->>R: rest_ends_at
  A-->>U: ¡Descanso terminado! (suena bloqueado o con la app cerrada)
  U->>W: Siguiente serie / Siguiente ejercicio
  W->>T: cancelRestEnd
  U->>W: Terminar
  W->>N: stopOngoing
  W->>R: finishSession (sugerencias pending)
  W->>W: replace /workout/resumen/:id?nuevo=1
```

1. **Empezar** (Hoy, `start`): si hay otro entreno activo → diálogo «Hay un entreno en curso»; si hay sprints o Fases en curso (`sharesLockCountdown`) → diálogo; si no, `startSession` (fila `in_progress`; con `routine.warmup`, `warmup_started_at` = inicio, y si no, `set_started_at` = inicio) → `openNextSet` (`current_slot_id` = `slotToOpen`) → `/workout/:id`.
   - **Calentamiento** (1.4.7): mientras `warmup_ended_at` es NULL, la pantalla muestra `WarmupView` (cronómetro desde `warmup_started_at`, «La última vez» con `lastWarmupOf` y lo siguiente); «Empezar · …» → `endWarmup` (fin del calentamiento, `set_started_at` = ahora, `current_slot_id`) → vista serie. La notificación dice «Calentamiento · Siguiente: …».
   - **Tiempos** (1.4.7): `logSet` y `logWarmupSet` copian `set_started_at` en `set_log.started_at` (y `logSet`, el descanso previsto en `rest_seconds`); después `logSet` lo deja en NULL (empieza el descanso) y `logWarmupSet` lo pone a ahora. `endRest` y `endWarmup` lo ponen a ahora y `openSlot`, si era NULL. El resumen, el progreso y Récords lo leen con `workoutTimes.ts`.
2. **Pantalla**: carga sesión, series, slots (`sessionSlots`), reps y aproximaciones de la última vez, ajustes y sugerencias abiertas. Cada recarga llama a `showWorkoutInProgress` (notificación fija). Pantalla encendida si `keep_awake`.
3. **Serie** (`SetView`): stepper de reps precargado; «Serie hecha» → `logSet` + háptico → `nextStep`. Si era la última de todo, sin descanso: `current_slot_id = NULL` y la lista muestra «Rutina completada». Si no, `scheduleRestEnd` y `rest_ends_at` + `rest_notification_id`.
   - Antes de la primera serie, sugerencia pendiente como botón ancho (`applyChange` / `undoChange`); después, línea discreta.
   - «+ Aproximación» → `logWarmupSet` (no inicia descanso). Toda la fila del peso → «Cambiar peso» → `setSlotWeightManually` (cambio `manual`, expira sugerencias).
   - Corregir/borrar series hechas (`updateSetReps`, `deleteSet` → Snackbar → `restoreSet`); serie extra si se pasa de `sets`.
   - ⋮: «Ver todos los ejercicios» (1.8.1), «Dejar para después» (`skipped_slot_ids`, con «Deshacer»; hasta la 1.8.0, «Saltar ejercicio»), «Añadir aproximación», «Editar ejercicio de la rutina».
4. **Descanso** (`RestView`): anillo calculado siempre como `endsAt − ahora`; «−30 s»/«+30 s» → `shiftDeadline` y reprogramar; «Saltar descanso» o, a 0, «Siguiente serie» / «Siguiente ejercicio» / «Empezar ejercicio» / «Terminar» → `cancelRestEnd`. Corregir la última serie no toca la alarma. Si la burbuja está activada sin permiso, aviso «Dar permiso». Tras la última serie de un ejercicio, «+ Una serie más» (1.5.4) → `next_extra = 1` y, si el descanso sigue, `scheduleRestEnd` con el texto nuevo («Serie extra · …»); «Deshacer» lo vuelve a 0. Lo siguiente sale de `nextStep(…, nextExtra)`.
5. **Atrás** desde serie o descanso → lista; durante el descanso la lista muestra la mini barra y elegir un ejercicio lo pone como siguiente sin cortar la cuenta atrás; uno ya terminado, como serie extra (`next_extra`, 1.5.4; hasta la 1.5.3 abría esa serie y el descanso se perdía). Con el descanso ya a 0, elegir uno lo abre (`openSlot`).
6. **Terminar** (con «¿Terminar ya?» si quedan ejercicios): `clearWorkoutInProgress` → `cancelRestEnd` → `finishSession` (en una transacción: `finished` + por cada slot con series de trabajo, `recommend()` → `weight_change` `pending`, o expira la abierta si sale «mantener») → ⇄ resumen → `maybeAutoBackup`.
7. **Resumen**: «Subir a…» (`applyChange`, cambia `routine_slot.weight_kg`) o «Mantener…» (`dismissChange`, queda como sugerencia discreta); «Aplicar las N». ⋮ «Corregir series» → `refreshRecommendations`; «Borrar entreno» → `deleteFinishedSession` (expira sus sugerencias).
8. **Descartar** (⋮ de la lista) → `discardSession` (borra sesión y series) → ⤒.

**Si se mata la app**: sesión, series y `rest_ends_at` están en la BD y la alarma `rest-<id>` sigue en `AlarmManager` (suena). La cuenta atrás nativa y la burbuja mueren con el proceso. Al arrancar, `restoreWorkoutInProgress` vuelve a poner «Entreno en curso»; Hoy ofrece «Continuar entreno» → `openNextSet` → la serie o el descanso con el tiempo que quede. La cuenta atrás de la pantalla de bloqueo no vuelve hasta el siguiente descanso (nadie vuelve a llamar a `startRestCountdown`). Con más de 12 h, Hoy ofrece «Terminar o descartar…».

### 5.2 Ejercicio suelto

1. Hoy → «Hacer un ejercicio suelto» (solo sin entreno activo; desde la 1.8.1, también sin ninguna rutina; con sprints o Fases en curso, diálogo) → `/ejercicio-suelto`: una sección por rutina, buscador (`searchExercises`).
2. Elegir → `startLooseSession` (transacción; `routine_id = NULL`, `current_slot_id` = slot; devuelve `null` si ya hay otro entreno → diálogo «Ver entreno») → ⇄ `/workout/:id`.
3. Se entrena con el slot prestado (su peso, prescripción, descanso, nota y sugerencia). Título «Ejercicio suelto»; sin «Dejar para después»; «Cambiar peso» avisa «también en «<rutina>»».
4. Lista → «Añadir otro ejercicio» (fuera del descanso) → `/ejercicio-suelto?sesion=:id` (sin los ya presentes, `sessionSlots`) → `addLooseExercise` → ↩. Desde la 1.6.0 lo mismo en un entreno de rutina, «Añadir ejercicio solo hoy»: el ejercicio sale al final con «Solo hoy», sin «Saltar», y al terminar recibe su sugerencia sin caducar las demás (`expireOnKeep = false` para él); la rutina no cambia.
5. Atrás desde un ejercicio sin ninguna serie en la sesión → `discardSession` y sale. Terminar una sesión sin series → `discarded` → ⤒.
6. `finishSession` usa `expireOnKeep = false`: un «mantener» de unas series sueltas no borra la sugerencia abierta de la rutina.
7. Se nombra como el primer ejercicio («Remo con barra (90º) y 1 más», `workoutTitle`); en el Historial lleva «Suelto».

### 5.3 Descanso en segundo plano y «Entreno en curso»

```mermaid
sequenceDiagram
  participant W as Pantalla del entreno
  participant RT as restTimer.ts
  participant WP as workoutInProgress.ts
  participant S as RestTimerService (nativo)
  participant EN as expo-notifications
  W->>WP: showWorkoutInProgress (en cada recarga)
  WP->>S: startOngoing(startedAt, título, texto)
  Note over S: notificación fija, crono hacia arriba (activity-ongoing-v1)
  W->>RT: scheduleRestEnd(id, endsAt, texto, burbuja)
  RT->>S: startRestCountdown(endsAt)
  Note over S: cuenta atrás encima (rest-countdown-v1), burbuja si la app está en segundo plano
  RT->>EN: DATE endsAt · alarmClock · canal rest-timer-v1 · rest_end.wav
  Note over S: a endsAt el servicio vuelve solo a la notificación del entreno
  EN-->>W: toque → router.navigate(/workout/:id)
  W->>WP: clearWorkoutInProgress (terminar o descartar)
  WP->>S: stopOngoing
```

- **Alarma**: `scheduleRestEnd` cancela la anterior y programa `rest-<sesión>` con `delivery: 'alarmClock'` (→ `AlarmManager.setAlarmClock`, exenta de Doze), sonido `rest_end.wav`, vibración y `data.url`. Con la app delante, el handler la muestra y suena igual; además la pantalla vibra al llegar a 0.
- **Cuenta atrás visible**: `RestTimerService` es un servicio en primer plano (`specialUse`) con una sola notificación (id 7341): cuenta atrás con `setChronometerCountDown`, `setTimeoutAfter`, pública en bloqueo, coloreada o *Live Update* en Android 16. Al llegar a 0 o con `stop`, vuelve a la del entreno (o se para si no hay entreno).
- **Burbuja**: si el ajuste está activo y hay permiso «Mostrar sobre otras apps», la muestra solo con la app en segundo plano (`OnActivityEntersBackground`); arrastrable, recuerda la posición, tocarla abre la app.
- **«Entreno en curso»**: título de la sesión o de la rutina, texto `inProgressText` («Serie 2 de 3 · Remo con barra · 37,5 kg», «4 de 19 series» o, calentando, «Calentamiento · Siguiente: Remo con barra · 37,5 kg») y tiempo desde el inicio. La quitan terminar, descartar, `resetNotifications` (reiniciar o restaurar datos).

### 5.4 Caminata con GPS

1. Hoy → «Iniciar» → `startCardio` ([cardioSession.ts](src/services/cardioSession.ts)): `startCardioSession` (fila `in_progress`) → `startGpsTracking(WALK_GPS)`: permiso de ubicación **en primer plano** y precisa, ubicación activada (si no, `enableNetworkProviderAsync`), `startLocationUpdatesAsync('entreno-gps')` cada 3 s con `BestForNavigation` y servicio en primer plano «Grabando la ruta» (`killServiceOnDestroy: false`). Si falla, descarta la sesión y muestra el motivo (`GPS_ERROR_MESSAGE`).
2. La tarea `entreno-gps` (definida al cargar [gpsTracker.ts](src/services/gpsTracker.ts)) abre su conexión cifrada y guarda los puntos con `storeTrackPoints` en la sesión GPS o de sprints en marcha (sin pausa), con su `segment` y `received_at`. Si la sesión es de sprints, con cada lote guarda además los puntos del chip (`storeSprintGnss`, §5.6).
3. Pantalla en directo: `useCardioSession` relee cada 3 s; píldora del GPS como título; panel de cifras (`MetricBoard`); segmentado Mapa · Gráfica · Parciales (se recuerda en `settings.cardio_live_panel`); tocar el mapa → `/ruta/:id`.
4. «Pausar» → para el GPS y `paused_at`; «Seguir» → `paused_ms` += pausa, `segment + 1`, GPS otra vez (la distancia nunca une tramos).
5. «Terminar» → «¿Terminar y guardar?» → `finishCardioSession`: `summarizeTrack`, `encodeRoute` → `route`, `buildSamples` → `samples`, borra `cardio_point`, *upsert* en `cardio_log` con el resultado («5,2 km · 58 min») y `session_id`; después `linkToRepeatedRoute` la enlaza a la ruta guardada que repita igual o al revés (un fallo ahí no pierde la caminata) → detalle con «Compartir» y «Listo»; `walkRecordText` (1.4.10) mira si mejoró el mejor tiempo de la ruta que repite (`routeRecordOf` → `routeRecordText`) o, si no repite ninguna, si es la más larga de su actividad (`longestWalkText`), y lo dice en un Snackbar → `maybeAutoBackup`.
6. ⋮ «Descartar caminata» / «Borrar caminata» → `discardCardio` → `deletingPhotosOf` + `discardCardioSession` (puntos, registro del día, fotos y sesión; después los ficheros de las fotos).
7. Cámara de la cabecera (en directo) → `placeFromFix` con el último punto (≤ 30 s y ±50 m) → `takePhoto`: la foto se queda en ese punto del mapa (§5.14).
8. **Mis rutas** (1.4.8): al abrir una caminata terminada, `useCardioSession` lee `walkRoute`: la fila de su ruta («3.ª vez · 2:10 más rápido que tu mejor», `visitLines`) o, sin ruta y sin «No», la ruta que parece repetir (`routeMatch` contra todas, `bestRouteMatch`) para la tarjeta de la pregunta; no escribe nada. «Sí» → `linkWalk`; «No» → `setRouteDeclined` (Snackbar «Deshacer»). ⋮ «Guardar como ruta» → nombre → `saveWalkAsRoute` (en una transacción: copia `route`, distancia y desnivel de `walkSnapshot`, enlaza la caminata y las demás sin ruta que la repiten igual o al revés) → Snackbar con «Ver». ⋮ «Quitar de la ruta» → `unlinkWalk` (deja `route_declined = 1`; «Deshacer» → `linkWalk`).
9. **Seguir una ruta** (1.4.9): Hoy «Iniciar» con rutas → hoja `FollowRouteSheet` → `startCardio(db, actividad, rutaId)` (`follow_route_id` en el INSERT). En cada lote, la tarea llama a `storeTrackPoints`: lee la sesión con su ruta seguida y `route_alert` en una consulta, mueve el detector (`followStep`, la línea decodificada se guarda en el módulo por ruta), guarda los puntos y el estado y, tras escribir, `notifyFollow` publica `route-<sesión>` si hay evento (fuera, recordatorio o vuelta). Los lotes se encadenan en una promesa; un fallo del detector no pierde puntos. La pantalla pinta la píldora con `followView` del estado guardado. Pausar, terminar, descartar o dejar de seguir quitan la notificación. Al terminar, `linkToRepeatedRoute` enlaza primero con la ruta seguida (también una variante).

**Si se mata la app**: el servicio de expo-location sigue y Android arranca un contexto JS solo para la tarea, que sigue guardando puntos. Al abrir la pantalla, `ensureCardioRunning` vuelve a arrancar el GPS si se paró (p. ej. tras reiniciar el móvil). Hoy muestra la fila «En curso».

### 5.5 Fases (temporizador)

1. «Iniciar» → `startCardioSession` copia el plan → `scheduleCardioTimer` ([cardioTimer.ts](src/services/cardioTimer.ts)): cuenta atrás nativa hasta el final del plan y **todas** las alarmas a la vez (`cardio-<sesión>-<n>` por cambio de fase y `cardio-<sesión>-end`), con `alarmClock`, canal `rest-timer-v1` y `data.url`.
2. Pantalla: fase actual, lo que queda, la siguiente y la barra de fases coloreada por intensidad; pantalla encendida si `keep_awake`.
3. «Pausar» → `cancelCardioTimer` (cancela las pendientes, retira las mostradas salvo la final, para la cuenta atrás) y `paused_at`; «Seguir» → reprograma lo que falte.
4. Al acabar el plan con la pantalla abierta, termina sola 3 s después con la hora real del final; «Terminar» lo hace a mano. `finishCardioSession` deja «30 min» en `cardio_log`.
5. No puede ir a la vez que un entreno (comparten la cuenta atrás de bloqueo).

**Si se mata la app**: las alarmas siguen en `AlarmManager` y suenan; la cuenta atrás muere con el proceso. Al abrir la pantalla, `ensureCardioRunning` reprograma alarmas y cuenta atrás. Al arrancar la app no se repone (solo los sprints).

### 5.6 Sprints

```mermaid
stateDiagram-v2
  [*] --> ready
  ready --> waiting: Salida en N s (salida tras la cuenta previa)
  waiting --> ready: Cancelar (durante la cuenta)
  waiting --> waiting: más o menos 30 s, Saltar descanso
  waiting --> running: llega la salida (pitido)
  running --> ready: Parar antes de 3 s (salida anulada)
  running --> waiting: Parar, en la pantalla o con un botón (descanso hasta la siguiente salida)
  running --> ready: Parar con un botón, leído cuando el descanso ya habría pasado
  running --> done: Parar el último
  done --> waiting: Otro sprint
  done --> [*]: Terminar
```

1. «Iniciar» → `startCardioSession` (plan de sprints, `laps = '[]'`) → GPS a 1 punto/s (`SPRINT_GPS`, notificación «Sprints») + `syncSprint`, que con ese GPS en marcha arranca también el oyente del chip (`startSprintGps`, 1.5.2). Sin GPS, la sesión se queda y Hoy pregunta «Seguir sin GPS» (solo tiempo) o «Cancelar» (la descarta).
1b. **«Listo»** (1.5.2; `ready`: antes del primer sprint y siempre que no hay salida pendiente): el título «Sprint 1 de 6», una tarjeta con la secuencia dibujada («5 s · cuenta» → «Pitido · sales» → «Parar · al llegar»), la tarjeta de la recta (→ `/recta/:id`, punto 7), la fila «6 sprints · Descanso 1:30 · cuenta 5 s» y la tabla de lo hecho. La fila abre la hoja «Plan»: «Sprints» (no menos de los hechos más uno), «Descanso» (de 15 en 15 s) y «Cuenta previa» (de 5 en 5 s) → `setSprintNumbers` (la copia del plan de la sesión y el plan de la actividad, en una transacción) + `reschedule(db)`. El botón «Salida en N s» → `goSprint`.
2. **Estado**: todo sale de `cardio_session.laps` y la hora (`sprintState` en [sprint.ts](src/domain/sprint.ts)): `ready`, `waiting` (descanso o cuenta atrás: los últimos segundos de la cuenta previa del plan, `leadMs`, 5 por defecto; vibra a 3, 2 y 1), `running` (más de 60 s → «¿Se te olvidó parar?» / «Quitar este sprint»), `done`.
3. **Acciones** ([sprintSession.ts](src/services/sprintSession.ts)): leen, aplican una transición pura y escriben con `setSprintLaps` (bloqueo optimista: un doble toque escribe una vez), y luego `syncSprint`. «Parar» toma la hora del toque; antes de 0,6 s se ignora; antes de 3 s, «Salida anulada» con «Deshacer». Tocar la última fila → ⋮ «Quitar el sprint N» (con «Deshacer»).
4. **`syncSprint`**: si hay una salida pendiente, `scheduleSprintBeep(goAt)`, cuenta atrás nativa («Descanso» o «Preparados») y `startSprintRunning(goAt, …)`, que deja preparada la notificación del sprint en marcha («Sprint 3 de 6 · Toca Parar al llegar», con «Parar») para que sustituya a la cuenta atrás en el pitido sin esperar al JS, y arma los botones de volumen desde la salida; corriendo, la muestra; si no hay nada, lo cancela todo. Se llama tras cada acción, al volver la app a primer plano y al arrancar.
4b. **Parar con un botón** (1.5.0): con el sprint corriendo, un botón de volumen (`RestTimerPackage`, por `ReactActivityHandler.onKeyDown`; solo llega con la app delante) o el «Parar» de la notificación (`SprintStopReceiver`) llaman a `SprintStop.record`: ignora la pulsación antes de 3 s de la salida y la segunda del mismo sprint, guarda la hora de la pulsación (`SharedPreferences`), vibra y avisa al JS (`onSprintStop`). `applyButtonStop` ([sprintSession.ts](src/services/sprintSession.ts)) la recoge con `takeSprintStop()` (al llegar el evento, al volver a la app y al arrancar) y la aplica con `stopSprint(db, id, at, true)`: `stopLap` con `button` ignora antes de 3 s en vez de anular la salida y, si el descanso ya habría terminado o estaría en su cuenta, no deja salida pendiente.
4c. **GPS del chip** (1.5.2): lo que da expo-location es la ubicación fusionada de Android, que alisa un sprint (su velocidad se queda en unos 2 m/s y sus posiciones van 2–3 s tarde). `SprintGnss` (nativo, §6.3) escucha `LocationManager.GPS_PROVIDER` sin intervalo mínimo y guarda cada punto en memoria, con su hora pasada al reloj de los toques. [gpsTracker.ts](src/services/gpsTracker.ts) se los lleva (`takeSprintGnss`, cada punto una vez) y los guarda con `storeTrackPoints` en `cardio_point` con `source = 1` y `speed_accuracy`; si nada escuchaba (un proceso nuevo), arranca el oyente. Lo hace la tarea `entreno-gps` con cada lote fusionado de unos sprints (también con la pantalla bloqueada) y, con `storeSprintGnss`, `useCardioSession` en cada lectura (una por segundo con la pantalla abierta) y `finishSprints`: siempre por la conexión y la cola de la tarea, así los puntos se escriben de lote en lote y desde un solo sitio. Las dos conexiones (la de la app y la de la tarea) llevan `PRAGMA busy_timeout = 5000`: la que encuentra a la otra escribiendo espera en vez de fallar con «database is locked» (pasaba al escribir las dos cada segundo). La ubicación fusionada se sigue guardando (`source = 0`): mantiene el servicio en primer plano y es el respaldo.
4d. **Medición** (`measureSprint` en [sprint.ts](src/domain/sprint.ts), 1.5.2): usa los puntos del chip si cubren el sprint (3 o más dentro y, de media, uno cada 2,5 s o menos) y, si no, los fusionados (un APK sin el módulo, o el oyente perdido con su proceso). Quita los puntos con precisión peor de 20 m y los saltos aislados; la velocidad de cada punto es la Doppler si es creíble, y solo se corrige el que se aparta más de 2,5 m/s de sus dos vecinos (la mediana de 3 de antes se comía la punta de un sprint corto). Una curva que despega tarde se lee ese tanto después (`curveLag`, como mucho 1,5 s). `quality` nunca pasa de «weak» con la ubicación fusionada, ni cuando las posiciones dicen otra distancia que las velocidades (más de 5 m o de un cuarto). La pantalla mide cada sprint cerrado con los puntos de 3 s antes del pitido a 8 s después de la parada.
5. **Pantalla sobre el bloqueo**: mientras está enfocada, `setShowWhenLocked(true)` (botón de encendido → «Parar» sin PIN). Atrás no sale mientras corre o en la cuenta atrás.
6. **Terminar** (o ⋮ «Terminar ahora», con «¿Terminar con N de M sprints?») → `finishSprints`: cierra el sprint abierto, espera hasta 5 s a tener un punto 2,5 s posterior a la última parada (trayendo los del chip en cada vuelta), `stopSprintTracking` (pitido, oyente del chip, GPS, cuenta atrás, pase de bloqueo), mide cada sprint (`measureLaps`) y `finishSprintSession` guarda `laps` medidos y `lap_fixes` (las dos fuentes, hasta 8 s tras cada parada), borra los puntos y escribe `cardio_log` con `formatSprintResult(laps, straightM)`: «6 × 36 m · mejor 7,0 s» o, sin recta, «6 sprints · mejor 7,0 s».
7. **Recta** (1.5.2): la tarjeta de la recta (`StraightCard`, en «Listo», en «Hechos» y en el detalle de una sesión terminada) → `/recta/:id`. Allí, `markedStraight(salida, llegada)` da los extremos (6 decimales) y los metros enteros entre ellos (de 10 a 400), o se escriben los metros (sin extremos) → `setSprintStraight`, en una transacción: la copia del plan de la sesión, la línea de su día (`cardio_log.value`) si está terminada y, si la actividad no tiene una sesión posterior, también el plan de la actividad (la recta de hoy vale el próximo día; la de una sesión antigua no pisa la de ahora). Si cambió la actividad, `reschedule(db)`. Vuelve con el Snackbar «Deshacer», que repone la anterior. En directo, con el último punto (de ±20 m o mejor) a más de 150 m de los dos extremos, la tarjeta dice «Marcada en otro sitio» (`straightElsewhere`).
8. **Cifras** (1.5.2): mandan el tiempo y la recta. La velocidad de un sprint es su recta ÷ su tiempo, del pitido a «Parar» (`straightSpeedMs`); lo del GPS va aparte, en gris y con «≈» si es débil, y ni corrige ni se corrige. `SprintStats`: «Mejor» y, con recta, «Vel. media» (la del mejor, `bestSprint`). `SprintTable`: con recta, «# · Tiempo · Media · GPS» (los metros que midió); sin ella, «# · Tiempo · Metros · Vel. máx.»; en verde, el mejor tiempo. `SprintNotes`: qué es cada columna y «Vel. máx. del GPS» (`gpsTopSpeed`: se omite si es menor que la media del mejor sprint). En el descanso, el último sprint dice «18,5 km/h · GPS 34 m». El detalle de una sesión terminada dibuja en el mapa de la tarjeta la recta y, encima, la traza de cada sprint (`sprintTraces`: solo puntos del chip, del pitido a «Parar», leídos de `lap_fixes` con `sprintLapFixes`; las sesiones anteriores no tienen). Hoy, el historial y la imagen para compartir usan las mismas cifras. Salvo la línea del día (`cardio_log.value`), nada de esto se guarda: sale de `laps`, `lap_fixes` y el plan al leer.

**Si se mata la app**: la alarma de respaldo (2 s antes de la salida) levanta el proceso y el receptor toca el pitido; al arrancar, `restoreCardioInProgress` → `ensureCardioRunning` (sin pedir permisos) → GPS + `syncSprint`. El sprint sigue corriendo desde su salida. El oyente del chip muere con el proceso y sus puntos sin recoger se pierden: lo vuelven a arrancar la tarea `entreno-gps` con su siguiente lote (`storeSprintGnss`) o `syncSprint`; un sprint que el chip no cubre se mide con los puntos fusionados y queda «≈».

### 5.7 Marcar cardio, repetirlo y «Hacer otro cardio»

- **Marcar** (círculo ✓ de Hoy y de la hoja): `setCardioDone(fecha, actividad, hecho, valor)` → *upsert* en `cardio_log` (`UNIQUE(date, activity_id)`); desmarcar deja `done = 0`. `valor` (1.8.1) es la duración dicha en «Ya lo he hecho» del catálogo y solo se guarda en una fila sin sesión. Vale para cualquier actividad: una de GPS, Fases o Sprints marcada así queda sin resultado ni sesión («Sin grabar»), fuera de récords, rutas y mapa de calor.
- **Para hoy**: el cardio del día (`cardio_activity.weekday`) sin registro. Las actividades «sin día» (`weekday` null) nunca salen aquí ni en el recordatorio.
- **Hecho** (1.5.0): una fila por sesión terminada hoy (`cardioSessionsOn`) y, aparte, las actividades con registro del día que no apunta a ninguna de esas sesiones (solo marcadas), con su ✓. Lo de otros días y lo «sin día» hecho hoy entra igual.
- **Hacer otro cardio** (si no hay cardio en curso): hoja con `cardioPool` ([cardioPool.ts](src/domain/cardioPool.ts)): todo el cardio agrupado por `cardioKey` (nombre, objetivo e intensidad normalizados, cómo se registra y plan; de unos sprints, solo cuántos y el descanso), sin los grupos con una actividad de hoy todavía pendiente ni los de Marcar ya hechos; primero lo hecho hoy, luego lo «sin día», luego lo de otros días. Lo representa la actividad hecha hoy, si no la «sin día», si no la de menor id. Tocar la fila: «Marcar» se marca; el resto se inicia como en Hoy. Tocar el círculo: hecha sin grabar. La última fila, «Otra actividad» (1.8.0), abre el catálogo de cardio con `?hoy=1` (y sin nada en el pool, «Hacer otro cardio» va directo a él): lo elegido allí llega a Hoy por `doCardioInToday` como una actividad «sin día» del usuario (la que ya tuviera con ese nombre, o una nueva) y se hace igual que una fila del pool.
- **Repetir**: iniciar otra vez una actividad ya hecha crea otra `cardio_session`; `cardio_log` sigue con una fila por día y actividad, con el resultado y la sesión de la última.
- Terminar una sesión grabada escribe su `cardio_log` con el resultado y `session_id`; borrarla borra también su registro, salvo que la actividad tenga otra sesión terminada ese día: entonces el registro pasa a la última que queda.

### 5.8 Editar rutinas, slots, ejercicios y cardio

| Qué | Dónde | Escritura | Reprograma el recordatorio |
|---|---|---|---|
| Crear rutina | Rutinas «+» → diálogo | `createRoutine` | Sí |
| Renombrar, días, ordenar | `/rutina/:id` (al momento) | `renameRoutine`, `setRoutineWeekdays`, `moveSlot` | Sí |
| Borrar rutina | ⋮ de `/rutina/:id` | `archiveRoutine` (`archived = 1` y borra sus días) | Sí |
| Rutinas de un día | `/cardio?dia=N` (casillas) | `setRoutineOnWeekday` | Sí |
| Aplazar una rutina (1.8.10) | Hoy → «Aplazar» → hoja; «Deshacer» en su fila | `postponeRoutine`, `undoPostponement`; `finishSession` quita el aplazamiento de la que se entrena antes | Sí |
| Añadir ejercicio a una rutina | `/ejercicios?pickFor` | `addSlot` → ⇄ `/slot/:nuevo` | Sí |
| Prescripción y peso del slot | `/slot/:id` «Guardar» | `updateSlotPrescription` + `setSlotWeightManually` si cambió el peso | Sí |
| Quitar de la rutina | ⋮ de `/slot/:id` | `archiveSlot` | Sí |
| (Avisos del plan, 1.6.0) | final de `/rutina/:id` | ninguna: `loadPlanWarnings` lo calcula al abrir el editor con todas las rutinas, sus días y el cardio | — |
| Ejercicio del catálogo | `/ejercicio/:id` «Guardar» | `createExercise`/`updateExercise`, `setExerciseMuscles` | Solo si se crea para una rutina |
| Borrar ejercicio | ⋮ de `/ejercicio/:id` | `archiveExercise` (las rutinas y el historial no cambian) | No |
| Actividad de cardio | `/cardio/actividad/:id` | `addCardio`/`updateCardio` (tipo y plan) | Sí |
| Quitar actividad | ⋮ de la actividad | `archiveCardio`; «Deshacer» → `unarchiveCardio` + `emitDataChanged` | Sí |
| Plan de unos sprints en curso (1.5.2) | hoja «Plan» de «Listo» (al momento) | `setSprintNumbers` (la sesión y su actividad) | Sí |
| Recta de unos sprints (1.5.2) | `/recta/:id`, desde la sesión | `setSprintStraight` (la sesión y, si es la última de su actividad, la actividad); «Deshacer» repone la anterior + `emitDataChanged` | Sí, si cambió la actividad |

Todas pasan por `queueWrite` (el plan de unos sprints, con `useSavedAtOnce`). Los formularios (slot, ejercicio, actividad, alimento) tienen un «Guardar» abajo deshabilitado sin cambios y preguntan al salir con cambios. El nombre de un ejercicio es único (sin distinguir mayúsculas); los músculos se eligen en una hoja con chips por grupo y uno no puede ser principal y secundario a la vez.

### 5.9 Dieta

0. La pestaña abre en **Hoy** (1.5.1): `loadDietDay` (alimentos de todos los planes, planes de día, lo que la fecha dice de sus comidas y lo marcado) → `mealSources` → `dayProgress`. Tocar un alimento o la cabecera de una comida → `setEaten` (una copia en `diet_log`, o su borrado). Mantener pulsado un alimento → hoja de gramos → `setEatenGrams` (la marca con esos gramos; el plan no cambia); «Añadir alimento» de una comida → `/alimentos?pickDate&pickMeal` → `addEatenFood` (`item_id` NULL); tocar algo fuera del plan → `updateEatenGrams` o «Quitar» (`removeEatenFood`, «Deshacer» → `restoreEatenFood`), 1.5.4. `dayProgress` da por comida `eatenGrams`, `extras` y `listed` (la cabecera suma lo que dice la lista); `tickedMeals` no cuenta lo de fuera del plan. La fila del plan → hoja «Plan de hoy» → `switchDayPlan` (las comidas con marcas no cambian) → `setDietDayOverrides` con «Deshacer». Lo de abajo es la vista **Planes**.
1. Día (`DayPicker`) o plan de día (chips), segmentado Día · Media semanal y rejilla de totales frente a objetivos (`deviation`: verde ±5 %, ámbar ±10 %, rojo fuera). Objetivos con `loadNutritionTargets` (perfil + último peso); sin datos, «Completa tu perfil para ver objetivos».
2. Cuatro comidas; tocar un alimento → hoja de gramos (`updateDietItemGrams`, que también cambia lo marcado hoy si tenía los gramos del plan) o «Quitar» (`removeDietItem`, que se lleva su marca de hoy; «Deshacer» → `restoreDietItem` con ella).
3. «Añadir alimento» → `/alimentos?pickDay&pickMeal` (o `?pickPlan`) → hoja de gramos → `addDietItem` → ↩.
4. ⋮ «Copiar el <día> a…» o, de un plan de día, «Copiar a un día…» → hoja de días → `copyDietDay` (reemplaza esos días) con «Deshacer» (`restoreDietDays`).
5. Planes de día (1.5.1): chip «+ Plan de día» → `createDietPlan` (vacío o copia del plan a la vista); ⋮ «Cambiar nombre» → `renameDietPlan`; «Borrar plan» → `deleteDietPlan` (sus alimentos y las comidas que lo seguían se van con él; lo marcado otros días se queda).
6. Pestaña Hoy: `loadDietDay` → `dietLine` para la fila «Dieta» (no se carga con `settings.diet_in_today` apagado).
7. **Lo comido** (1.6.4): `/comido` lista `eatenDays` (las filas de `diet_log` de todas las fechas, sumadas por día con los macros de ahora de cada alimento). `/comido/:fecha`: `dietLogOn` → `eatenDay` (por comidas, en su orden, y el total) frente a `targetMacros(loadNutritionTargets(hoy))`; no se compara con el plan, que no se guarda por fecha. Corregir: `setLoggedGrams`, `removeLogged` con «Deshacer» (`restoreLogged`) y «Añadir alimento» → `addEatenFood` con esa fecha. No toca el plan ni el día de hoy. Las mismas filas de `diet_log` viajan en la copia.
8. **Lista de la compra** (1.7.0; del usuario desde la 1.8.4): `/compra` → `loadShopping` (cuatro lecturas: los alimentos de todos los planes con su día, `settings.shopping_days`, `shopping_item` con el nombre de su alimento y los alimentos que se pueden añadir) → `shoppingList` (lo pendiente y lo comprado, cada baldosa con `planGrams`: solo los planes de días de la semana, los elegidos) → `shoppingLabel`. Escribir en la caja → `shoppingSuggestions`; añadir → `addFoodToList` / `addWrittenToList` / `setShoppingState`. Tocar una baldosa → `setShoppingState`; quitarla → `removeFromList` con «Deshacer» (`restoreToList`); compartir → `shoppingText` → `Share.share`. `/compra/preparar` → `loadShopping` → `shoppingReview`; los días → `setShoppingDays`; «Pasar a la lista» → `applyShoppingReview` y atrás. No lee fechas ni `diet_log`: ni lo comido hoy ni el plan cambiado solo para hoy la cambian.
5. Catálogo: búsqueda sin tildes, grupos por inicial; editor con macros por 100 g (no pueden sumar más de 100 g), kcal calculadas, nombre único; borrar archiva.

### 5.10 Perfil, músculos, récords y objetivos

- **Esta semana** (`loadMuscleWeek`): series de trabajo de entrenos terminados del lunes a hoy (sin aproximaciones ni series sin reps) y el plan (`plannedWeekSets`: series de cada slot activo × días de su rutina). Cada serie suma 1 a cada músculo principal y 0,5 a cada secundario. La silueta (`BodyMap`, del sexo del perfil) se pinta por niveles (`muscleLevel`: menos de 3, 6, 10, 10 o más). Ejercicios sin músculos → fila ámbar.
- **Últimos días** (1.4.7): el mismo `loadMuscleWeek` trae el último día de cada músculo como principal o secundario (`lastWorkedDates` → `lastWorkedPerMuscle`) y el del último entreno; la silueta usa `recencyLevels` (hoy 4 … hace 3 días 1, después nada). El modo se guarda en `settings.muscle_map_mode`.
- **Músculos** (`/musculos`): barra por músculo frente al plan con la franja de 10 a 20; la hoja de un músculo lista los ejercicios que suman. **Constancia** (1.6.0): `loadMuscleWeek` trae también las semanas (`recentWeeks`: 8 enteras y esta, sin las anteriores al primer entreno) y las series de trabajo por ejercicio y día (`workSetsByDate`); la pantalla las suma por semana (`setsPerWeek`, las de verdad o las de un músculo) y saca la media de las enteras frente al plan de ahora (`constancy`).
- **Récords** (`/records`, 1.4.7): `loadRecords` lee todas las series de trabajo de entrenos terminados (con la unidad de su slot) y agrupa en JS: totales, por año (`workoutsPerWeek`), la mejor serie de cada ejercicio de las rutinas activas en su orden y de los demás (`exerciseBest` con `computeRecords`), los kilos movidos (1.6.0, `liftedKg` con el `pair` del ejercicio; en total y por año), los tiempos (duración mediana de cada rutina, calentamiento y descanso entre series) y las caminatas por actividad (`cardioKey`, `walkRecords` con `kmSplits`). La fila del Perfil usa `workoutCounts`. Desde la 1.8.8 la pantalla no pinta esa lista de ejercicios: de ella saca los tres de «Últimos récords» (`latestRecords`: la mejor serie más reciente, con 3 entrenos del ejercicio antes) y cuántos son. La lista entera es `/progreso` (`loadExerciseRecords`, las mismas filas sin los tiempos ni las caminatas, y `searchExercises` sobre ellas), y cada año tiene su pantalla (`/records/:year`, `loadYearRecords`: filtra las mismas series por año y las agrupa con `yearMonths` y `mostTrained`; sus récords son las filas de siempre cuya mejor serie cae en ese año).
- **Historial** (1.6.4): la pantalla carga, además de sus tres listas, `sessionKinds` (lo que entrenó cada entreno: una consulta de series de trabajo por sesión y ejercicio → `workoutKinds` con los músculos de `allExerciseMuscles`) y lo comido por fecha (`eatenByDate`). En calendario, `byDay` junta entrenos y cardio por fecha y da a `MonthCalendar` la marca de cada día (el icono del primer entreno y si hubo cardio) y la leyenda del mes; el día elegido es la única sección de la lista. Nada se guarda: la clase de un entreno sale de sus series cada vez.
- **Peso**: `WeightSheet` → `logWeight` (uno por fecha) o `deleteWeight` (nunca el único) con «Deshacer»; la gráfica usa `LineChart`; `/pesos` pagina con `listWeightsPage`.
- **Mis datos**: fecha de nacimiento (calendario nativo), altura y sexo → `updateProfile` al momento.
- **Objetivos** (`/objetivos`): objetivo con signo en `deficit_kcal`, actividad (`activity_factor`) y proteína, grasa y agua por kilo → `updateProfile`; recalcula TMB, gasto, IMC, calorías y macros en la misma pantalla (`computeTargets`: hidratos ≥ 0 y `kcalOver`).

- **Aviso «Nuevo récord»** (1.4.10): en el entreno, `completeSet` lee antes de guardar la serie con qué se compara (`recordSetsOf`: las series de trabajo del ejercicio en los entrenos terminados y las de este) y, guardada, `recordOf` dice si bate a la mejor; si es así, Snackbar con `recordText` y la etiqueta en la fila del descanso (estado de la pantalla; corregir o borrar una serie la quita). El resumen calcula su etiqueta con `sessionRecordExercises` (las series del entreno en orden frente a las de los entrenos anteriores; nunca en uno importado). Nada se guarda: sale de las series.

### 5.11 Recordatorio diario

- `rescheduleDailyReminders` ([dailyReminder.ts](src/services/dailyReminder.ts)) va en cola y es idempotente: cancela todos los `daily-*` (`DAILY_REMINDER_IDS`) y, si está activado, programa los que da `dailyReminders` ([postpone.ts](src/domain/postpone.ts)): 7 avisos `WEEKLY` y, en el día de la semana cuyo próximo aviso cambia por una rutina aplazada (1.8.10), cuatro `DATE` en su lugar (ese día y las tres semanas siguientes, con lo de siempre) hasta que se vuelvan a programar (día con `isoToExpoWeekday`, hora y minuto de `daily_reminder_time`) en el canal `daily-reminder-v1`, con el texto de `buildDailyMessage` (rutinas con su número de ejercicios y el cardio del día) y `data.url = '/'`.
- Se llama al arrancar, al cambiar el ajuste o la hora en Ajustes, tras cada edición de §5.8, al terminar un entreno (1.8.10), al reiniciar datos y al restaurar una copia.
- No usa `alarmClock`: en algunas capas de fabricante puede llegar tarde (PLAN §15).

### 5.12 Copias: GitHub, exportar/importar y cifrado

| Acción | Dónde | Qué pasa |
|---|---|---|
| Exportar | Ajustes «Exportar copia» | `exportBackup` → JSON (cifrado si hay contraseña) en `cache/entreno-backup-AAAA-MM-DD.json` → menú de compartir |
| Importar | Ajustes «Importar copia» | Selector de ficheros → `openBackup` (pide contraseña si hace falta) → «¿Restaurar la copia?», con la fecha de la copia y lo que trae (`copyContents`: «tiene 373 entrenos y 8 sesiones de cardio» o «no tiene ningún entreno ni cardio») → `restoreFrom` |
| Configurar GitHub | Ajustes «Copia automática en GitHub» / «Cambiar configuración» | Usuario, repositorio y fichero en `settings`; token en el almacén seguro; «Olvidar el token». Al guardar, si en GitHub hay una copia que el móvil no sustituiría (`foreignCopyInGithub`: un móvil nuevo), el diálogo «Ya hay una copia en GitHub» ofrece restaurarla (1.5.3) |
| Subir | «Subir ahora» o automática | `backupToGithub`: `GET` para el `sha` de la copia que hay; si no es la del móvil (`mayReplaceCopy`), `ForeignCopyError` sin construir ni subir nada (a mano, el diálogo «En GitHub hay otra copia» con «Subir encima», que repite la subida sin esa comprobación); si lo es o no hay fichero, guarda la huella de lo que sube (`app_meta('backup-pending')`, 1.6.2) y hace el `PUT` con el fichero en base64 (un commit por copia); con la respuesta, el `sha` nuevo pasa a ser la copia del móvil y la huella pendiente se quita; guarda `last_backup_at` o `last_backup_error` |
| Automática | Arranque, salir de la app (`CopySync`, al pasar a segundo plano), terminar un entreno (también desde Hoy) o un cardio | `maybeAutoBackup` (1.5.6): solo si los datos cambiaron desde la última copia del móvil (`hasLocalChanges`: su huella frente a `app_meta('backup-fingerprint')`), como mucho cada 10 min salvo al terminar un entreno o un cardio (`force`); nunca en modo pruebas ni encima de una copia que no es la del móvil, en silencio si falla o no está configurada (el motivo queda en la fila «Última copia»). Hasta la 1.5.5, una cada 24 h aunque nada cambiara |
| Copia de otro móvil | Arranque (tras la automática) y cada vuelta a la app, como mucho cada minuto ([CopySync.tsx](src/components/CopySync.tsx)) | `checkNewerCopy` (1.5.6): sin modo pruebas, con GitHub configurado y sin entreno ni cardio en curso, `GET` del `sha`; si no es la copia del móvil ni una ya rechazada (`syncDecision`), la descarga y la abre con la clave guardada. Si mientras tanto el móvil subió o restauró (su `sha` cambió), nada. Si la copia lleva los datos que el móvil tiene, los que subió o restauró por última vez, o los que estaba subiendo cuando se perdió la respuesta (`isOwnCopy`, 1.6.2; nunca en un móvil nuevo o reiniciado), es la suya: guarda su `sha` y su huella, limpia el error de la última copia y no pregunta. Si no, diálogo «Hay una copia más nueva» (`newerCopyMessage`: «La subió otro móvil hoy a las 20:15 y tiene 377 entrenos…»): sin cambios propios, «Ahora no» · «Traer»; con cambios propios, «Ahora no» · «Subir la de este» · «Traer la otra». «Traer» → `restoreFrom` con su `sha` y `emitDataReplaced` (las pantallas enfocadas recargan); «Subir la de este» → `backupToGithub(…, true)`; «Ahora no» → `app_meta('backup-declined-2')` (clave nueva en la 1.6.2: lo rechazado con la 1.6.1 se olvida), no vuelve a preguntar por esa copia. Cifrada con otra contraseña: lo dice y remite a «Restaurar…» |
| Restaurar de GitHub | «Restaurar…» | `downloadFromGithub` (el `sha` y después el texto raw) → igual que importar; al restaurar, ese `sha` pasa a ser la copia del móvil |
| Poner contraseña | `/cifrado` | `setBackupPassword` → PBKDF2-HMAC-SHA256 nativo (600 000 iteraciones, sal de 16 B, mínimo 10 caracteres) → guarda la **clave derivada** (no la contraseña); si GitHub está configurado y no hay modo pruebas, sube una copia cifrada, salvo que la de GitHub no sea la del móvil (un móvil nuevo): entonces no la toca y lo dice |
| Dejar de cifrar | ⋮ de `/cifrado` | Borra la clave guardada |
| Abrir una cifrada | Importar o restaurar | Usa la clave guardada si la sal y las iteraciones coinciden; si no, pide la contraseña («No es esa. Prueba otra vez.»); un móvil sin contraseña adopta la de la copia al restaurar |
| En el ordenador | — | `node scripts/decrypt-backup.mjs copia.json > fuera-del-repo.json` |

**La copia del móvil** (1.5.3, [backupLink.ts](src/domain/backupLink.ts)). `app_meta('backup-sha')` guarda el `sha` (el del blob de git, que da la API de contenidos) de la copia de GitHub que el móvil subió o restauró por última vez, y vacío si sus datos no vienen de ninguna: en el primer arranque (`initDatabase` en [_layout.tsx](src/app/_layout.tsx), cuando `importSeed` carga los catálogos) y al reiniciar los datos (`resetData`). Una subida solo sustituye por su cuenta esa copia, o crea el fichero si no lo hay; ante cualquier otra (un móvil nuevo, un reinicio, otro móvil que subió después) no sube y lo dice. Un móvil que viene de una versión anterior no tiene nada guardado: sigue subiendo si ya había subido (`last_backup_at`) y tiene datos (rutinas, sesiones o pesajes), y desde esa subida lo guarda. Es del móvil y no de los datos: no va en la copia, y restaurar un fichero no lo cambia.

### 5.13 Modo pruebas y datos de prueba

- `settings.dev_mode` (apagado en instalaciones nuevas; restaurar una copia siempre lo apaga).
- **Al instalar un APK nuevo** (`resetIfNewInstallInDevMode`, dentro de `onInit`): compara `Application.getLastUpdateTimeAsync()` con `app_meta('install-stamp')`; si cambió y `dev_mode = 1`, `resetData(SEED)` y `resetNotifications()`. `resetData` conserva `backup_owner`, `backup_repo`, `backup_path`, `last_backup_at` y `dev_mode`, y olvida de qué copia de GitHub venían los datos (`backup-sha` vacío, 1.5.3): el móvil vaciado no sube nada encima de la copia buena hasta restaurarla o hasta que el usuario lo pida (§5.12).
- **Efectos**: etiqueta «Pruebas» en Hoy; sin copias automáticas; poner contraseña no sube copia.
- **Ajustes · Modo pruebas**: interruptor «Borrar los datos al instalar una versión nueva» y «Reiniciar datos ahora» (`resetToSeed` → ⤒). Solo en desarrollo (`__DEV__`, el bundle de release no los incluye): «Cargar datos de prueba (Excel)» (`DEMO_SEED`), «Añadir caminata de prueba» ([demoWalk.ts](src/db/demoWalk.ts)), «Añadir sprints de prueba» ([demoSprints.ts](src/db/demoSprints.ts)) y «Catálogo de componentes».
- Borrar los datos no borra las imágenes de las fotos (§4.7).

### 5.14 Fotos de las sesiones

| Acción | Dónde | Qué pasa |
|---|---|---|
| Hacer una foto | Cámara de la cabecera de la caminata en directo; «Añadir foto» → «Hacer una foto» en el detalle de cardio y en el Resumen | `takePhoto` ([photos.ts](src/services/photos.ts)): permiso de cámara → cámara del sistema (`launchCameraAsync`) → copia reducida → `addPhoto` con `taken_at` = ahora y el sitio (solo en directo) → el original va también a la galería (`Asset.create`). Sin permiso, Snackbar con «Ajustes». |
| Elegir de la galería | «Añadir foto» → «Elegir de la galería» | `pickPhotos`: selector de fotos del sistema (hasta 10, sin permiso de lectura), `exifTakenAt` y `exifPlace` del EXIF; en una caminata `photoPlace` decide su sitio: su GPS si está a menos de 200 m de la ruta, o la hora si la caminata no tuvo pausas (`placeAtTime`). |
| Copia reducida | `keep` | `ImageManipulator.manipulate(uri, { maxWidth: 2160, maxHeight: 2160 })` (Glide aplica la orientación del EXIF) → JPEG 0,85 → `Documents/photos/<ms>-<azar>.jpg`. |
| Ver | Tira de fotos → `/foto/:id` | Una por página, de la misma sesión (`PhotoPager`: pellizcar hasta ×5 sobre los dedos, doble toque ×2,5 o vuelta, arrastrar ampliada; se pasa de foto a su tamaño), con la fecha y «En el mapa de la ruta» si tiene sitio. Las que tienen sitio salen como una cámara en el mapa del detalle y del directo (`RouteMap`). |
| Quitar | ⋮ de `/foto/:id` | `removePhoto`: borra la fila y el fichero (el original de la galería sigue allí). |
| Compartir | `/compartir/…` | Estilo «Foto»: la foto llena la imagen (`cover`) con un degradado arriba y abajo, y textos blancos con sombra; en una caminata, la ruta en blanco en el mismo sitio que en Oscuro. La captura espera a que cargue la foto. |

| Si Android cierra la app | Cámara o galería abiertas | `launching` guarda `app_meta('photo-pending')` (sesión, origen, sitio y hora) y lo borra al volver. Si no vuelve, al arrancar `recoverPendingPhotos` (desde `_layout.tsx`) añade lo de `getPendingResultAsync` o, si Android mató el proceso, la imagen que la cámara escribió en `cache/ImagePicker` después de abrirla (`cameraFileSince`), y abre la sesión con «Foto añadida». |
| Fotos sin sesión | Ajustes → Copia de seguridad | `unusedPhotos`: ficheros de `Documents/photos` sin fila (`photosWithoutSession`); la fila sale solo si hay alguno y «Borrar» (con confirmación) los borra (`deleteUnusedPhotos`). |

### 5.15 Apariencia: tema y color

1. **Al cargar el bundle**, [theme.ts](src/theme.ts) llama a `readThemePreference()` (lectura síncrona de `theme` en el almacén seguro; si no hay nada o no se puede leer, Oscuro y Verde), pone el modo de lo nativo con `Appearance.setColorScheme` (el modo elegido o, con «Sistema», `auto`, 1.6.0), decide el modo con `resolveMode` (con «Sistema», el que dice el móvil al arrancar; `userInterfaceStyle: automatic` en `app.json`) y construye `colors` con `buildColors` ([palette.ts](src/domain/palette.ts)): los neutros del modo, el acento como `primary`, `up` y sus tintes, y con el Azul, «en curso» en turquesa. También `imageColors` (oscura con el acento), `isDark`, `mapBrightness`, `cardOutline` (el borde de las tarjetas, solo en claro) y `navigationTheme` (de `DarkTheme` o `DefaultTheme`).
2. [_layout.tsx](src/app/_layout.tsx), al cargar: `SystemUI.setBackgroundColorAsync(colors.bg)` (la ventana tras las pantallas); la barra de estado, con iconos claros u oscuros según el modo. Monta `SystemModeFollower` (1.6.0): con «Sistema», cada vez que la app vuelve a primer plano espera medio segundo (iOS cambia el modo mientras hace las capturas del selector de apps) y, si el modo del móvil ya no es el del arranque, la app está en una de las cinco pestañas y no hay entreno ni cardio en curso (`shouldFollowSystem`), `restartForSystemMode` guarda la pestaña en `theme-return` y reinicia.
3. Ajustes → «Tema y color» → hoja ([Appearance.tsx](src/components/Appearance.tsx)): la elección vive en el estado de la hoja y la mini vista previa se pinta con `buildColors(elección)` (copias de una fila, una ruta, un segmento y un botón: los componentes de verdad ya tomaron sus colores al arrancar). «Aplicar» → `applyTheme`: guarda `theme` y `theme-return` y llama a `reloadAppAsync()`.
4. El JavaScript arranca otra vez con los colores nuevos; `Bootstrap` ve `theme-return` (`consumeThemeReturn`) y navega a la pantalla guardada (`/ajustes` o la pestaña). Lo nativo no se reinicia: el servicio del GPS, las alarmas y la cuenta atrás siguen; aun así, con un entreno o un cardio en curso la hoja no deja aplicar.

No cambian con el tema: la imagen para compartir (`imageColors`), el icono, la pantalla de arranque, el color de las notificaciones y lo que dibuja el módulo `rest-timer`.

### 5.16 Mapa de calor

1. Mis rutas → «Mapa de calor» → `/mapa-calor`. `usePathHeat` ([pathHeat.ts](src/hooks/pathHeat.ts)) lee `listHeatWalks` (caminatas con GPS terminadas, la última primero) y construye el mapa en dos pasos: `addHeatWalks` con las de los últimos 30 días (la pantalla ya puede pintar «Últimos 30 días») y después las antiguas de 50 en 50, cediendo el hilo entre lotes. El resultado se queda en memoria hasta que haya otra caminata o cambie el día.
2. `addHeatWalks` ([pathHeat.ts](src/domain/pathHeat.ts)): proyecta cada línea a metros planos, la recorre cada 5 m (sin unir pausas ni saltos de más de 60 m), cuenta la caminata una vez en cada celda de 25 m con algún punto a 10 m o menos, y se queda con los tramos que todavía no tienen una línea cerca (rejilla de 5 m, unos 15 m), que son lo que se dibuja.
3. La pantalla pide `heatLines(heat, modo)` (cada tramo cortado donde cambia su nivel y simplificado) y los pasa a `InteractiveMap` como `heat` con su color (`colors.trail*`; una caminata suelta que se apaga, `mix` hacia el gris), ancho y borde; `heatFrame` da el encuadre.
4. Un toque: el WebView busca los caminos en 24 px, ajusta el toque al punto más cercano y lo manda; `heatCellAt` lee su celda y `heatReading` escribe la línea de abajo. Tocar fuera la quita.

### 5.17 Mapas guardados (sin cobertura)

1. `RouteMap` calcula las teselas de su vista (`tilesFor`) y dibuja cada una con `MapTile` ([MapTile.tsx](src/components/MapTile.tsx)).
2. `MapTile` pregunta `isTileKept` ([tileStore.ts](src/services/tileStore.ts): ¿está `Documents/tiles/<zoom>_<x>_<y>.png`?, con la respuesta recordada mientras dure la app). Si está, un `Image` de ese fichero; `refreshIfStale` la vuelve a pedir si tiene más de 30 días (una vez por arranque; si falla, se queda la vieja).
3. Si no está, `fetchTile` → `download`: cola de 4 a la vez, una sola descarga por tesela, `File.downloadFileAsync` de `tile.openstreetmap.org` con el User-Agent a `<nombre>.part` y después `move` a su nombre; al terminar, la tesela se dibuja. Un fallo (sin cobertura) deja 10 s sin pedir nada, y `MapTile` lo reintenta cada 20 s mientras siga en pantalla.
4. Mientras no está, se dibuja lo que diga `tileSubstitute` ([tileStore.ts](src/domain/tileStore.ts)): el trozo de una tesela guardada de hasta 3 niveles menos, ampliado y recortado, o los cuartos guardados del nivel siguiente; sin ninguna, nada (el fondo de la caja del mapa).
5. Cada descarga suma al tamaño de la carpeta; al pasar de 60 MB, `trim` lista la carpeta y borra las más antiguas hasta 48 MB (`tilesToDelete`) y los `.part` olvidados.
6. `onKept` de `RouteMap` dice si todas las teselas de la vista están guardadas: la ficha de una ruta lo enseña bajo el mapa. `onTilesLoaded` (la captura de la imagen para compartir) llega cuando cada tesela se ha dibujado o se sabe que por ahora no lo hará.
7. Ajustes → «Mapas guardados»: `tileStoreBytes` (el tamaño de la carpeta) y `clearTileStore` (la borra entera).

No se descarga nada que no esté en pantalla: lo prohíbe la política de las teselas de OpenStreetMap (PLAN.md §6.8). El mapa a pantalla completa (`InteractiveMap`) no usa este almacén.

### 5.18 Widget de Hoy

1. `refreshTodayWidget` ([todayWidget.ts](src/services/todayWidget.ts)) lee las rutinas con su número de ejercicios, el cardio, los entrenos terminados hoy y el cardio marcado hoy, y `widgetSnapshot` ([todayWidget.ts](src/domain/todayWidget.ts)) hace con ello la foto: los ítems de cada día de la semana (lunes primero, y desde la 1.8.10 lo que toca en la próxima fecha de ese día, `routinesOn`; cada uno con su clave `r3`/`c7`, icono, nombre y detalle), lo hecho con su fecha, los textos y los colores del tema. Va como JSON a `setTodayWidget` del módulo.
2. La llaman `rescheduleDailyReminders` (al arrancar y con cada cambio de rutinas, días o cardio) y el cargador de Hoy (cada vez que la pestaña se enfoca: lo recién hecho). Donde el módulo no tiene `setTodayWidget` (`hasTodayWidget`) no hace nada. Los pasos 3 a 5 son los de Android; los de iOS, el 6.
3. `TodayWidget.save` ([TodayWidget.kt](modules/rest-timer/android/src/main/java/expo/modules/resttimer/TodayWidget.kt)) la guarda en `SharedPreferences` (`entreno_today_widget`) y, solo si cambió, redibuja los widgets colocados.
4. `TodayWidget.draw` monta las `RemoteViews`. Desde la 1.7.2 elige uno de tres layouts por el tamaño que da el lanzador (`OPTION_APPWIDGET_*`, en dp): `widget_today_large.xml` (230 o más de alto y 200 de ancho: la fecha, la lista y «Próximos días»), `widget_today_medium.xml` (si no, 290 o más de ancho: la fecha a la izquierda, una raya y la lista) y `widget_today_small.xml` (el resto: el día arriba y lo de hoy abajo; una sola cosa, en grande). `plan` decide con las alturas de los layouts y el tamaño de letra del sistema si las filas van con el detalle debajo (`widget_today_row_detailed.xml`) o en una línea (`widget_today_row.xml`), cuántas caben (si no todas, «+N más») y cuántos de los seis días siguientes (`widget_today_day.xml`). Cada icono va sobre un disco (dos `ImageView`: el disco, con el acento al 16 %, y el icono); hecho, el disco entero y un ✓. Los colores son los de la foto, con `setColorFilter`; el brillo de arriba, una imagen con degradado teñida del color del texto. Lo hecho solo cuenta si su fecha es la de hoy. El toque abre la app (intent de lanzamiento).
5. Sin la app: Android llama a `onUpdate` cada 30 minutos (`updatePeriodMillis`), que vuelve a dibujar con la foto guardada; así cambia de día. También al cambiar el widget de tamaño.
6. **En el iPhone** (1.7.1; visto por el usuario en su iPhone el 2026-12-05): `setTodayWidget` del módulo ([RestTimerModule.swift](modules/rest-timer/ios/RestTimerModule.swift)) escribe la foto en `today-widget.json` dentro de la carpeta del App Group y, si cambió, `WidgetCenter.reloadTimelines`. `TodayWidgetStore` ([en la app](modules/rest-timer/ios/TodayWidgetStore.swift) y [en la extensión](targets/live/TodayWidgetStore.swift), el mismo fichero dos veces) encuentra esa carpeta: lee del `embedded.mobileprovision` de su bundle el grupo que empieza por `group.com.fabgs.entreno.widget` (SideStore le añade el identificador del equipo) y, si no hay, prueba con ese nombre tal cual. `TodayWidget` ([TodayWidget.swift](targets/live/TodayWidget.swift), en el `WidgetBundle` de la Actividad en directo) hace una línea de tiempo con una entrada para ahora y una por cada una de las seis medianoches siguientes (`.atEnd`: al acabarse, iOS pide otra), todas con la misma foto; la vista (`TodayWidgetContent`, 1.7.2: el mismo diseño que en Android, un aspecto por tamaño) elige el día de la semana de su entrada, marca lo hecho solo si su fecha es la de la entrada, y en cada tamaño prueba sus composiciones de la más completa a la más escueta y dibuja la primera que cabe (`ViewThatFits`). Está separada de `TodayWidgetView` (que le pone el fondo del contenedor) para que `scripts/render_widget.swift` la dibuje en un Mac. Con la pantalla de inicio tintada o traslúcida (1.8.8), `TodayWidgetView` lee `widgetRenderingMode` y le pasa `flat`: iOS pinta cada forma de un solo color según su opacidad, así que lo hecho lleva el ✓ sobre el disco tenue en vez de sobre el disco lleno, donde no se veía. Sin carpeta compartida o sin foto, el widget dice cuál de las dos cosas falta.

---

## 6. Segundo plano y nativo

### 6.1 Qué sigue funcionando sin la app delante

| Mecanismo | Código | Para qué | ¿Sobrevive a matar la app? |
|---|---|---|---|
| Tarea `entreno-gps` (`expo-task-manager`) + servicio de `expo-location` | [gpsTracker.ts](src/services/gpsTracker.ts) | Puntos de caminatas (3 s) y sprints (1 s); el detector de la ruta seguida y su aviso inmediato (1.4.9); en unos sprints, cada lote trae además los puntos del chip (1.5.2) | Sí: el servicio sigue y la tarea corre en un contexto JS sin pantalla |
| `SprintGnss`: oyente de `LocationManager.GPS_PROVIDER` en su hilo (`HandlerThread`) | [SprintGnss.kt](modules/rest-timer/android/src/main/java/expo/modules/resttimer/SprintGnss.kt) | Los puntos del chip durante los sprints, sin el filtro de la ubicación fusionada; en memoria hasta que el JS se los lleva (1.5.2) | No: vive lo que el proceso (que el servicio de expo-location mantiene vivo y con ubicación con la pantalla bloqueada). En un proceso nuevo lo arranca la tarea `entreno-gps` con su siguiente lote; lo que no se había recogido se pierde |
| Alarma `rest-<sesión>` (`DATE`, `alarmClock`) | [restTimer.ts](src/services/restTimer.ts) | Fin del descanso | Sí (`AlarmManager`) |
| Alarmas `cardio-<sesión>-<n>` / `-end` | [cardioTimer.ts](src/services/cardioTimer.ts) | Cambios de fase | Sí |
| Avisos `daily-1` … `daily-7` (`WEEKLY`; `DATE` el día que cambia por algo aplazado, 1.8.10) | [dailyReminder.ts](src/services/dailyReminder.ts) | Recordatorio diario | Sí (programados por el sistema) |
| Widget de Hoy: `TodayWidgetProvider` (`AppWidgetProvider`, `updatePeriodMillis` de 30 min) | [TodayWidget.kt](modules/rest-timer/android/src/main/java/expo/modules/resttimer/TodayWidget.kt) | La rutina y el cardio de hoy en la pantalla de inicio (1.7.0, §5.18) | Sí: lo dibuja el sistema con la foto guardada en `SharedPreferences` |
| `RestTimerService` (servicio en primer plano `specialUse`) | [RestTimerService.kt](modules/rest-timer/android/src/main/java/expo/modules/resttimer/RestTimerService.kt) | Cuenta atrás en bloqueo, «Entreno en curso», burbuja | No: muere con el proceso |
| `SprintBeep`: hilo en el proceso + `setAlarmClock` de respaldo + `SprintBeepReceiver` | [SprintBeep.kt](modules/rest-timer/android/src/main/java/expo/modules/resttimer/SprintBeep.kt) | Pitido de salida | El respaldo sí: la alarma 2 s antes levanta el proceso |

### 6.2 Canales de notificación

Los canales de Android son inmutables: cambiar sonido o importancia exige un id nuevo (y `prebuild --clean`).

| Canal | Lo crea | Importancia | Sonido | Uso |
|---|---|---|---|---|
| `rest-timer-v1` | `ensureChannels` (JS) | MAX, uso de alarma, vibración, público | `rest_end.wav` | Fin del descanso y alarmas de Fases |
| `daily-reminder-v1` | `ensureChannels` (JS) | HIGH, público | Por defecto | Recordatorio diario |
| `route-off-v1` | `ensureChannels` (JS) | HIGH, vibración [0, 600, 300, 600], público | Por defecto | «Te has salido de la ruta» y su recordatorio (1.4.9) |
| `route-back-v1` | `ensureChannels` (JS) | DEFAULT, vibración [0, 150], público | Ninguno | «De vuelta en la ruta» (sustituye a la anterior: mismo identificador) |
| `rest-countdown-v1` | `RestTimerService` | DEFAULT, sin vibración | Ninguno | Cuenta atrás (descanso, Fases, sprints) |
| `activity-ongoing-v1` | `RestTimerService` | DEFAULT, sin vibración | Ninguno | «Entreno en curso» |
| (de expo-location) | `startLocationUpdatesAsync` | — | — | «Grabando la ruta» / «Sprints» |
| `sprint-go-v1` | — | — | — | Antiguo pitido por notificación; `ensureChannels` lo borra |

`resetNotifications()` (reiniciar o restaurar datos) para el servicio nativo y el pitido, cancela todo lo programado y retira lo mostrado.

### 6.3 Módulo `rest-timer`

API en [modules/rest-timer/index.ts](modules/rest-timer/index.ts) (`requireOptionalNativeModule`: en Jest o sin el módulo, las llamadas no hacen nada; **todas** las funciones son opcionales, para JS más nuevo que el APK y para iOS).

**En iOS** (1.5.5, [RestTimerModule.swift](modules/rest-timer/ios/RestTimerModule.swift), `apple` en `expo-module.config.json`) el módulo tiene `pbkdf2Sha256` (CommonCrypto, `CCKeyDerivationPBKDF`, el mismo resultado que `Pbkdf2.kt` y Node): sin él no se abre una copia cifrada. Y desde la 1.5.7, la **Actividad en directo** ([LiveActivities.swift](modules/rest-timer/ios/LiveActivities.swift), ActivityKit) detrás de las funciones de la tabla: `start` pone una cuenta atrás (con `staleDate` en su final: acabada, la vista enseña «0:00» en verde), `stop` vuelve a lo de debajo o la quita, `startOngoing` deja «Entreno en curso» debajo de la cuenta atrás que haya, `startSprintRunning`/`stopSprintRunning` el sprint corriendo, `showCardioActivity` la caminata y `stopOngoing`/`endLiveActivities` la quitan. La vista ([EntrenoLiveActivity.swift](targets/live/EntrenoLiveActivity.swift)) mide el reloj con una plantilla invisible de lo que va a enseñar («8:88», «88:88» u «8:88:88», `SizedTimer`, 1.6.0): el reloj de iOS ocupa todo el ancho que se le deja y cortaba el título. Una sola Actividad a la vez; solo se puede crear con la app delante (al hacer una serie o iniciar una caminata) y se actualiza desde segundo plano. La vista es una extensión de widget ([targets/live](targets/live/EntrenoLiveActivity.swift), SwiftUI: pantalla de bloqueo y Dynamic Island compacta, mínima y desplegada), que añade `@bacons/apple-targets` en el `prebuild`; `EntrenoActivityAttributes` está en los dos lados, igual campo por campo. Desde la 1.7.1, `setTodayWidget` deja la foto del **widget de Hoy** en el App Group y la misma extensión lo dibuja (§5.18, paso 6). El resto de la tabla es de Android: en iOS no hay burbuja, pitido de salida, GPS del chip ni botones de volumen; las llamadas no hacen nada y `ANDROID_ALARM_SETTINGS` ([notifications.ts](src/services/notifications.ts)) quita en Ajustes la burbuja, las alarmas exactas y la batería, y en el descanso el aviso de la burbuja. Desde la 1.8.8, también **el pitido de los sprints** ([SprintBeep.swift](modules/rest-timer/ios/SprintBeep.swift)), detrás de `scheduleSprintBeep` y `cancelSprintBeep`: un `AVAudioEngine` que arranca al fijar la salida y un `AVAudioPlayerNode` con el tono (2 kHz, 250 ms) programado en hora de audio (`AVAudioTime(hostTime:)`, menos `outputLatency`), más una vibración; sesión `.playback` con `.mixWithOthers`, y `audio` en `UIBackgroundModes` (`app.json`) para que suene con el móvil bloqueado. Cancelar no corta un pitido que ya suena; un cambio de salida (auriculares) lo programa otra vez. Sin respaldo si iOS cierra la app. El chip del GPS y los botones de volumen siguen siendo solo de Android.

| Función JS | Kotlin | Qué hace | La llama |
|---|---|---|---|
| `startRestCountdown(endsAt, title, body, overlay)` | `RestTimerService.start` | Cuenta atrás hasta `endsAt` en la notificación del servicio (y burbuja si `overlay`) | `restTimer`, `cardioTimer`, `sprintSession` |
| `stopRestCountdown()` | `RestTimerService.stop` | Quita la cuenta atrás; vuelve a la actividad en curso o para el servicio | ídem, `notifications` |
| `startOngoing(startedAt, title, body)` | `RestTimerService.startOngoing` | Notificación fija con crono hacia arriba; llamarla otra vez actualiza el texto | `workoutInProgress` |
| `stopOngoing()` | `RestTimerService.stopOngoing` | Quita la actividad en curso | `workoutInProgress`, `notifications` |
| `scheduleSprintBeep(goAt)` | `SprintBeep.schedule` | Pitido a `goAt`: a menos de 60 s, un hilo con prioridad de audio y *wake lock* espera, abre la salida con silencio 0,8 s antes y toca 2 kHz × 250 ms (`AudioTrack` estático, uso alarma) y vibra; mide la latencia real (`AudioTimestamp`, `logcat` `[sprint] pitido N ms`) y la aprende; alarma de respaldo 2 s antes. Idempotente | `sprintSession` |
| `cancelSprintBeep()` | `SprintBeep.cancel` | Anula la salida armada y su alarma | `sprintSession`, `notifications` |
| `setShowWhenLocked(on)` | `Activity.setShowWhenLocked` | La pantalla de sprints sobre el bloqueo | `sprintSession` |
| `startSprintRunning(startAt, title, body, minMs)` | `RestTimerService.startSprintRunning` + `SprintStop.arm` | El sprint que sale en `startAt` (ahora, o cuando acabe la cuenta atrás hasta su pitido): notificación con el crono hacia arriba y la acción «Parar», en lugar de la actividad en curso; desde la salida, los botones de volumen lo paran. Una pulsación antes de `minMs` se ignora | `sprintSession` |
| `stopSprintRunning()` | `RestTimerService.stopSprintRunning` + `SprintStop.disarm` | Quita esa notificación y suelta los botones de volumen | `sprintSession` |
| `takeSprintStop()` | `SprintStop.take` | La parada pulsada y aún no aplicada (`{at, source}`), una sola vez | `sprintSession` |
| `onSprintButtonStop(listener)` | evento `onSprintStop` | Avisa de una parada con un botón mientras el JS está vivo | `SprintLive` |
| `startSprintGnss()` | `SprintGnss.start` | Empieza a escuchar el GPS del chip (`GPS_PROVIDER`, sin tiempo ni distancia mínimos: cada punto que calcula, uno por segundo en casi todos los móviles) y a guardar los puntos en memoria (los últimos 5400, hora y media). `false` sin el módulo, sin permiso de ubicación precisa o sin GPS; idempotente (1.5.2) | `gpsTracker` |
| `stopSprintGnss()` | `SprintGnss.stop` | Deja de escuchar y tira lo guardado | `gpsTracker` |
| `takeSprintGnss()` | `SprintGnss.take` | Los puntos guardados desde la última llamada, el más antiguo primero y cada uno una sola vez: `{t, lat, lon, accuracy, speed, speedAccuracy, clockLagMs}`, con `t` en el reloj de los toques (la hora del punto por su tiempo desde el arranque, así un reloj del sistema desviado del GPS no desplaza el sprint). `null` si no está escuchando | `gpsTracker` |
| `pbkdf2Sha256(password, salt, iterations)` | `Pbkdf2.sha256` (`AsyncFunction`) | Clave de las copias, fuera del hilo de JS | `services/backupCipher` |
| `setTodayWidget(snapshot)` | `TodayWidget.save` | Guarda la foto del widget de Hoy (JSON) y lo redibuja si cambió; `false` donde no hay widget (un APK o un `.ipa` anterior) (1.7.0; en iOS, 1.7.1: `TodayWidgetStore.write`) | `services/todayWidget` |
| `canDrawOverlays()` | `Settings.canDrawOverlays` | Permiso de la burbuja | `restTimer`, `notifications` |
| `isIgnoringBatteryOptimizations()` | `PowerManager` | Si la app está fuera de la optimización de batería (`null` si no se sabe) | `notifications` |

`OnActivityEntersForeground/Background` le dice al servicio si la app está delante (la burbuja solo sale detrás).

`RestTimerPackage` (1.5.0) es un `Package` de Expo, que el autolinking encuentra por su nombre: registra un `ReactActivityHandler` cuyos `onKeyDown`/`onKeyUp` reciben las teclas de la actividad. Mientras `SprintStop.capturing()` (hay un sprint corriendo), consume las de volumen y registra la parada con la hora del evento; el resto del tiempo no las toca. No hace falta parchear `MainActivity` ni un plugin de configuración.

`SprintGnss` (1.5.2) no declara permisos ni servicio propios: usa el permiso de ubicación precisa que ya pidió expo-location y sigue recibiendo puntos con la pantalla bloqueada porque el servicio en primer plano «Sprints» mantiene vivo el proceso. En `logcat` deja `[sprint] gnss en marcha`, `[sprint] gnss primer punto: ±N m, reloj N ms` y `[sprint] gnss parado`.

### 6.4 Permisos

| Permiso | De dónde | Para qué |
|---|---|---|
| `POST_NOTIFICATIONS` | app.json | Avisos (se pide al arrancar) |
| `USE_EXACT_ALARM`, `SCHEDULE_EXACT_ALARM` | app.json | Alarmas exactas (`alarmClock`) |
| `RECEIVE_BOOT_COMPLETED` | app.json | Reponer avisos tras reiniciar |
| `VIBRATE`, `WAKE_LOCK` | app.json y módulo | Vibración; pitido con la pantalla apagada |
| `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` | app.json | Botón de Ajustes para quitar la optimización |
| `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_SPECIAL_USE` | módulo `rest-timer` | `RestTimerService` |
| `SYSTEM_ALERT_WINDOW` | módulo | Burbuja flotante |
| `POST_PROMOTED_NOTIFICATIONS` | módulo | *Live Update* en Android 16 |
| Ubicación en primer plano (precisa) | plugin de `expo-location` (`isAndroidForegroundServiceEnabled: true`, `isAndroidBackgroundLocationEnabled: false`) | GPS con servicio en primer plano; no se pide «Permitir siempre». El oyente del chip de los sprints (1.5.2) usa este mismo permiso: no añade ninguno |
| Añadir fotos | `expo-media-library` | «Guardar» de la imagen para compartir y copia en la galería de las fotos hechas con la cámara |
| `CAMERA` | `expo-image-picker` (plugin con `microphonePermission: false`, que quita `RECORD_AUDIO`) | «Hacer una foto»; se pide al usarla |
| Ninguno para elegir fotos | selector de fotos del sistema (`PickVisualMedia`) | «Elegir de la galería» |

---

## 7. Cómo mantener este documento

Actualízalo **en el mismo commit** que el cambio de código, y la cabecera (versión, `versionCode`, esquema, fecha y commit) al publicar una versión.

| Si cambias… | Actualiza |
|---|---|
| Una pantalla nueva o una ruta | §2.1 (fila), §2.2 (ficha con «Llega desde» y «Lleva a»), §3.1 y el mapa de su zona. Comprueba que tiene `Stack.Screen` en [_layout.tsx](src/app/_layout.tsx). |
| Una navegación (botón, fila, menú ⋮, `replace`, notificación) | Las fichas de las dos pantallas en §2.2 y la arista del mapa de §3; si es externa, §3.6. |
| Una tabla, columna o migración | §4.2 (diagrama), §4.3, §4.4 (fila nueva); si cambia la copia, `BACKUP_TABLES` y la tabla de arreglos de §4.7. |
| Un flujo, servicio o repositorio | §5 y el inventario de §1.6. |
| Una notificación, canal, alarma, tarea o función nativa | §6 (y §3.6 si se puede tocar). |
| Una regla entre capas | §1.3. |
| Un color, un acento o algo que dependa del modo | [palette.ts](src/domain/palette.ts) (y sus tests de contraste), §5.15 y PLAN.md §12. Nunca un color escrito en una pantalla. |

Para comprobar la navegación contra el código:

```bash
grep -rnE "router\.(push|navigate|replace|back)|<Redirect|pathname:|data: \{ url" src
grep -n "Stack.Screen" src/app/_layout.tsx
```

PLAN.md sigue siendo la fuente de verdad de **requisitos y decisiones**; este documento describe **cómo está hecho**. Si al actualizarlo encuentras que el código contradice al plan, apúntalo en PLAN.md o corrige el código, no solo aquí.
