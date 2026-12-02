import type { Foto, Patron, Turno } from '../../domain/types'
import { shifterColorACss } from './color'
import { shifterAIso } from './date'
import type { ArchivoShifter, Fila, Valor } from './leer'

/**
 * Convierte las filas crudas de Shifter al modelo de Mi Calendario.
 * Filtra por fechas ANTES de convertir nada: lo que queda fuera del intervalo no se toca.
 * El intervalo es inclusivo: tanto `desde` como `hasta` se importan.
 */

/** Un turno de Shifter ya convertido; `idShifter` es su _id original. */
export interface TurnoImportado {
  idShifter: number
  turno: Omit<Turno, 'calendarioId' | 'id'>
}

export interface NotaImportada {
  texto: string
  /** Número de icono de Shifter (0 = ninguno). No sabemos aún qué dibujo es cada número. */
  iconoShifter: number
  /** Foto original de Shifter si se pudo reconocer como imagen */
  foto?: Blob
}

export interface DiaImportado {
  fecha: string
  /** _id de turno de Shifter, 0 o 1 o 2 elementos */
  turnosShifter: number[]
  nota?: NotaImportada
  /** Campos de Shifter que Mi Calendario aún no modela, para devolverlos al exportar */
  origen: Record<string, Valor>
}

export interface FestivoImportado {
  fecha: string
  nombre: string
  oculto: boolean
}

export interface PatronImportado {
  idShifter: number
  nombre: string
  /** Cada paso: _id de turnos de Shifter */
  pasosShifter: number[][]
}

export interface VistaPrevia {
  nombreCalendario: string
  /** Primera y última fecha con datos en el archivo (para proponer el intervalo) */
  rangoArchivo: { desde: string; hasta: string } | null
  desde: string
  hasta: string
  turnos: TurnoImportado[]
  dias: DiaImportado[]
  festivos: FestivoImportado[]
  patrones: PatronImportado[]
  resumen: {
    diasEnArchivo: number
    diasEnIntervalo: number
    diasConTurno: number
    diasConDosTurnos: number
    notas: number
    fotos: number
    festivos: number
    patrones: number
    turnosUsados: number
  }
  /** Cosas que no se han podido interpretar: se muestran al usuario, nunca se pierden en silencio */
  noInterpretado: string[]
  /** Avisos sobre campos cuyo formato aún no está verificado */
  avisos: string[]
}

const num = (v: Valor | undefined): number => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v)) ? Number(v) : 0)
const txt = (v: Valor | undefined): string => (typeof v === 'string' ? v : v === null || v === undefined || v instanceof Uint8Array ? '' : String(v))
const numOpc = (v: Valor | undefined): number | undefined => {
  if (v === null || v === undefined || v === '' || v instanceof Uint8Array) return undefined
  const n = Number(v)
  return Number.isNaN(n) || n === 0 ? undefined : n
}

/** Una franja «HH:MM» sin horario real se guarda en Shifter como 00:00–00:00 (o con inicio igual a fin). */
function franja(inicio: string, fin: string): { inicio: string; fin: string } | null {
  const ok = /^\d{1,2}:\d{2}$/.test(inicio) && /^\d{1,2}:\d{2}$/.test(fin)
  return ok && inicio !== fin ? { inicio, fin } : null
}

export function convertirTurno(f: Fila): TurnoImportado {
  const f1 = franja(txt(f.horaInicio1), txt(f.horaFinal1))
  const f2 = num(f.turnoPartido) === 1 ? franja(txt(f.horaInicio2), txt(f.horaFinal2)) : null
  const origen: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(f)) origen[k] = v
  return {
    idShifter: num(f._id),
    turno: {
      nombre: txt(f.texto) || `Turno ${num(f._id)}`,
      // Como en Shifter: si el turno no tiene abreviatura, la celda solo lleva el color (no se inventa una)
      abreviatura: txt(f.abreviatura),
      fondo: shifterColorACss(num(f.color)),
      texto: shifterColorACss(num(f.colorTexto)),
      inicio: f1?.inicio, fin: f1?.fin,
      // La segunda franja solo cuenta si hay primera franja
      inicio2: f1 ? f2?.inicio : undefined, fin2: f1 ? f2?.fin : undefined,
      ingresoHora: numOpc(f.ingresosHora),
      ingresoHoraExtra: numOpc(f.ingresoHoraExtra),
      descansoMin: numOpc(f.tiempoDescanso),
      origen,
    },
  }
}

/** ¿Los bytes parecen una imagen conocida? Si no, no se inventa nada. */
export function tipoImagen(b: Uint8Array): string | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png'
  if (b.length > 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45) return 'image/webp'
  return null
}

const CAMPOS_PROPIOS = new Set(['fecha', 'turno1', 'turno2', 'notas', 'foto'])

export function previsualizar(a: ArchivoShifter, desde: string, hasta: string): VistaPrevia {
  const noInterpretado: string[] = []
  const avisos: string[] = []

  // 1. Fechas: convertir y filtrar ANTES de importar nada
  const todos: Array<{ iso: string; fila: Fila }> = []
  for (const f of a.dias) {
    const iso = shifterAIso(num(f.fecha))
    if (iso === null) noInterpretado.push(`Día con fecha no válida (valor ${String(f.fecha)}): no se importa.`)
    else todos.push({ iso, fila: f })
  }
  const ordenadas = todos.map((x) => x.iso).sort()
  const rangoArchivo = ordenadas.length ? { desde: ordenadas[0], hasta: ordenadas[ordenadas.length - 1] } : null
  const enIntervalo = todos.filter((x) => x.iso >= desde && x.iso <= hasta) // comparación de texto AAAA-MM-DD = orden cronológico

  // 2. Días
  const todosTurnos = new Map(a.turnos.map((f) => { const t = convertirTurno(f); return [t.idShifter, t] }))
  const turnosDesconocidos = new Set<number>()
  const dias: DiaImportado[] = []
  let fotos = 0
  for (const { iso, fila } of enIntervalo) {
    const turnosShifter = [num(fila.turno1), num(fila.turno2)].filter((t) => t > 0).filter((t) => {
      if (todosTurnos.has(t)) return true
      turnosDesconocidos.add(t)
      return false
    })
    const textoNota = txt(fila.notas).trim()
    let foto: Blob | undefined
    const bruto = fila.foto
    if (bruto instanceof Uint8Array && bruto.length > 0) {
      const tipo = tipoImagen(bruto)
      if (tipo) { foto = new Blob([bruto as BlobPart], { type: tipo }); fotos++ }
      else noInterpretado.push(`Foto del ${iso}: formato de imagen no reconocido (${bruto.length} bytes). No se importa.`)
    }
    const iconoShifter = num(fila.icono)
    const tieneNota = textoNota !== '' || foto !== undefined
    if (iconoShifter !== 0 && !tieneNota) avisos.push(`El ${iso} tiene un icono de Shifter (número ${iconoShifter}) sin nota: Mi Calendario aún no conoce los iconos de Shifter, se conserva solo para exportar.`)
    if (turnosShifter.length === 0 && !tieneNota && iconoShifter === 0) continue // fila vacía
    const origen: Record<string, Valor> = {}
    for (const [k, v] of Object.entries(fila)) if (!CAMPOS_PROPIOS.has(k)) origen[k] = v
    dias.push({
      fecha: iso, turnosShifter,
      nota: tieneNota ? { texto: textoNota, iconoShifter, foto } : undefined,
      origen,
    })
  }
  dias.sort((x, y) => (x.fecha < y.fecha ? -1 : 1))

  // 3. Turnos: solo los que usan los días importados (más los usados por patrones)
  const usados = new Set<number>()
  for (const d of dias) d.turnosShifter.forEach((t) => usados.add(t))

  // 4. Patrones (no dependen de fechas)
  const patrones: PatronImportado[] = []
  for (const p of a.patrones) {
    const id = num(p._id)
    const filas = a.contenidoPatron.filter((c) => num(c.idPatron) === id)
    const n = Math.max(num(p.numeroDias), 0)
    const pasos: number[][] = Array.from({ length: n }, () => [])
    const minDia = filas.length ? Math.min(...filas.map((c) => num(c.dia))) : 1
    for (const c of filas) {
      const idx = num(c.dia) - (minDia === 0 ? 0 : 1)
      if (idx < 0 || idx >= n) { noInterpretado.push(`Patrón «${txt(p.nombre)}»: el día ${num(c.dia)} queda fuera del ciclo de ${n} días.`); continue }
      pasos[idx] = [num(c.turno1), num(c.turno2)].filter((t) => t > 0)
    }
    pasos.forEach((paso) => paso.forEach((t) => usados.add(t)))
    patrones.push({ idShifter: id, nombre: txt(p.nombre) || `Patrón ${id}`, pasosShifter: pasos })
  }
  if (patrones.length) avisos.push('Los patrones se han importado según lo que sabemos del formato, pero no está verificado con un archivo real que los contenga: revisa que los ciclos sean correctos.')

  const turnos: TurnoImportado[] = []
  for (const id of [...usados].sort((x, y) => x - y)) {
    const t = todosTurnos.get(id)
    if (t) turnos.push(t)
    else turnosDesconocidos.add(id)
  }
  for (const id of [...turnosDesconocidos].sort((x, y) => x - y)) {
    noInterpretado.push(`Turno número ${id}: lo usan días o patrones, pero no existe en la lista de turnos del archivo. Se ignora.`)
  }
  for (const p of patrones) p.pasosShifter = p.pasosShifter.map((paso) => paso.filter((t) => todosTurnos.has(t)))

  // 5. Festivos filtrados por el mismo intervalo
  const festivos: FestivoImportado[] = []
  for (const f of a.festivos) {
    const iso = shifterAIso(num(f.fecha))
    if (iso === null) { noInterpretado.push(`Festivo con fecha no válida (valor ${String(f.fecha)}): no se importa.`); continue }
    if (iso >= desde && iso <= hasta) festivos.push({ fecha: iso, nombre: txt(f.fiesta), oculto: num(f.oculto) === 1 })
  }
  if (festivos.length) avisos.push('Los festivos usan la misma codificación de fechas que los días; no está verificado con un archivo real que los contenga.')

  if (a.tablasDesconocidas.length) noInterpretado.push(`Tablas que Mi Calendario no conoce y no se importan: ${a.tablasDesconocidas.join(', ')}.`)

  return {
    nombreCalendario: txt(a.calendarios[0]?.nombre) || 'Calendario importado',
    rangoArchivo, desde, hasta, turnos, dias, festivos, patrones,
    resumen: {
      diasEnArchivo: todos.length,
      diasEnIntervalo: enIntervalo.length,
      diasConTurno: dias.filter((d) => d.turnosShifter.length > 0).length,
      diasConDosTurnos: dias.filter((d) => d.turnosShifter.length === 2).length,
      notas: dias.filter((d) => d.nota).length,
      fotos, festivos: festivos.length, patrones: patrones.length, turnosUsados: turnos.length,
    },
    noInterpretado, avisos,
  }
}

export type { Foto, Patron }
