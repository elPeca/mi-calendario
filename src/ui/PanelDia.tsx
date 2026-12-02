import { Miniaturas } from './Miniaturas'
import type { Dia, Festivo, Nota, Turno } from '../domain/types'

interface Props {
  /** Fechas elegidas, ordenadas */
  fechas: string[]
  dias: Map<string, Dia>
  turnos: Turno[]
  /** Festivos del día elegido (solo cuando hay un único día elegido) */
  festivos: Festivo[]
  onNuevoFestivo: () => void
  onQuitarFestivo: (id: number) => void
  hayPortapapeles: boolean
  abarcaPortapapeles: number
  onTurno: (turnoId: number) => void
  onCopiar: () => void
  onCortar: () => void
  onPegar: () => void
  onBorrar: () => void
  onPatron: () => void
  onNota: (nota: Nota | null) => void
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
export function textoFecha(iso: string): string {
  return `${Number(iso.slice(8))} de ${MESES[Number(iso.slice(5, 7)) - 1]}`
}

export function PanelDia(p: Props) {
  if (p.fechas.length === 0) {
    return (
      <section className="panel">
        <p className="ayuda sin-margen">Modo «Varios»: toca todos los días que quieras para ponerles turnos a la vez, copiarlos o pegarlos.</p>
        {p.hayPortapapeles && <p className="ayuda sin-margen">Hay {p.abarcaPortapapeles} {p.abarcaPortapapeles === 1 ? 'día copiado' : 'días copiados'}: elige dónde pegarlos.</p>}
      </section>
    )
  }

  const uno = p.fechas.length === 1 ? p.fechas[0] : null
  const dia = uno ? p.dias.get(uno) : undefined
  const titulo = uno ? textoFecha(uno) : `${p.fechas.length} días elegidos`

  return (
    <section className="panel" aria-live="polite">
      <p className="panel-titulo">{titulo}<span className="ayuda"> · máximo 2 turnos por día</span></p>
      {uno && (
        <div className="notas notas-arriba">
          {p.festivos.map((f) => (
            <div key={f.id} className="nota festivo-fila">
              <span className="nota-icono">🎌</span>
              <span className="nota-linea">{f.nombre}</span>
              <button className="boton chico peligro" onClick={() => p.onQuitarFestivo(f.id as number)} aria-label={`Quitar festivo ${f.nombre}`}>✕</button>
            </div>
          ))}
          {(dia?.notas ?? []).map((n) => (
            <div key={n.id} className="nota-con-fotos">
              <button className="nota" onClick={() => p.onNota(n)}>
                <span className="nota-icono">{n.icono ?? '•'}</span>
                <span className="nota-linea">{n.texto || 'Foto'}</span>
              </button>
              <Miniaturas ids={n.fotos} />
            </div>
          ))}
          <div className="herramientas">
            <button className="boton chico" onClick={() => p.onNota(null)}>+ Nota</button>
            <button className="boton chico" onClick={p.onNuevoFestivo}>+ Festivo</button>
          </div>
        </div>
      )}
      <div className="chips">
        {p.turnos.map((t) => {
          const activo = p.fechas.every((f) => p.dias.get(f)?.turnos.includes(t.id as number))
          return (
            <button key={t.id} className={'chip' + (activo ? ' activo' : '')} style={{ background: t.fondo, color: t.texto }}
              onClick={() => p.onTurno(t.id as number)} aria-pressed={activo}>
              {activo ? '✓ ' : ''}{t.nombre}
            </button>
          )
        })}
      </div>

      <div className="herramientas">
        <button className="boton chico" onClick={p.onCopiar}>Copiar</button>
        <button className="boton chico" onClick={p.onCortar}>Cortar</button>
        <button className="boton chico" onClick={p.onPegar} disabled={!p.hayPortapapeles}>Pegar{p.hayPortapapeles ? ` (${p.abarcaPortapapeles})` : ''}</button>
        <button className="boton chico" onClick={p.onPatron}>Patrón</button>
        <button className="boton chico peligro" onClick={p.onBorrar}>Quitar turnos</button>
      </div>

      {p.hayPortapapeles && <p className="ayuda sin-margen">Pegar empieza en {textoFecha(p.fechas[0])}. Las fotos no se copian.</p>}
    </section>
  )
}
