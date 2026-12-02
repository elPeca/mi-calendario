# Mi Calendario — instrucciones permanentes

Leer este archivo y `PROGRESS.md` al empezar cada sesión.

## Qué es
PWA gratuita, offline y en español para iPhone: calendario de **días completos** con turnos personalizados, colores y notas. Alternativa a Shifter con importación/exportación **bidireccional** de archivos `.Shifter`.

## Reglas innegociables
- Coste 0 €: sin APIs de pago, servidores, cuentas, publicidad ni suscripciones. Solo dependencias gratuitas con licencia libre (verificar licencia antes de añadir).
- Datos solo en el dispositivo (IndexedDB). Nada personal se sube a ningún sitio. Nada de `samples/` ni datos privados en Git.
- **Nunca modificar ni borrar archivos originales del usuario.** Los `.Shifter` se abren en memoria (sql.js) o en modo `?mode=ro&immutable=1`.
- **El día es la unidad.** Nunca dividir visualmente un día en horas. El horario de un turno es opcional y solo es un detalle. Estadísticas: sin horario = día contado, 0 horas (nunca inventar horas).
- Hasta 2 turnos por día (compatibilidad con Shifter) + notas independientes del turno.
- No declarar compatible una exportación a Shifter sin que el usuario la haya importado en Shifter PRO.
- No marcar una prueba como superada sin haberla ejecutado.
- Copia de seguridad automática antes de cualquier operación destructiva (importar sustituyendo, borrar calendario, restaurar).

## Fechas Shifter (CRÍTICO)
`dias.fecha = AAAA*10000 + (mes-1)*100 + día` → **mes indexado desde 0**. `20261101` = **1 de diciembre de 2026**. Usar siempre `parseShifterDate()` / `formatShifterDate()`; prohibido parsear como YYYYMMDD. Detalles en `docs/SHIFTER_FORMAT.md`.

## Colores Shifter
Enteros ARGB con signo de Android: `(n >>> 0).toString(16)` → `AARRGGBB`.

## Arquitectura
- React + TypeScript + Vite, PWA (vite-plugin-pwa / Workbox), IndexedDB (Dexie), sql.js para SQLite, Vitest para pruebas.
- Capas: `src/domain` (modelo interno, independiente de Shifter) · `src/storage` (Dexie + migraciones versionadas) · `src/formats/{shifter,ics,backup,csv}` (conversores) · `src/features/*` (lógica: calendario, turnos, notas, patrones, estadísticas) · `src/ui` (componentes).
- Los elementos importados guardan `sourceMeta` con los valores crudos de origen para exportar sin pérdidas.
- Fechas internas como cadena `"AAAA-MM-DD"` (sin zona horaria).

## Forma de trabajar
Por fases (ver `PROGRESS.md`). Inspeccionar antes de modificar. No borrar archivos sin permiso. Ejecutar pruebas tras cada fase. Actualizar `PROGRESS.md` al terminar cada sesión. Explicar al usuario los pasos del iPhone uno a uno, en español sencillo.
