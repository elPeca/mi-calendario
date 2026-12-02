import type { Calendario, Dia, Festivo, Patron, Turno } from '../../domain/types'

/** Archivo de copia de seguridad de Mi Calendario (JSON). Las fotos van en base64. */
export const FORMATO_COPIA = 'mi-calendario-copia'
export const VERSION_COPIA = 1

export interface FotoCopia { id: number; calendarioId: number; tipo: string; base64: string }

export interface DatosCopia {
  calendarios: Calendario[]
  turnos: Turno[]
  dias: Dia[]
  patrones: Patron[]
  festivos: Festivo[]
  fotos: FotoCopia[]
}

export interface ArchivoCopia extends DatosCopia {
  formato: typeof FORMATO_COPIA
  version: number
  creada: string
  ajustes?: Record<string, unknown>
}

export class CopiaNoValida extends Error {}

export function crearArchivoCopia(datos: DatosCopia, ajustes: Record<string, unknown> | undefined, ahora = new Date()): ArchivoCopia {
  return { formato: FORMATO_COPIA, version: VERSION_COPIA, creada: ahora.toISOString(), ajustes, ...datos }
}

export function nombreArchivoCopia(ahora = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `MiCalendario-copia-${ahora.getFullYear()}-${p(ahora.getMonth() + 1)}-${p(ahora.getDate())}.micalendario`
}

/** Lee y comprueba el texto de un archivo de copia. Lanza CopiaNoValida si no sirve. */
export function leerArchivoCopia(texto: string): ArchivoCopia {
  let o: unknown
  try { o = JSON.parse(texto) } catch { throw new CopiaNoValida('El archivo no es una copia de Mi Calendario.') }
  const c = o as Partial<ArchivoCopia> | null
  if (!c || typeof c !== 'object' || c.formato !== FORMATO_COPIA) throw new CopiaNoValida('El archivo no es una copia de Mi Calendario.')
  if (typeof c.version !== 'number' || c.version > VERSION_COPIA) throw new CopiaNoValida('La copia es de una versión más nueva. Actualiza la app e inténtalo de nuevo.')
  if (!Array.isArray(c.calendarios) || !Array.isArray(c.turnos) || !Array.isArray(c.dias)) throw new CopiaNoValida('La copia está incompleta o dañada.')
  return {
    ...(c as ArchivoCopia),
    patrones: c.patrones ?? [],
    festivos: c.festivos ?? [],
    fotos: c.fotos ?? [],
  }
}

export interface Resumen { calendarios: number; turnos: number; dias: number; notas: number; fotos: number }

export function resumirCopia(c: DatosCopia): Resumen {
  return {
    calendarios: c.calendarios.length,
    turnos: c.turnos.length,
    dias: c.dias.length,
    notas: c.dias.reduce((n, d) => n + d.notas.length, 0),
    fotos: c.fotos.length,
  }
}

/**
 * Prepara los datos para AÑADIRLOS a lo que ya hay: todos los números de identificación se
 * rehacen empezando en las bases dadas, y las referencias (turnos de los días, pasos de los
 * patrones, fotos de las notas) se ajustan. Los datos de entrada no se modifican.
 */
export interface Bases { calendario: number; turno: number; patron: number; foto: number; festivo: number }

export function prepararAnadido(c: DatosCopia, bases: Bases): DatosCopia {
  const mapa = (ids: Array<number | undefined>, base: number) => {
    const m = new Map<number, number>()
    ids.forEach((id, i) => { if (id !== undefined) m.set(id, base + i) })
    return m
  }
  const cal = mapa(c.calendarios.map((x) => x.id), bases.calendario)
  const tur = mapa(c.turnos.map((x) => x.id), bases.turno)
  const fot = mapa(c.fotos.map((x) => x.id), bases.foto)
  const nCal = (id: number) => cal.get(id) ?? id
  return {
    calendarios: c.calendarios.map((x) => ({ ...x, id: cal.get(x.id!) })),
    turnos: c.turnos.map((x) => ({ ...x, id: tur.get(x.id!), calendarioId: nCal(x.calendarioId) })),
    dias: c.dias.map((d) => ({
      ...d,
      calendarioId: nCal(d.calendarioId),
      turnos: d.turnos.map((t) => tur.get(t) ?? t),
      notas: d.notas.map((n) => ({ ...n, fotos: n.fotos.map((f) => fot.get(f) ?? f) })),
    })),
    patrones: c.patrones.map((p, i) => ({
      ...p,
      id: bases.patron + i,
      calendarioId: nCal(p.calendarioId),
      pasos: p.pasos.map((paso) => paso.map((t) => tur.get(t) ?? t)),
    })),
    festivos: c.festivos.map((f, i) => ({ ...f, id: bases.festivo + i, calendarioId: nCal(f.calendarioId) })),
    fotos: c.fotos.map((f) => ({ ...f, id: fot.get(f.id)!, calendarioId: nCal(f.calendarioId) })),
  }
}

// ---------- Compresión (el archivo pesa mucho menos; si el móvil no puede comprimir, va en texto) ----------

async function pasarPor(bytes: Uint8Array, flujo: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const salida = new Blob([bytes as BlobPart]).stream().pipeThrough(flujo)
  return new Uint8Array(await new Response(salida).arrayBuffer())
}

/** Convierte la copia en los bytes del archivo: JSON comprimido con gzip (o JSON a secas si no hay compresión). */
export async function empaquetarCopia(c: ArchivoCopia): Promise<Uint8Array> {
  const texto = new TextEncoder().encode(JSON.stringify(c))
  if (typeof CompressionStream === 'undefined') return texto
  return pasarPor(texto, new CompressionStream('gzip'))
}

/** Lee los bytes de un archivo de copia, comprimido o no, y devuelve el texto JSON. */
export async function desempaquetarCopia(bytes: Uint8Array): Promise<string> {
  const comprimido = bytes.length > 2 && bytes[0] === 0x1f && bytes[1] === 0x8b
  if (!comprimido) return new TextDecoder().decode(bytes)
  if (typeof DecompressionStream === 'undefined') throw new CopiaNoValida('Este navegador no puede abrir copias comprimidas. Actualiza el sistema o usa otro navegador.')
  try { return new TextDecoder().decode(await pasarPor(bytes, new DecompressionStream('gzip'))) }
  catch { throw new CopiaNoValida('La copia está dañada.') }
}
