import { cuadriculaMes, DIAS_SEMANA_CORTOS, NOMBRES_MES } from '../features/calendar/grid'
import type { Dia, Turno } from '../domain/types'
import { estiloDia } from './fondo'
import { useDeslizar } from './deslizar'

interface Props {
  y: number
  dias: Map<string, Dia>
  turnoPorId: Map<number, Turno>
  onElegirMes: (m: number) => void
  /** 1 = lunes … 7 = domingo */
  primerDia?: number
  /** Deslizar para cambiar de año: +1 siguiente, −1 anterior */
  onMover: (delta: number) => void
}

export function AnioVista({ y, dias, turnoPorId, onElegirMes, primerDia = 1, onMover }: Props) {
  const deslizar = useDeslizar(() => onMover(1), () => onMover(-1))
  return (
    <main className="anio-vista" {...deslizar}>
      {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
        <button key={m} className="mini-mes" onClick={() => onElegirMes(m)} aria-label={`Abrir ${NOMBRES_MES[m - 1]} de ${y}`}>
          <span className="mini-titulo">{NOMBRES_MES[m - 1]}</span>
          <span className="mini-semana">
            {Array.from({ length: 7 }, (_, i) => <span key={i}>{DIAS_SEMANA_CORTOS[(primerDia - 1 + i) % 7]}</span>)}
          </span>
          <span className="mini-cuadricula">
            {cuadriculaMes(y, m, primerDia).map((c) =>
              c.delMes ? (
                <span key={c.iso} className="mini-dia" style={estiloDia(dias.get(c.iso), turnoPorId)}>{c.d}</span>
              ) : (
                <span key={c.iso} className="mini-dia vacio" />
              ),
            )}
          </span>
        </button>
      ))}
    </main>
  )
}
