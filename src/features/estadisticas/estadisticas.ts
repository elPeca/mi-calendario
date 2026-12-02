import type { Dia, Turno } from '../../domain/types'

/** Minutos de una franja "HH:MM"–"HH:MM". Si el fin es menor o igual que el inicio, termina al día siguiente. */
function minutosFranja(ini?: string, fin?: string): number {
  if (!ini || !fin) return 0
  const m = (t: string) => { const [h, mi] = t.split(':').map(Number); return h * 60 + mi }
  const a = m(ini), b = m(fin)
  if (Number.isNaN(a) || Number.isNaN(b)) return 0
  return b > a ? b - a : b + 24 * 60 - a
}

/** Minutos de trabajo de un turno. Sin horario = 0 (nunca se inventan horas). */
export function minutosDeTurno(t: Turno): number {
  const total = minutosFranja(t.inicio, t.fin) + minutosFranja(t.inicio2, t.fin2)
  return total > 0 ? Math.max(0, total - (t.descansoMin ?? 0)) : 0
}

export interface FilaEstadistica { turnoId: number; dias: number; minutos: number }
export interface Estadisticas {
  /** Días con al menos un turno */
  diasConTurno: number
  /** Días con alguna nota */
  diasConNota: number
  minutosTotales: number
  porTurno: FilaEstadistica[]
}

/** Cuenta los días cuya fecha empieza por `prefijo` ("2026-12" para un mes, "2026" para un año). */
export function calcularEstadisticas(dias: Map<string, Dia>, turnoPorId: Map<number, Turno>, prefijo: string): Estadisticas {
  const filas = new Map<number, FilaEstadistica>()
  let diasConTurno = 0, diasConNota = 0, minutosTotales = 0
  for (const d of dias.values()) {
    if (!d.fecha.startsWith(prefijo)) continue
    if (d.notas.length) diasConNota++
    const conocidos = d.turnos.filter((id) => turnoPorId.has(id))
    if (conocidos.length) diasConTurno++
    for (const id of conocidos) {
      const min = minutosDeTurno(turnoPorId.get(id)!)
      const f = filas.get(id) ?? { turnoId: id, dias: 0, minutos: 0 }
      f.dias++; f.minutos += min; minutosTotales += min
      filas.set(id, f)
    }
  }
  const porTurno = [...filas.values()].sort((a, b) => b.dias - a.dias)
  return { diasConTurno, diasConNota, minutosTotales, porTurno }
}

/** 450 → "7 h 30 min"; 0 → "—" */
export function textoHoras(min: number): string {
  if (min <= 0) return '—'
  const h = Math.floor(min / 60), m = min % 60
  return m ? `${h} h ${m} min` : `${h} h`
}
