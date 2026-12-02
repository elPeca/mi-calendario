import { MAX_TURNOS_POR_DIA, type Dia, type Nota, type Patron } from '../../domain/types'
import { diferenciaDias, sumarDias } from '../calendar/fechas'

/**
 * Operaciones puras sobre días. No tocan la base de datos: devuelven los días nuevos.
 * Un día vacío (sin turnos ni notas) se representa como `null` y se borra de la base.
 */
export type CambiosDias = Map<string, Dia | null>

export function diaVacio(calendarioId: number, fecha: string): Dia {
  return { calendarioId, fecha, turnos: [], notas: [] }
}

function normalizar(dia: Dia): Dia | null {
  return dia.turnos.length === 0 && dia.notas.length === 0 ? null : dia
}

/** Añade un turno a la lista respetando el máximo de 2 (si está lleno, sustituye el segundo). */
function conTurno(turnos: number[], id: number): number[] {
  if (turnos.includes(id)) return turnos
  if (turnos.length < MAX_TURNOS_POR_DIA) return [...turnos, id]
  return [turnos[0], id]
}

/**
 * Pone o quita un turno en varios días.
 * Si TODOS los días ya lo tienen se quita de todos; si no, se añade a los que no lo tienen.
 */
export function alternarTurno(
  calendarioId: number, dias: Map<string, Dia>, fechas: string[], turnoId: number,
): CambiosDias {
  const todos = fechas.every((f) => dias.get(f)?.turnos.includes(turnoId))
  const cambios: CambiosDias = new Map()
  for (const f of fechas) {
    const actual = dias.get(f) ?? diaVacio(calendarioId, f)
    const turnos = todos ? actual.turnos.filter((t) => t !== turnoId) : conTurno(actual.turnos, turnoId)
    cambios.set(f, normalizar({ ...actual, turnos }))
  }
  return cambios
}

/** Qué haría el pincel en un día: quitar el turno (goma, o el día ya lo tiene) o ponerlo. */
export type AccionPincel = 'poner' | 'quitar'
export function accionPincel(dias: Map<string, Dia>, fecha: string, turnoId: number | null): AccionPincel {
  return turnoId === null || dias.get(fecha)?.turnos.includes(turnoId) ? 'quitar' : 'poner'
}

/**
 * Pintar un día con el pincel (como en Shifter): el mismo toque sirve para poner y para quitar.
 * - `turnoId` null = goma de borrar: quita todos los turnos y conserva las notas.
 * - Si el día NO tiene ese turno: se añade (si ya había uno, queda como segundo turno; si había dos, sustituye el segundo).
 * - Si el día YA tiene ese turno: se quita y el otro turno, si lo hay, se queda.
 * - `accion` fija lo que se hace (al arrastrar el dedo por varios días se repite la misma acción en todos):
 *   si el día ya está como se pide, no hay cambios.
 */
export function pintarDia(
  calendarioId: number, dias: Map<string, Dia>, fecha: string, turnoId: number | null, accion?: AccionPincel,
): CambiosDias {
  const a = accion ?? accionPincel(dias, fecha, turnoId)
  if (turnoId === null) return a === 'quitar' ? borrarDias(dias, [fecha], false) : new Map()
  const tiene = dias.get(fecha)?.turnos.includes(turnoId) ?? false
  if ((a === 'quitar') !== tiene) return new Map()
  return alternarTurno(calendarioId, dias, [fecha], turnoId)
}

/** Quita los turnos de los días indicados. Las notas se conservan salvo que `conNotas` sea true. */
export function borrarDias(dias: Map<string, Dia>, fechas: string[], conNotas: boolean): CambiosDias {
  const cambios: CambiosDias = new Map()
  for (const f of fechas) {
    const actual = dias.get(f)
    if (!actual) continue
    cambios.set(f, conNotas ? null : normalizar({ ...actual, turnos: [] }))
  }
  return cambios
}

/**
 * Cortar: quita los turnos y las notas de texto del origen. Las notas que tienen fotos
 * se quedan donde están (las fotos no se mueven entre días).
 */
export function cortar(dias: Map<string, Dia>, fechas: string[]): CambiosDias {
  const cambios: CambiosDias = new Map()
  for (const f of fechas) {
    const actual = dias.get(f)
    if (!actual) continue
    cambios.set(f, normalizar({ ...actual, turnos: [], notas: actual.notas.filter((n) => n.fotos.length > 0) }))
  }
  return cambios
}

/** Contenido copiado: posiciones relativas al primer día copiado. */
export interface Portapapeles {
  elementos: Array<{ desplazamiento: number; turnos: number[]; notas: Array<Pick<Nota, 'texto' | 'icono'>> }>
  /** Cantidad de días que abarca la copia (del primero al último), para mostrar al usuario */
  abarca: number
}

/** Copia días (turnos y notas). Las fotos no se copian para no compartir archivos entre días. */
export function copiar(dias: Map<string, Dia>, fechas: string[]): Portapapeles {
  const ordenadas = [...fechas].sort()
  const base = ordenadas[0]
  const elementos = ordenadas.map((f) => {
    const d = dias.get(f)
    return {
      desplazamiento: diferenciaDias(base, f),
      turnos: [...(d?.turnos ?? [])],
      notas: (d?.notas ?? []).map((n) => ({ texto: n.texto, icono: n.icono })),
    }
  })
  return { elementos, abarca: elementos[elementos.length - 1].desplazamiento + 1 }
}

let contador = 0
export function nuevoId(): string {
  contador += 1
  return `${Date.now().toString(36)}-${contador.toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

/** Pega empezando en `destino`. Cada día pegado SUSTITUYE por completo al día de destino. */
export function pegar(calendarioId: number, clip: Portapapeles, destino: string): CambiosDias {
  const cambios: CambiosDias = new Map()
  for (const e of clip.elementos) {
    const fecha = sumarDias(destino, e.desplazamiento)
    cambios.set(fecha, normalizar({
      calendarioId, fecha, turnos: [...e.turnos],
      notas: e.notas.map((n) => ({ id: nuevoId(), texto: n.texto, icono: n.icono, fotos: [] })),
    }))
  }
  return cambios
}

/**
 * Aplica un patrón a `cantidad` días seguidos desde `inicio`. El primer día usa el paso 1
 * del ciclo y al llegar al final vuelve a empezar. Solo cambia los turnos; las notas se conservan.
 */
export function aplicarPatron(
  calendarioId: number, dias: Map<string, Dia>, patron: Patron, inicio: string, cantidad: number,
): CambiosDias {
  const cambios: CambiosDias = new Map()
  if (patron.pasos.length === 0) return cambios
  for (let i = 0; i < cantidad; i++) {
    const fecha = sumarDias(inicio, i)
    const turnos = patron.pasos[i % patron.pasos.length].slice(0, MAX_TURNOS_POR_DIA)
    const actual = dias.get(fecha) ?? diaVacio(calendarioId, fecha)
    cambios.set(fecha, normalizar({ ...actual, turnos: [...turnos] }))
  }
  return cambios
}

/** Cambios inversos para poder deshacer: el estado que tenían antes los días afectados. */
export function inversoDe(dias: Map<string, Dia>, cambios: CambiosDias): CambiosDias {
  const inverso: CambiosDias = new Map()
  for (const f of cambios.keys()) inverso.set(f, dias.get(f) ?? null)
  return inverso
}
