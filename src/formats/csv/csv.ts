import type { Dia, Turno } from '../../domain/types'
import { minutosDeTurno } from '../../features/estadisticas/estadisticas'

function celda(t: string): string {
  return /[";\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
}

/**
 * CSV de los días con datos cuya fecha empieza por `prefijo` ("2026-12", "2026" o "" para todo).
 * Separador «;» (así lo abre bien Excel en español). Columnas: fecha, turnos, horas, notas.
 * Horas = 0 si el turno no tiene horario (nunca se inventan).
 */
export function crearCsv(dias: Map<string, Dia>, turnoPorId: Map<number, Turno>, prefijo: string): string {
  const filas = [...dias.values()]
    .filter((d) => d.fecha.startsWith(prefijo) && (d.turnos.length > 0 || d.notas.length > 0))
    .sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0))
  const lineas = [['fecha', 'turnos', 'horas', 'notas'].join(';')]
  for (const d of filas) {
    const ts = d.turnos.map((id) => turnoPorId.get(id)).filter((t): t is Turno => !!t)
    const horas = ts.reduce((n, t) => n + minutosDeTurno(t), 0) / 60
    lineas.push([
      d.fecha,
      celda(ts.map((t) => t.nombre || t.abreviatura).join(' + ')),
      String(Math.round(horas * 100) / 100).replace('.', ','),
      celda(d.notas.map((n) => n.texto).join(' | ')),
    ].join(';'))
  }
  return lineas.join('\r\n') + '\r\n'
}
