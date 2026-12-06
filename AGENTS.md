# Guía para agentes

1. **Antes de tocar nada, lee de [PLAN.md](PLAN.md) el índice, §1–2 y la fase en curso de §13, y entera cada sección que vayas a tocar.** Es la fuente de verdad de requisitos, modelo de datos, reglas de progresión y hoja de ruta. Lo terminado (fases terminadas y registro de cambios) está en [docs/historial.md](docs/historial.md), las pruebas en [docs/pruebas.md](docs/pruebas.md) y las ideas futuras en [docs/ideas.md](docs/ideas.md): léelos cuando haga falta.
2. Trabaja **por fases** (PLAN.md §13), en orden. Al terminar una tarea, marca su casilla; al terminar una fase, muévela a [docs/historial.md](docs/historial.md) («Fases terminadas») y añade allí su línea al registro de cambios.
3. Si cambias una decisión del plan, actualiza PLAN.md en el mismo commit explicando el motivo.
4. **[ARCHITECTURE.md](ARCHITECTURE.md) describe lo que hace el código**: capas, cada pantalla con desde dónde se llega y a dónde lleva, mapas de navegación, base de datos, flujos y segundo plano. Si añades o cambias una pantalla, una navegación, una tabla o migración, un flujo o algo nativo, actualízalo en el mismo commit (su §7 dice qué tocar) junto con su cabecera de versión.

## Convenciones

- **UI en español (es-ES)**; código, identificadores y nombres de ficheros en inglés (salvo las rutas de expo-router, que son en español como en el plan).
- TypeScript estricto. Nada de `any` sin justificar.
- La lógica de negocio va en `src/domain/` como **TS puro** (sin React Native ni Expo) y **siempre con tests**. Los casos de PLAN.md §4, §5 y §6.2 son obligatorios.
- Las pantallas acceden a datos solo a través de `src/db/repositories/`; las notificaciones solo desde `src/services/` (la única excepción es `src/app/_layout.tsx`, que escucha el toque en una notificación para abrir su ruta).
- Unidades: peso en **kg**; fechas locales `YYYY-MM-DD`; instantes en epoch ms; día de la semana **ISO 1 = lunes … 7 = domingo** (convertir a la convención de expo-notifications solo en `src/services`).
- Cualquier cambio en rutinas, slots, días o cardio debe llamar a `rescheduleDailyReminders()`.
- Usa **dev build** (`expo-dev-client`), no Expo Go.
- Comentarios escasos: solo donde el porqué no sea obvio.

## Expo cambia en cada SDK: no te fíes de la memoria

El proyecto usa **Expo SDK 58** (React Native 0.88, TypeScript 6). Antes de tocar una API de Expo, React Native o EAS, mira la versión en `package.json` y consulta la documentación de esa versión (`https://docs.expo.dev/versions/v58.0.0/`, índice en `https://docs.expo.dev/llms.txt`) o los `.d.ts` en `node_modules`. Detalles ya verificados:

- Pestañas JS: `import { Tabs } from 'expo-router/js-tabs'` (el `Tabs` de `expo-router` está deprecado).
- Notificaciones: `setNotificationHandler` usa `shouldShowBanner`/`shouldShowList`; los triggers llevan `type: SchedulableTriggerInputTypes.X` y `channelId`; `WEEKLY` usa 1 = domingo; `DATE` acepta `delivery: 'alarmClock'`.
- TypeScript 6 no carga tipos globales por defecto: están declarados en `tsconfig.json` (`types: ["jest", "node"]`).
- Instala dependencias con `npx expo install <paquete>` (resuelve versiones compatibles con el SDK).

## Compilar y probar

```bash
npx expo prebuild --platform android        # genera android/ (no se versiona)
cd android && ./gradlew assembleRelease     # APK en android/app/build/outputs/apk/release/
python scripts/sign_release.py              # (desde la raíz) firma con la clave propia y la rotación
npx expo run:android                         # build de desarrollo + Metro, con móvil o emulador conectado
```

Necesitas `ANDROID_HOME` apuntando al SDK de Android (en este equipo: `%LOCALAPPDATA%\Android\Sdk`) y JDK 17. Tras cambiar `app.json` o añadir un módulo nativo, vuelve a ejecutar `prebuild`. Ningún proceso debe tener como directorio de trabajo una carpeta dentro de `android/` al hacer `prebuild`: en Windows falla con `EBUSY` a mitad de borrar `android/`. El culpable típico es el **servidor de adb**, que hereda la carpeta desde la que se lanzó el primer comando `adb`: ejecuta `adb` siempre desde la raíz del proyecto y, si pasa, `adb kill-server` y repite `npx expo prebuild --platform android --clean`.

**Firma** (desde la 1.4.4): los APK de release se firman con la clave propia de la app, que vive fuera del repo (`~/.gradle/gradle.properties`, `ENTRENO_UPLOAD_*`, y el `.jks` que dice; copia de los dos en el gestor de contraseñas del usuario: si se pierden, no hay más actualizaciones). Después de `assembleRelease`, **siempre** `python scripts/sign_release.py`: añade la prueba de rotación (`signing/entreno-rotation.lineage`) para que los móviles con una versión firmada con la clave vieja (la de depuración de la plantilla de React Native, pública, hasta la 1.4.3) la acepten como actualización sin perder datos. `plugins/withReleaseSigning.js` mete la firma en `build.gradle` en cada `prebuild`; sin las propiedades, el release sigue con la clave de depuración. Un dev build (clave vieja) no se instala encima de un release con la nueva: desinstala antes en el emulador.

**Memoria**: si la compilación C++ falla con `clang++: error: clang frontend command failed due to signal` en muchos ficheros a la vez, es falta de RAM (cada arquitectura lanza un `clang` por núcleo). Cierra el emulador y Metro, `./gradlew --stop`, y compila con `--max-workers=2`. Para el APK basta `-PreactNativeArchitectures=arm64-v8a,x86_64` (el móvil y el emulador). Para probar algo de JS en el emulador sin perder sus datos se compila solo `x86_64`, y ese `app-release.apk` no se instala en un móvil («no es compatible con tu teléfono»): el que se reparte es la copia con su versión en Descargas (`Entreno-1.4.4.apk`).

**Sonidos**: el fin del descanso es `assets/sounds/rest_end.wav`, en su canal de notificaciones. El pitido de salida de los sprints no es una notificación: lo genera y lo toca el módulo nativo (`modules/rest-timer/.../SprintBeep.kt`, 2 kHz y 250 ms), y en `logcat` deja `[sprint] pitido N ms` con cuándo sonó de verdad. Los canales de Android son inmutables: un sonido distinto pide un id de canal nuevo y `prebuild --clean`. En el emulador, `python scripts/simulate_sprint.py --wait 5` simula un sprint con `adb emu geo fix` (sin velocidad Doppler sale «≈»; con `--doppler` la manda en cada punto y el sprint cuenta como bien medido), y `python scripts/simulate_walk.py --shape loop --speed 8` una caminata de 1,4 km en 3 min (también `--reverse`, `--detour 150`, `--stop`, un GPX y `--print`), para Mis rutas.

**GPS de los sprints** (1.5.2): los sprints no se miden con la ubicación de expo-location (la «fusionada» de Google alisa un sprint: velocidad en ~2 m/s y posiciones 2–3 s tarde), sino con los puntos del chip, que lee el módulo nativo (`modules/rest-timer/.../SprintGnss.kt`, `GPS_PROVIDER`) y deja en `logcat` `[sprint] gnss en marcha` y `[sprint] gnss primer punto`. En el emulador, `adb emu geo fix` alimenta ese mismo proveedor, así que `simulate_sprint.py --doppler` sigue dando sprints bien medidos. Cualquier cifra del GPS de un sprint de verdad se comprueba con los `lap_fixes` de la copia del usuario (traen las dos fuentes), no con el emulador.

**Datos cifrados**: la base de datos va cifrada con SQLCipher (clave en el Keystore del dispositivo), así que copiarla del emulador con `run-as` ya no sirve para leerla con `sqlite3`. Los datos del usuario se leen de su copia de GitHub; si está cifrada, `node scripts/decrypt-backup.mjs copia.json > fuera-del-repo.json` con la contraseña que él te dé. Nunca guardes el resultado dentro del repo.

**Iconos**: los PNG de `assets/images/` (lanzador, adaptativo, monocromo, splash, favicon y `notification-icon.png`) salen de `python scripts/generate_icons.py` (sin dependencias). Para cambiarlos, edita el script, regenéralos y haz `prebuild --clean`. Los iconos del widget de Hoy (`modules/rest-timer/android/src/main/res/drawable/ic_widget_*.xml`) son contornos de la fuente de iconos de la app: `python scripts/generate_widget_icons.py` (este sí pide `fonttools`); un icono nuevo se añade allí y en `ICONS` de `TodayWidget.kt`.

**Rutas largas en Windows**: aunque `LongPathsEnabled = 1`, el `ninja.exe` 1.10.2 del CMake 3.22.1 del SDK no es *long-path aware* y la compilación C++ falla con `ninja: error: mkdir(CMakeFiles/rnscreens.dir/C_/Users/...): No such file or directory`. Un `subst` no sirve (el autolinking de Expo resuelve la ruta real). Soluciones: sustituir `%LOCALAPPDATA%\Android\Sdk\cmake\3.22.1\bin\ninja.exe` por ninja ≥ 1.12 (oficial, guardando copia del original), o compilar en la nube con EAS Build. **En este equipo ya está sustituido por ninja 1.12.1** (el original quedó como `ninja-1.10.2.exe.bak` junto a él). Tras un fallo así, borra las carpetas `.cxx` de `node_modules/*/android/` antes de reintentar.

**iPhone** (desde la 1.5.5; no hay Mac). [.github/workflows/ios.yml](.github/workflows/ios.yml) compila en `macos-26` (estándar: gratis en un repo público; las etiquetas `-large`/`-xlarge` se cobran) con Xcode 26.6 (el SDK 58 pide 26.4 o más): `npm ci`, `expo prebuild --platform ios`, `pod install` y `xcodebuild archive` con `CODE_SIGNING_ALLOWED=NO`, y deja `Entreno-<versión>.ipa` como artefacto de 2 días. Se lanza con una etiqueta `ios-*` (`git tag ios-1.5.5-b && git push origin ios-1.5.5-b`) o desde Actions → iOS → Run workflow. Aquí no hay `gh`: el estado de la ejecución y los errores (anotaciones del paso «Errores») se leen sin autenticar con `python scripts/ios_runs.py` (60 peticiones por hora). `curl` falla en este equipo por la comprobación de revocación del antivirus: `--ssl-no-revoke`. La firma la pone SideStore en el iPhone con un Apple ID gratuito (pasos en el [README](README.md)), así que nada que esa cuenta no firme: ni push (`enableRemoteNotifications: false` en expo-notifications), ni App Groups ni iCloud; cada extensión (una Actividad en directo) gasta uno de los 10 App IDs por semana. En iOS, `rest-timer` tiene `pbkdf2Sha256` (`modules/rest-timer/ios/`, CommonCrypto) y, desde la 1.5.7, la **Actividad en directo** con ActivityKit (`LiveActivities.swift`) detrás de las mismas funciones que en Android dibujan la notificación fija (`start`, `stop`, `startOngoing`…) más `showCardioActivity`; en JS todas sus funciones son opcionales. Su vista es una extensión de widget en `targets/live/` (SwiftUI), que añade al proyecto `@bacons/apple-targets` en el `prebuild` (sin App Group ni permisos: la firma gratuita no los admite). `EntrenoActivityAttributes` está **dos veces**, en `modules/rest-timer/ios/` y en `targets/live/`, campo por campo igual (ActivityKit las empareja por nombre): cámbialas a la vez. Desde la 1.7.1, el **widget de Hoy** (`targets/live/TodayWidget.swift`) lee lo que la app le deja en un App Group: `TodayWidgetStore.swift` también está dos veces, idéntico, y el paso «Declarar el App Group» de `ios.yml` firma la app y la extensión «ad hoc» con `signing/ios-app-group.entitlements`, porque SideStore solo registra y firma los permisos que la app ya declara en su firma; con la cuenta gratuita, el App Group funciona (visto el 2026-12-05) (cualquier otro permiso que haga falta va en ese fichero, no en `app.json`: la compilación no se firma). En Windows, `expo prebuild --platform ios` no genera nada: la extensión solo se comprueba en GitHub (el paso «Comprobar el .ipa» dice si va dentro). **Al añadir dependencias**, regenera el lock también con npm 10 (`npx npm@10 install --package-lock-only --ignore-scripts`): el npm 11 de este equipo deja fuera dependencias pares que el npm 10 de Node 22 en GitHub exige, y `npm ci` falla allí (pasó con la 1.5.7). **El diseño del widget sí se ve sin iPhone** (1.7.2): al subir una rama `preview/*`, [widget-preview.yml](.github/workflows/widget-preview.yml) compila `targets/live/TodayWidget.swift` con `scripts/render_widget.swift` en un Mac de GitHub (medio minuto), lo dibuja con planes inventados en los tres tamaños y deja los PNG en la rama `ci-previews` (`git fetch origin ci-previews`, `git show origin/ci-previews:1-uno.png > …`; su estado, `python scripts/ios_runs.py widget-preview.yml`). Es SwiftUI de macOS con el tamaño de un iPhone 16: vale para la composición, no para lo que hace iOS con el widget (los modos tintado y transparente). No hay simulador ni manera de probar iOS desde aquí: lo de iOS no está probado hasta que el usuario lo instala, y hay que decirlo.

## Antes de dar algo por terminado

```bash
npm run typecheck && npm run lint && npm test
```

Lo mismo corre en GitHub en cada push a una rama ([tests.yml](.github/workflows/tests.yml), en Linux y con `npm ci`, así que también ve un lock que al npm 10 no le vale y un import con las mayúsculas cambiadas) y antes de compilar el `.ipa` (`ios.yml` lo llama: si falla, no se compila). **No sustituye a pasarlo aquí antes del commit**: allí el fallo llega con el commit ya subido. Su estado y sus errores, con `python scripts/ios_runs.py tests.yml`. Con el emulador abierto, donde Jest molesta, se puede subir una rama y dejarle los tests a GitHub.

Lo que dependa de notificaciones, segundo plano o permisos **no está terminado hasta probarlo en un Android real** (checklist de [docs/pruebas.md](docs/pruebas.md)). Si no puedes probarlo, dilo explícitamente.

## Repo público: privacidad

No subas nunca el Excel, copias de seguridad (`*.json` exportados), tokens, APKs ni datos personales (fecha de nacimiento, etc.). Revisa `git status` antes de cada commit.

**Licencia**: el proyecto es AGPL-3.0-or-later ([LICENSE](LICENSE), [NOTICE](NOTICE)). No copies código ni recursos de otros proyectos sin comprobar que su licencia es compatible, y antes de añadir una dependencia mira la suya (MIT, Apache-2.0, BSD, ISC… sí; «no comercial» o propietaria, no).

## Commits

Conventional commits, mensaje en español: `feat(entreno): descanso con notificación programada`, `fix(dieta): ...`, `docs(plan): ...`.
