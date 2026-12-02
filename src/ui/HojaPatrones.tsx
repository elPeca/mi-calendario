import { useState } from 'react'
import { MAX_TURNOS_POR_DIA, type Patron, type Turno } from '../domain/types'
import { borrarPatron, guardarPatron } from '../storage/repositorio'
import { Hoja } from './Hoja'

interface Props {
  calendarioId: number
  turnos: Turno[]
  patrones: Patron[]
  /** Día que se propone como inicio (el primero seleccionado) */
  inicioPropuesto: string
  diasSeleccionados: number
  onCambio: () => Promise<void>
  onAplicar: (p: Patron, inicio: string, cantidad: number) => Promise<void>
  onCerrar: () => void
}

type Pantalla = { tipo: 'lista' } | { tipo: 'editar'; patron: Patron } | { tipo: 'aplicar'; patron: Patron }

export function HojaPatrones(props: Props) {
  const { calendarioId, turnos, patrones, onCambio, onCerrar } = props
  const [pantalla, setPantalla] = useState<Pantalla>({ tipo: 'lista' })
  const turnoPorId = new Map(turnos.map((t) => [t.id as number, t]))

  if (pantalla.tipo === 'editar') {
    return (
      <EditorPatron
        patron={pantalla.patron} turnos={turnos}
        onCancelar={() => setPantalla({ tipo: 'lista' })}
        onGuardar={async (p) => { await guardarPatron(p); await onCambio(); setPantalla({ tipo: 'lista' }) }}
      />
    )
  }

  if (pantalla.tipo === 'aplicar') {
    return (
      <AplicarPatron
        patron={pantalla.patron} inicioPropuesto={props.inicioPropuesto}
        cantidadPropuesta={props.diasSeleccionados > 1 ? props.diasSeleccionados : Math.max(28, pantalla.patron.pasos.length)}
        onCancelar={() => setPantalla({ tipo: 'lista' })}
        onAplicar={async (inicio, cantidad) => { await props.onAplicar(pantalla.patron, inicio, cantidad); onCerrar() }}
      />
    )
  }

  return (
    <Hoja titulo="Patrones" onCerrar={onCerrar}>
      <p className="ayuda">
        Un patrón es una secuencia de turnos que se repite, por ejemplo «Mañana, Mañana, Tarde, Tarde, Libre, Libre».
        Lo guardas una vez y lo aplicas a las semanas o meses que quieras.
      </p>
      <div className="lista">
        {patrones.length === 0 && <p className="suave">Todavía no tienes patrones.</p>}
        {patrones.map((p) => (
          <div key={p.id} className="fila fila-fija">
            <span className="fila-texto">
              <span>{p.nombre}</span>
              <span className="suave puntos">
                {p.pasos.slice(0, 14).map((paso, i) => (
                  <span key={i} className="punto-turno" style={{ background: turnoPorId.get(paso[0])?.fondo ?? 'transparent' }} />
                ))}
                {p.pasos.length > 14 ? '…' : ''}
                {' '}{p.pasos.length} {p.pasos.length === 1 ? 'día' : 'días'}
              </span>
            </span>
            <button className="boton chico" onClick={() => setPantalla({ tipo: 'aplicar', patron: p })}>Aplicar</button>
            <button className="boton chico" onClick={() => setPantalla({ tipo: 'editar', patron: p })}>Editar</button>
            <button className="boton chico peligro" aria-label={`Borrar ${p.nombre}`}
              onClick={async () => { if (confirm(`¿Borrar el patrón «${p.nombre}»? Los días ya pintados no cambian.`)) { await borrarPatron(p.id as number); await onCambio() } }}>✕</button>
          </div>
        ))}
      </div>
      <button className="boton principal" onClick={() => setPantalla({ tipo: 'editar', patron: { calendarioId, nombre: '', pasos: [[], [], [], [], [], [], []] } })}>+ Nuevo patrón</button>
    </Hoja>
  )
}

function EditorPatron({ patron, turnos, onCancelar, onGuardar }: {
  patron: Patron; turnos: Turno[]; onCancelar: () => void; onGuardar: (p: Patron) => Promise<void>
}) {
  const [nombre, setNombre] = useState(patron.nombre)
  const [pasos, setPasos] = useState<number[][]>(patron.pasos)
  const [error, setError] = useState('')

  const cambiarLongitud = (n: number) => {
    const largo = Math.min(60, Math.max(1, n || 1))
    setPasos((a) => (largo <= a.length ? a.slice(0, largo) : [...a, ...Array.from({ length: largo - a.length }, () => [] as number[])]))
  }
  const alternar = (i: number, id: number) => setPasos((a) => a.map((p, k) => {
    if (k !== i) return p
    if (p.includes(id)) return p.filter((x) => x !== id)
    return p.length < MAX_TURNOS_POR_DIA ? [...p, id] : [p[0], id]
  }))

  const guardar = async () => {
    if (!nombre.trim()) { setError('Escribe un nombre para el patrón.'); return }
    if (pasos.every((p) => p.length === 0)) { setError('Elige al menos un turno en algún día del ciclo.'); return }
    await onGuardar({ ...patron, nombre: nombre.trim(), pasos })
  }

  return (
    <Hoja titulo={patron.id === undefined ? 'Nuevo patrón' : 'Editar patrón'} onCerrar={onCancelar} atras={{ texto: 'Patrones', onClick: onCancelar }}>
      <label className="campo">Nombre
        <input value={nombre} maxLength={40} onChange={(e) => { setNombre(e.target.value); setError('') }} placeholder="Por ejemplo: 2 mañanas, 2 tardes, 2 libres" />
      </label>
      <label className="campo">Días del ciclo (se repite al llegar al final)
        <input type="number" min={1} max={60} value={pasos.length} onChange={(e) => cambiarLongitud(Number(e.target.value))} />
      </label>
      <div className="pasos">
        {pasos.map((paso, i) => (
          <div key={i} className="paso">
            <span className="paso-num">Día {i + 1}</span>
            <div className="chips">
              {turnos.map((t) => {
                const activo = paso.includes(t.id as number)
                return (
                  <button key={t.id} className={'chip chico' + (activo ? ' activo' : '')} style={{ background: t.fondo, color: t.texto }}
                    onClick={() => alternar(i, t.id as number)} aria-pressed={activo}>{t.abreviatura || t.nombre}</button>
                )
              })}
              {paso.length === 0 && <span className="suave">Sin turno</span>}
            </div>
          </div>
        ))}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="boton principal" onClick={guardar}>Guardar patrón</button>
    </Hoja>
  )
}

function AplicarPatron({ patron, inicioPropuesto, cantidadPropuesta, onCancelar, onAplicar }: {
  patron: Patron; inicioPropuesto: string; cantidadPropuesta: number
  onCancelar: () => void; onAplicar: (inicio: string, cantidad: number) => Promise<void>
}) {
  const [inicio, setInicio] = useState(inicioPropuesto)
  const [cantidad, setCantidad] = useState(cantidadPropuesta)
  const valido = /^\d{4}-\d{2}-\d{2}$/.test(inicio) && cantidad >= 1 && cantidad <= 3660
  return (
    <Hoja titulo={`Aplicar «${patron.nombre}»`} onCerrar={onCancelar} atras={{ texto: 'Patrones', onClick: onCancelar }}>
      <p className="ayuda">Se pintarán los turnos del patrón empezando por su primer día. Las notas de esos días se conservan. Podrás deshacerlo.</p>
      <label className="campo">Empieza el día
        <input type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
      </label>
      <label className="campo">Durante cuántos días
        <input type="number" min={1} max={3660} value={cantidad} onChange={(e) => setCantidad(Number(e.target.value))} />
      </label>
      <button className="boton principal" disabled={!valido} onClick={() => void onAplicar(inicio, cantidad)}>Aplicar patrón</button>
    </Hoja>
  )
}
