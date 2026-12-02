import { useRef } from 'react'
import type { Turno } from '../domain/types'
import { textoLegible } from './fondo'

export interface Pincel {
  /** null = goma de borrar */
  turnoId: number | null
}

interface Props {
  abierta: boolean
  turnos: Turno[]
  pincel: Pincel
  onPincel: (p: Pincel) => void
  onAbrir: () => void
  onCerrar: () => void
}

/**
 * Barra de pintar (como en Shifter): se abre arrastrando el dedo de abajo a arriba sobre la lengüeta
 * (o tocándola). Con ella abierta, cada día que toques se pinta con el turno elegido.
 */
export function BarraPintar({ abierta, turnos, pincel, onPincel, onAbrir, onCerrar }: Props) {
  const inicio = useRef<number | null>(null)
  const gesto = {
    onTouchStart: (e: React.TouchEvent) => { inicio.current = e.touches[0].clientY },
    onTouchEnd: (e: React.TouchEvent) => {
      if (inicio.current === null) return
      const dy = e.changedTouches[0].clientY - inicio.current
      inicio.current = null
      if (dy < -30 && !abierta) onAbrir()
      else if (dy > 30 && abierta) onCerrar()
    },
  }

  if (!abierta) {
    return (
      <button className="lengueta" onClick={onAbrir} aria-label="Abrir la barra de pintar días" {...gesto}>
        <span className="lengueta-raya" /> <span>Pintar</span>
      </button>
    )
  }

  return (
    <section className="barra-pintar" aria-label="Pintar días" {...gesto}>
      <div className="barra-pintar-cabecera">
        <span className="suave">Elige un color</span>
        <button className="boton chico" onClick={onCerrar}>Listo</button>
      </div>
      <div className="pinceles">
        {turnos.map((t) => {
          const activo = pincel.turnoId === t.id
          return (
            <button key={t.id} className={'pincel' + (activo ? ' activo' : '')} aria-pressed={activo}
              style={{ background: t.fondo, color: textoLegible(t) }} onClick={() => onPincel({ ...pincel, turnoId: t.id as number })}>
              {t.abreviatura || t.nombre}
            </button>
          )
        })}
        <button className={'pincel goma' + (pincel.turnoId === null ? ' activo' : '')} aria-pressed={pincel.turnoId === null}
          onClick={() => onPincel({ ...pincel, turnoId: null })}>⌫ Borrar</button>
      </div>
      <p className="ayuda sin-margen">Toca un día para pintarlo. Si ya tiene un turno, el nuevo se añade como segundo. Toca otra vez el mismo color para quitarlo.</p>
    </section>
  )
}
