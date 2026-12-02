import type { Calendario } from '../domain/types'
import { borrarCalendario, crearCalendario, duplicarCalendario, renombrarCalendario } from '../storage/repositorio'
import { Hoja } from './Hoja'

interface Props {
  calendarios: Calendario[]
  activo: number
  onElegir: (id: number) => Promise<void>
  onCambio: () => Promise<void>
  onCerrar: () => void
}

export function HojaCalendarios({ calendarios, activo, onElegir, onCambio, onCerrar }: Props) {
  const pedirNombre = (texto: string, inicial = '') => {
    const n = prompt(texto, inicial)?.trim()
    return n ? n.slice(0, 40) : null
  }

  return (
    <Hoja titulo="Mis calendarios" onCerrar={onCerrar}>
      <p className="ayuda">Cada calendario es independiente, con sus propios turnos, días y patrones.</p>
      <div className="lista">
        {calendarios.map((c) => (
          <div key={c.id} className={'fila fila-fija fila-calendario' + (c.id === activo ? ' activa' : '')}>
            <button className="fila-texto fila-boton" onClick={async () => { await onElegir(c.id as number); onCerrar() }}>
              <span>{c.id === activo ? '✓ ' : ''}{c.nombre}</span>
            </button>
            <div className="botones-calendario">
              <button className="boton chico" onClick={async () => {
                const n = pedirNombre('Nuevo nombre del calendario', c.nombre)
                if (n) { await renombrarCalendario(c.id as number, n); await onCambio() }
              }}>Renombrar</button>
              <button className="boton chico" onClick={async () => {
                const n = pedirNombre('Nombre de la copia', `${c.nombre} (copia)`)
                if (n) { await duplicarCalendario(c.id as number, n); await onCambio() }
              }}>Duplicar</button>
              {calendarios.length > 1 && (
                <button className="boton chico peligro" onClick={async () => {
                  if (!confirm(`¿Borrar el calendario «${c.nombre}» con todos sus días, turnos y fotos? Antes se hace una copia de seguridad interna.`)) return
                  await borrarCalendario(c.id as number)
                  await onCambio()
                }}>Borrar</button>
              )}
            </div>
          </div>
        ))}
      </div>
      <button className="boton principal" onClick={async () => {
        const n = pedirNombre('Nombre del nuevo calendario')
        if (!n) return
        const id = await crearCalendario(n)
        await onCambio()
        await onElegir(id)
        onCerrar()
      }}>+ Nuevo calendario</button>
    </Hoja>
  )
}
