import type { Calendario, Dia, Festivo, Turno } from '../domain/types'
import { mesMas } from '../features/calendar/grid'

/**
 * «Foto» de lo último que se vio (calendario, turnos y los meses cercanos a hoy), guardada en el
 * propio móvil. Al abrir la app se pinta al instante mientras la base de datos termina de cargar.
 * Es solo para mirar: hasta que llegan los datos reales no se puede tocar nada.
 */
export interface Instantanea {
  calendarios: Calendario[]
  calendarioId: number
  turnos: Turno[]
  dias: Dia[]
  festivos: Festivo[]
}

const CLAVE = 'mi-calendario:arranque'

/** Solo los días del mes anterior, el actual y el siguiente. */
export function diasCercanos(dias: Iterable<Dia>, hoy = new Date()): Dia[] {
  const y = hoy.getFullYear(), m = hoy.getMonth() + 1
  const meses = [-1, 0, 1].map((d) => { const r = mesMas(y, m, d); return `${r.y}-${String(r.m).padStart(2, '0')}` })
  return [...dias].filter((d) => meses.includes(d.fecha.slice(0, 7)))
}

export function guardarInstantanea(i: Instantanea): void {
  try { localStorage.setItem(CLAVE, JSON.stringify(i)) } catch { /* sin sitio: se arranca como antes */ }
}

export function leerInstantanea(): Instantanea | null {
  try {
    const o = JSON.parse(localStorage.getItem(CLAVE) ?? 'null') as Partial<Instantanea> | null
    if (!o || typeof o.calendarioId !== 'number') return null
    if (![o.calendarios, o.turnos, o.dias, o.festivos].every(Array.isArray)) return null
    return o as Instantanea
  } catch {
    return null
  }
}
