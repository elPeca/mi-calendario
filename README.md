# Mi Calendario

Calendario de turnos y vida personal, gratuito, sin conexión y en español. Se instala en el iPhone desde Safari como aplicación web (PWA). Importa y exporta archivos de **Shifter** (Calendario de Turnos).

> Estado: **Fases 0, 1 y 2 hechas; Fase 3 (importar/exportar Shifter) hecha y probada por nuestro lado, pendiente de probar en Shifter PRO**. Se puede ver con `npm run dev`. Ver `PROGRESS.md`.

## Principios
- Gratis para siempre, sin cuentas, sin servidores, sin publicidad.
- Tus datos se quedan en tu dispositivo.
- El calendario funciona por **días completos**: el horario es opcional.

## Requisitos para desarrollar (Windows)
- Node.js LTS (gratuito): https://nodejs.org

## Fases
0. Análisis del formato Shifter y plan ✅
1. Base: proyecto, PWA, almacenamiento local, vistas mensual y anual
2. Funcionalidad: turnos, notas, fotos, selección múltiple, copiar/pegar, patrones, varios calendarios
3. Migración: importador y exportador Shifter con intervalo de fechas, vista previa y pruebas reales
4. Extras: ICS (Google Calendar), CSV, PDF, estadísticas, festivos, copias de seguridad
5. Pulido: iPhone, offline, publicación gratuita (GitHub Pages / Cloudflare Pages)

## Documentación
- `CLAUDE.md` — reglas y arquitectura del proyecto
- `PROGRESS.md` — estado actual
- `docs/SHIFTER_FORMAT.md` — formato de los archivos `.Shifter`
