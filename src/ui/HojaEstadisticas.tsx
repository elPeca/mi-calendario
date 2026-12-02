import { useMemo, useState } from 'react'
import type { Dia, Turno } from '../domain/types'
import { calcularEstadisticas, textoHoras } from '../features/estadisticas/estadisticas'
import { Hoja } from './Hoja'
import { textoLegible } from './fondo'

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

interface Props {
  y: number
  /** Mes mostrado, 1 a 12 */
  m: number
  dias: Map<string, Dia>
  turnoPorId: Map<number, Turno>
  onCerrar: () => void
}

export function HojaEstadisticas({ y, m, dias, turnoPorId, onCerrar }: Props) {
  const [periodo, setPeriodo] = useState<'mes' | 'anio'>('mes')
  const prefijo = periodo === 'mes' ? `${y}-${String(m).padStart(2, '0')}` : String(y)
  const e = useMemo(() => calcularEstadisticas(dias, turnoPorId, prefijo), [dias, turnoPorId, prefijo])
  const hayHoras = e.minutosTotales > 0

  return (
    <Hoja titulo="Estadísticas" onCerrar={onCerrar}>
      <div className="segmentado" role="group" aria-label="Periodo">
        <button className={periodo === 'mes' ? 'marcada' : ''} aria-pressed={periodo === 'mes'} onClick={() => setPeriodo('mes')}>{MESES[m - 1]} {y}</button>
        <button className={periodo === 'anio' ? 'marcada' : ''} aria-pressed={periodo === 'anio'} onClick={() => setPeriodo('anio')}>Año {y}</button>
      </div>

      <ul className="resumen" style={{ marginTop: 12 }}>
        <li><b>{e.diasConTurno}</b> {e.diasConTurno === 1 ? 'día' : 'días'} con turno</li>
        <li><b>{e.diasConNota}</b> {e.diasConNota === 1 ? 'día' : 'días'} con notas</li>
        {hayHoras && <li><b>{textoHoras(e.minutosTotales)}</b> en total (solo turnos con horario)</li>}
      </ul>

      {e.porTurno.length === 0 ? (
        <p className="ayuda">No hay turnos en este periodo.</p>
      ) : (
        e.porTurno.map((f) => {
          const t = turnoPorId.get(f.turnoId)!
          return (
            <div key={f.turnoId} className="fila" style={{ marginTop: 8 }}>
              <span className="chip chico" style={{ background: t.fondo, color: textoLegible(t), opacity: 1 }}>{t.abreviatura || ' '}</span>
              <span className="fila-texto"><span>{t.nombre || 'Sin nombre'}</span><span className="suave">{f.minutos > 0 ? textoHoras(f.minutos) : 'sin horario'}</span></span>
              <b>{f.dias} {f.dias === 1 ? 'día' : 'días'}</b>
            </div>
          )
        })
      )}
      <p className="ayuda">Cada día cuenta entero. Las horas solo se suman en los turnos que tienen horario.</p>
    </Hoja>
  )
}
