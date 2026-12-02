# Progreso — Mi Calendario

_Última actualización: 2 de diciembre de 2026 (cierre de la sesión 3)_

**Dónde lo dejamos (2 dic 2026, noche):** Fases 0-3 hechas y **PUBLICADA en GitHub Pages**: https://elpeca.github.io/mi-calendario/ (repo público https://github.com/elPeca/mi-calendario, rama `main`; `.github/workflows/publicar.yml` construye, pasa los tests y publica solo en cada `git push`). El usuario **la instaló en la pantalla de inicio del iPhone** y el icono sale bien (calendario con «MI CALENDARIO», generado por script, sin dependencias). El usuario **confirmó que funciona sin internet** y ya **importó su calendario de Shifter** en la app instalada. **Sesión 5: copia de seguridad** (botón «Copia»): archivo `.micalendario` (JSON con fotos en base64 y ajustes) guardado con la hoja de compartir del móvil (Archivos/Drive/OneDrive; sin cuentas ni claves, no se integra Drive/OneDrive directo porque exige registro OAuth); restaurar = añadir como calendarios nuevos o reemplazar todo (siempre con copia interna antes). Código: `src/formats/backup/copia.ts` (+tests), `src/storage/copiaSeguridad.ts`, `src/ui/HojaCopia.tsx`. Falta que el usuario la pruebe en el iPhone (guardar en Archivos/Drive y restaurar). Git: identidad local genérica (`Mi Calendario <noreply@users.noreply.github.com>`), sin datos personales en el repo; `git push` abre el inicio de sesión del navegador (Git Credential Manager) y debe lanzarse desde la terminal del usuario, no desde la herramienta Bash. Para actualizar la app: commit + `git push` y esperar el ✓ verde en Actions (la app se actualiza sola al reabrirla con internet). Tests: 85 pasan. **DECISIÓN: sin recordatorios ni alarmas** (el usuario los descarta: una PWA no puede avisar de forma fiable con la app cerrada; solo reconsiderar si hay una vía fiable y gratuita). Barra: calendario, Buscar, Turnos, Varios, Estadísticas. **Exportar** (Ajustes → «Exportar (PDF / CSV)»): CSV con «;» y BOM (`src/formats/csv`), PDF generado a mano sin dependencias (`src/formats/pdf/calendarioPdf.ts`, un mes por página A4) y entregado por la hoja de compartir (`window.print()` NO funcionaba en la PWA instalada del iPhone). Shifter ya no está suelto en Ajustes: está dentro de «Importar y exportar» (PDF, CSV, ICS y Shifter). El usuario confirmó que el PDF funciona en el iPhone. **Fotos de Shifter verificadas** con `samples/calendario prueba fotos.Shifter`: son JPEG normales y el importador ya las lee (test `fotos.test.ts`, solo corre si existe el archivo). Los días con foto muestran miniaturas en la hoja del día y se amplían al tocarlas (`Miniaturas.tsx`); falta confirmar la importación real en el iPhone y exportar fotos a Shifter. **ICS** (`src/formats/ics`): eventos de día completo por turno y por nota, desde Exportar; pendiente de probar importándolo en Google Calendar. **Sesión 5 (cont.):** Patrones/Shifter/Copia pasaron a Ajustes (bajo «General»); barra = calendario, Turnos, Buscar, Estadísticas, Varios. Nueva hoja **Estadísticas** (`src/features/estadisticas/`, `HojaEstadisticas.tsx`): días por turno por mes/año; horas solo si el turno tiene horario (nocturno cruza medianoche, descanso se resta). Copia ahora va comprimida (gzip) y lee también las antiguas.

**Siguiente (preguntar al usuario):** (a) confirmar que funciona sin conexión y que la importación real sale bien en la app instalada; (b) pendientes de Fase 2 (recordatorios/alarmas, horas extra por día, buscador de notas, «próximos acontecimientos», crear patrón desde días pintados, limpiar fotos huérfanas); (c) Fase 4 (ICS/Google Calendar, CSV, PDF, estadísticas, festivos). El usuario dijo que cuando salga la «versión oficial» volverá a importar su calendario de Shifter (los datos de la prueba por Wi-Fi están en el Safari de esa dirección y no se trasladan). Antes de cualquier importación real: copia de seguridad hecha desde Shifter.

**Cambios de la sesión 3 (todos probados por el usuario salvo indicación):**
- Notas dentro de la celda del mes (desde arriba, una línea por renglón, también con 2 turnos); al tocar un día se abre una **hoja** con notas arriba y turnos debajo (con «Varios» sigue el panel de abajo; sin selección no hay aviso fijo → casillas más grandes).
- Número del día siempre legible (`textoLegible` en `fondo.ts`: si la letra del turno apenas contrasta, blanco/negro).
- **Abreviatura vacía = la celda solo lleva el color** (antes la importación inventaba 3 letras; ya no). Turnos ya importados antes conservan las letras: se quitan editando el turno.
- **Ajustes copiados de Shifter** (`Ajustes.tsx`, `formatos.ts`): primer día de la semana, formato de hora y fecha, números de semana, sobreescribir turnos al pegar/patrón (por defecto SÍ), modo oscuro Auto/ON/OFF (+ azul noche/AMOLED), acento, tamaño de números, resaltar fines de semana, icono de notas, ocultar otros meses, notas en celdas (tamaño, transparencia, colores). **El usuario NO quiso las formas de «resaltar día actual» de Shifter** (le parecen antiguas): el día de hoy es un marco fino con el color de acento. No copiado: «Visualización de días vacíos» (falta captura), icono de alarmas, idioma.
- **Deslizar el dedo** de derecha a izquierda = mes siguiente (y al revés); en la vista del año cambia de año (`deslizar.ts`). Pendiente de confirmar con el dedo en el iPhone.
- **Barra de pintar** (`BarraPintar.tsx`, `pintarDia` en `operaciones.ts`): lengüeta «Pintar» abajo; se abre arrastrando de abajo a arriba o tocándola. Con un color elegido, tocar un día lo pone, tocarlo otra vez con el mismo color lo quita, y con otro color se añade como 2.º turno (como Shifter). Botón «⌫ Borrar» opcional. **El usuario confirmó que funciona como quiere.** 
- **Sesión 4 (misma tarde, 2 dic 2026):** (1) **Pintar arrastrando el dedo** por varios días (`MesVista.tsx` con `data-iso` + `App.pintarConDedo`): el primer día decide la acción (poner/quitar) y se repite en todos; todo el arrastre = un solo «Deshacer». (2) **Buscador** (botón «Buscar», `HojaBuscar.tsx`): busca en notas y festivos sin importar tildes ni mayúsculas, muestra fecha numérica + puntos de color de los turnos, y al tocar un resultado va a ese mes y abre el día. Probado en el navegador de pruebas con eventos táctiles simulados; **pendiente de probar con el dedo en el iPhone** (servidor de pruebas parado). Tests: 70 pasan.

## Cómo retomar en una sesión nueva
1. Leer `CLAUDE.md` (reglas) y este archivo.
2. Leer `docs/SHIFTER_FORMAT.md` antes de tocar nada de importación/exportación.
3. Hablar con el usuario **siempre en español**, sencillo y sin tecnicismos. No es programador: explicar los pasos uno a uno con ejemplos. También en español las descripciones de comandos y la lista de tareas.
4. Las fases están en `README.md`.
5. En PowerShell nuevo hay que refrescar el PATH para encontrar Node: `$env:Path = [Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [Environment]::GetEnvironmentVariable("Path","User")`.
6. Comandos: `npm run dev` (servidor de pruebas, puerto 5173; también configurado en `.claude/launch.json`), `npm test`, `npm run typecheck`, `npm run build`.

## Estado actual
- **Fase 0 (análisis): TERMINADA.**
- **Fase 1 (base): TERMINADA** (queda el icono PNG y probar en iPhone real, ver «Pendiente»).
- **Fase 2 (funcionalidad): CASI TERMINADA** (2 dic 2026). Hecho: dos turnos en horizontal, editor de turnos, notas con iconos y fotos, selección múltiple, copiar/cortar/pegar/quitar, deshacer, patrones, varios calendarios, copias internas. Faltan los puntos de «Pendiente en Fase 2».
- **Fase 3 (migración Shifter): HECHA Y VERIFICADA EN SHIFTER PRO PARA LO ESENCIAL** (2 dic 2026). **PRUEBA 2 y PRUEBA 3 se importaron bien en Shifter PRO del iPhone** (fechas incl. 1 ene 2027 y 29 feb 2028, colores, horarios con y sin horario, turno partido, notas, 2 turnos en horizontal, intervalo respetado, turnos creados desde cero en Mi Calendario). PRUEBA 1 queda opcional (casi redundante).
- **Aún NO verificado en Shifter:** fotos, iconos, festivos, patrones, ingresos/horas extra (no se exportan o su formato no está comprobado).
- **Cómo importa el usuario en Shifter:** no hay botón de importar; se **comparte el .Shifter con la app Shifter** → «Importar» → lista de 10 calendarios → se marca uno y **SE SOBREESCRIBE** (Shifter avisa; no se puede deshacer). Usar siempre un hueco vacío («Sin nombre»). Consecuencia de diseño: un archivo .Shifter exportado de un intervalo **no se fusiona** con un calendario existente de Shifter, lo sustituye; para tener todo junto en Shifter hay que exportar el calendario completo.
- Fase 4 en adelante: no empezadas.

### Fase 3: cómo funciona (para no olvidarlo)
- Botón **«Shifter»** en la barra de la app → importar / exportar. La pantalla se carga solo al abrirla (sql.js, 688 KB de .wasm, incluido en la caché para uso sin conexión).
- **Importar** (`src/formats/shifter/{leer,convertir}.ts`, `src/features/importacion/plan.ts`, `src/storage/importarShifter.ts`): abre el archivo en memoria (nunca se toca el original), lee el esquema real y tolera tablas/columnas que falten, filtra por fechas **antes** de convertir (intervalo inclusivo, por defecto todo el archivo), muestra vista previa (días, notas, fotos, turnos, festivos, patrones, cosas no interpretadas, avisos) y el plan exacto («se crearán X, se actualizarán Y…»).
- **Destino:** calendario actual o uno nuevo. **Conflictos:** omitir / actualizar (turnos importados sustituyen a los actuales, notas actuales se conservan, nota importada solo si no es repetida) / sustituir el intervalo (borra los días existentes entre las fechas). Si va a modificar o borrar algo: confirmación + copia interna previa. Todo en una sola transacción.
- **Sin duplicados:** los turnos idénticos (nombre + abreviatura + color de fondo) se reutilizan; los festivos y patrones se comparan por fecha+nombre / nombre. Importar el mismo archivo dos veces no duplica nada (probado).
- **Turnos:** solo se importan los usados por los días del intervalo (y por los patrones). 00:00–00:00 o inicio=fin = **sin horario**; la 2.ª franja solo si `turnoPartido=1`. El resto de campos crudos (alarmas, sonidos, textSize, realizarAccion…) se guarda en `Turno.origen` / `Dia.origen` para devolverlos al exportar.
- **Fotos:** solo se importan si los bytes parecen JPEG/PNG/WebP; si no, se avisa. (Ningún archivo de prueba tiene fotos: **formato real sin verificar**.) **Iconos de Shifter** (`dias.icono`): se conservan en `Dia.origen`, no se muestran.
- **Festivos:** nueva tabla (Dexie v3) + punto rojo en la celda + «+ Festivo» en el panel del día. Se importan con el mismo formato de fecha que los días (**sin verificar**: ningún archivo de prueba tiene festivos).
- **Patrones:** se importan (`dia` 0 o 1 en base, deducido; **sin verificar**) con aviso en la vista previa.
- **Exportar** (`src/formats/shifter/exportar.ts`): crea una base nueva con **las mismas sentencias CREATE TABLE** que Shifter (comprobado en las pruebas y con Python), fechas con mes 0–11, mismos tipos de valor (`''`/`0`, horas como texto). Los turnos de Shifter conservan su `_id` (así no cambian las referencias); los nuevos reciben el siguiente libre. Exporta **todos** los turnos del calendario y los días del intervalo (inclusivo).
- **NO se exporta todavía:** fotos, iconos de nota, festivos, patrones (formato sin verificar). Varias notas de un día se unen con saltos de línea (Shifter solo admite una). Ingresos/hora extra/descanso del turno se escriben solo si están configurados y su formato en Shifter **no está verificado**.
- **Archivos para probar en Shifter PRO** (carpeta `exportados-de-prueba/`, fuera de Git; se regeneran con `$env:GENERAR_PRUEBA="1"; npx vitest run generarPrueba`): `PRUEBA 1 - todo el calendario` (ida y vuelta completa del archivo 2), `PRUEBA 2 - solo diciembre 2026` (intervalo inclusivo: no deben aparecer enero 2027 ni febrero 2028), `PRUEBA 3 - creado en Mi Calendario` (turnos y días nuevos, con y sin horario, 1 ene 2027 y 29 feb 2028, 2 turnos en un día).

### Fase 2: cómo funciona (para no olvidarlo)
- **Dos turnos en un día:** dos mitades **horizontales** (arriba y abajo), como en Shifter (petición del usuario). Con 1 turno, celda entera.
- **Seleccionar:** tocar un día lo elige; botón «Varios» permite elegir muchos (toca de nuevo para quitar). Panel inferior: turnos, Copiar, Cortar, Pegar, Patrón, Quitar turnos y notas.
- **Pegar** empieza en el primer día elegido y **sustituye** el contenido de los días de destino. **Cortar** quita turnos y notas de texto del origen. **Las fotos no se copian ni se mueven**; las notas con foto se quedan en su sitio al cortar.
- **Quitar turnos** conserva las notas. **Deshacer** (hasta 30 pasos, solo en memoria; se pierde al cambiar de calendario o recargar) cubre turnos, copiar/pegar/cortar y patrones, no las notas.
- **Patrones:** ciclo de 1 a 60 días, 0–2 turnos por paso; se aplican desde una fecha durante N días y conservan las notas.
- **Calendarios:** crear, renombrar, duplicar (con fotos), borrar. Cada uno con sus turnos, días y patrones. Se recuerda el activo.
- **Copia interna automática** (tabla `copias`, últimas 5) antes de borrar un turno o un calendario.
- **Base de datos v2** (Dexie): notas pasan de texto a objetos `{id, texto, icono, fotos[]}`; tablas nuevas `patrones`, `fotos`, `copias`. La migración desde v1 se probó con datos reales del navegador.
- Archivos nuevos: `src/features/dias/operaciones.ts` (lógica pura con pruebas), `src/features/calendar/fechas.ts`, `src/storage/repositorio.ts`, `src/ui/{Hoja,HojaTurnos,HojaNota,HojaPatrones,HojaCalendarios,PanelDia}.tsx`.

## Terminado
- Análisis de los dos archivos `.Shifter` de muestra (solo lectura, huellas SHA-256 sin cambios). Fechas (mes 0–11) y colores (ARGB con signo) confirmados con datos reales y por el usuario. Dos turnos por día confirmados.
- Node.js LTS v26.14.0 instalado con winget (`C:\Program Files\nodejs`).
- Proyecto Vite + React 19 + TypeScript + Vitest + Dexie + vite-plugin-pwa creado.
- `src/formats/shifter/date.ts`: `parseShifterDate`, `formatShifterDate`, `shifterAIso`, `isoAShifter` (devuelven null / lanzan error en fechas imposibles).
- `src/formats/shifter/color.ts`: conversión de colores en los dos sentidos.
- `src/features/calendar/grid.ts`: cuadrícula mensual de 42 celdas, semana desde el lunes, cambio de mes/año.
- `src/domain/types.ts` (modelo interno) y `src/storage/db.ts` (Dexie/IndexedDB v1: calendarios, turnos, dias; 3 turnos de ejemplo la primera vez).
- Interfaz: vista mensual (día completo pintado con el color del turno; con 2 turnos se reparte a mitades, nunca por horas), vista anual con mini-meses, navegación, botón «Hoy», panel para poner/quitar hasta 2 turnos en un día, ajustes con 3 temas (azul noche, negro AMOLED, claro) y 6 colores de acento.
- PWA: manifest y service worker generados en la compilación (`npm run build`).
- Compilación correcta (`tsc --noEmit` sin errores, `vite build` ok).

## Pendiente en Fase 1
- Iconos PNG para la pantalla de inicio del iPhone (ahora solo hay `public/icono.svg`; iOS pide un PNG de 180×180 con `apple-touch-icon`). Se puede dejar para la Fase 5.
- Probar la PWA instalada en el iPhone real (hace falta publicarla o abrirla por la red local: ver Fase 5).

## Pendiente en Fase 2
- **Recordatorios/alarmas de notas y turnos:** no hechos. En iOS una PWA no puede programar alarmas locales con la app cerrada (ver §13 del encargo): solo avisos dentro de la app o ICS. Decidir con el usuario.
- Configuración de horas extra por día, salida anticipada e ingresos extra por día (el turno ya guarda ingreso/hora, ingreso/hora extra y descanso; falta la parte por día y su uso en estadísticas, Fase 4).
- Festivos (calendario de festivos): no hecho.
- Buscador de notas y vista «próximos acontecimientos»: no hecho.
- Crear patrón a partir de días ya pintados: no hecho (ahora se crea a mano).
- Probado solo con ratón en navegador de escritorio emulando 393×852; **falta probar con el dedo en un iPhone** (tamaño de toques, teclado, selector de fotos, `prompt`/`confirm` en la PWA instalada).
- Fotos huérfanas: si se corta/borra un día con notas con foto fuera del flujo de la nota, las fotos pueden quedar en la base sin usar (no hay limpieza todavía).

## Pendiente (resto)
- Fases 2 a 5 (ver README). Fase 2: editor de turnos, notas, fotos, selección múltiple, copiar/pegar, patrones, varios calendarios.
- Patrones, festivos, fotos e iconos: se implementarán en Mi Calendario, pero su formato dentro de `.Shifter` sigue sin verificar (el usuario nunca los ha usado en Shifter). Cuando la app funcione, el usuario preparará un archivo de prueba con ellos.
- **LIMPIEZA FINAL (pedida por el usuario):** al terminar el proyecto, desinstalar Node.js (`winget uninstall OpenJS.NodeJS.LTS`), borrar `node_modules/`, `dist/`, `dev-dist/`, la caché de npm (`%LocalAppData%\npm-cache`) y cualquier otra herramienta instalada. Conservar el código, la documentación y los archivos del usuario. Enseñar la lista y pedir confirmación antes de borrar.

## Errores conocidos
- `npm audit` avisa de 4 vulnerabilidades moderadas en `glob`/`minimatch`, dentro de `workbox-build` (herramienta de compilación de vite-plugin-pwa). Solo se ejecutan en el ordenador al compilar, no van dentro de la app del usuario. Revisar al actualizar vite-plugin-pwa; no usar `npm audit fix --force` sin avisar (baja de versión).

## Pruebas realizadas (ejecutadas el 2 dic 2026)
- **Fase 3: `npm test` → 62 pruebas superadas en 6 archivos; `tsc` sin errores; `vite build` correcto.** Con los archivos reales: lectura sin modificar el original (hash igual antes y después), 6 y 10 días leídos con sus fechas, intervalos inclusivos (un solo día, extremos, fuera de rango, «noviembre no existe»), 1 ene 2027 / 29 feb 2028 / 31 dic 2026, dos turnos el 14 dic, turno partido y nocturno, colores reales, **ida y vuelta de ambos archivos: los días salen idénticos fila a fila y los turnos también**, esquema CREATE TABLE idéntico al de Shifter, importar dos veces sin duplicados. Sin archivos privados: fechas imposibles, turno inexistente, tablas ausentes/desconocidas, fotos reconocibles o no, archivos que no son SQLite/Shifter, exportación con intervalo inclusivo y mes 0–11, ids de turno sin repetir, plan de omitir/actualizar/sustituir.
- Fase 3, en el navegador (393×852) con el archivo real: leído y mostrado; intervalo 1 dic–31 dic = 8 días (2 fuera); importado en el calendario con los colores y el día 14 en dos mitades horizontales; re-importar → 2 nuevos + 8 omitidos; «actualizar» → sin notas ni turnos duplicados y con copia interna; «sustituir» muestra los borrados; exportar genera un SQLite válido que se descarga como «.Shifter».
- Con Python (programa independiente, solo lectura): los 3 archivos de `exportados-de-prueba/` pasan `integrity_check`, tienen el esquema idéntico al de Shifter, tipos de valor iguales y las fechas esperadas. En PRUEBA 1 `dias` es idéntico al original; `tablaTurnos` solo difiere en que no incluye los 2 turnos que ningún día usa (Cumpleaños y Vacaciones), a propósito.
- **NO probado:** abrir esos archivos en Shifter PRO (lo tiene que hacer el usuario); fotos/festivos/patrones/iconos reales; instalación en iPhone.
- Fase 2: `npm test` → **37 pruebas superadas** en 4 archivos (+16 de `operaciones.test.ts`: poner/quitar turno, máximo 2, varios días, borrar/cortar, copiar/pegar cruzando mes y año, notas sin fotos compartidas, patrones con cambio de año, deshacer). `tsc` sin errores y `vite build` correcto.
- Fase 2, a mano en el navegador (393×852): migración v1→v2 conservó el día con 2 turnos; crear turno con horario; pintar varios días; copiar+pegar+deshacer; nota con icono; foto (2400 px → 1600 px) guardada y mostrada; patrón de 3 días aplicado 9 días (T T L T T L T T L); duplicar calendario (fotos copiadas); crear/cambiar/borrar calendario con copia interna; borrar turno usado (se quita de los días + copia interna). **Error encontrado y corregido:** al abrir por primera vez se creaban 2 calendarios «Mi calendario» (doble ejecución); ahora `iniciarDatos()` es de ejecución única.
- Primera tanda (Fase 1): 21 pruebas.
- `npm test` (Fase 1): 21 pruebas superadas en 3 archivos.
  - Fechas Shifter: valores reales de los 2 archivos de muestra, enero/diciembre, cambio de año, bisiestos (2028 sí, 2027 no, 2100 no, 2000 sí), último día de cada mes, rechazo de fechas imposibles, **ida y vuelta de todos los días de 1990 a 2100**, orden numérico.
  - Colores: los 13 colores reales, ida y vuelta, negro/blanco, error con texto inválido.
  - Cuadrícula: diciembre 2026 empieza el lunes 30 nov, semanas en lunes, febrero bisiesto, enero 2027 con días de diciembre, cambio de año.
- Prueba manual en el navegador (393×852): asignar 2 turnos a un día se ve a mitades y **se conserva al recargar**; vista anual correcta; cambio de tema funciona.
- **NO probado todavía:** instalación en el iPhone real, modo sin conexión real, importación/exportación (no existen aún).

## Próximo paso exacto
1. **Llevar la app al iPhone del usuario** para que importe su calendario real (hoy solo corre en el ordenador): prueba por Wi-Fi con `npm run dev -- --host` desde Safari (aviso: sin instalar como PWA y sin HTTPS no hay modo sin conexión, y Safari puede borrar los datos de una pestaña tras ~7 días sin uso) y después publicación gratuita (GitHub Pages / Cloudflare Pages; el usuario tendría que crear la cuenta él mismo). Antes de importar su calendario real: que exporte una copia desde Shifter y la guarde.
2. El usuario importa en Mi Calendario su calendario REAL de Shifter (exportado desde Shifter, p. ej. del 1 ago al 1 dic de 2026) y revisa la vista previa. Si hay fotos, iconos, patrones o festivos reales, pedir un archivo de muestra para verificar esos formatos.
3. Luego: pendientes de Fase 2, Fase 4 (ICS, CSV, PDF, estadísticas, copias de seguridad completas) y Fase 5.
