import { useRef } from 'react'
import { cuadriculaMes, DIAS_SEMANA_CORTOS, numeroSemana } from '../features/calendar/grid'
import { isoDe } from '../formats/shifter/date'
import type { Dia, Festivo, Turno } from '../domain/types'
import type { AjustesVisuales } from './Ajustes'
import { estiloDia, textoLegible, turnosDelDia } from './fondo'
import { useDeslizar } from './deslizar'

interface Props {
  y: number
  m: number
  dias: Map<string, Dia>
  turnoPorId: Map<number, Turno>
  festivos: Map<string, Festivo[]>
  seleccion: string[]
  ajustes: AjustesVisuales
  onDia: (iso: string) => void
  /** Deslizar de derecha a izquierda (+1) o de izquierda a derecha (−1) */
  onMover: (delta: number) => void
  /** Barra de pintar abierta: arrastrar el dedo por los días los pinta */
  pintando?: boolean
  /** `inicio` = true en el primer día del gesto */
  onPintar?: (iso: string, inicio: boolean) => void
  onFinPintar?: () => void
}

/** Cámara pequeña que marca los días con foto. */
function IconoCamara() {
  return (
    <svg className="icono-camara" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M9 3 7.2 5H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.2L15 3H9Zm3 5.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9Zm0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z" />
    </svg>
  )
}

export function MesVista({ y, m, dias, turnoPorId, festivos, seleccion, ajustes, onDia, onMover, pintando, onPintar, onFinPintar }: Props) {
  const deslizar = useDeslizar(() => onMover(1), () => onMover(-1))
  const visitados = useRef<Set<string>>(new Set())
  const isoEn = (x: number, y: number) => (document.elementFromPoint(x, y)?.closest('[data-iso]') as HTMLElement | null)?.dataset.iso ?? null
  const pincel = pintando ? {
    onTouchStart: (e: React.TouchEvent) => {
      visitados.current = new Set()
      const iso = isoEn(e.touches[0].clientX, e.touches[0].clientY)
      if (iso) { visitados.current.add(iso); onPintar?.(iso, true) }
    },
    onTouchMove: (e: React.TouchEvent) => {
      const iso = isoEn(e.touches[0].clientX, e.touches[0].clientY)
      if (iso && !visitados.current.has(iso)) { visitados.current.add(iso); onPintar?.(iso, false) }
    },
    onTouchEnd: (e: React.TouchEvent) => { e.preventDefault(); onFinPintar?.() },
  } : {}
  const primerDia = ajustes.primerDia || 1
  const celdas = cuadriculaMes(y, m, primerDia)
  const n = new Date()
  const hoyIso = isoDe(n.getFullYear(), n.getMonth() + 1, n.getDate())
  const elegidos = new Set(seleccion)
  const semanas = ajustes.numerosSemana
  const columnas = { gridTemplateColumns: semanas ? '22px repeat(7, 1fr)' : 'repeat(7, 1fr)' }
  const cabecera = Array.from({ length: 7 }, (_, i) => (primerDia - 1 + i) % 7) // índice en DIAS_SEMANA_CORTOS

  const hijos: React.ReactNode[] = []
  celdas.forEach((c, i) => {
    const filaVacia = ajustes.ocultarOtrosMeses && celdas.slice(i - (i % 7), i - (i % 7) + 7).every((x) => !x.delMes)
    if (semanas && i % 7 === 0 && !filaVacia) {
      // La semana ISO se toma del jueves de la fila (el día central) para que sea la misma con cualquier primer día
      const centro = celdas[Math.min(i + 3, celdas.length - 1)]
      hijos.push(<span key={'s' + i} className="num-semana" aria-label={`Semana ${numeroSemana(centro.y, centro.m, centro.d)}`}>{numeroSemana(centro.y, centro.m, centro.d)}</span>)
    }
    if (semanas && i % 7 === 0 && filaVacia) hijos.push(<span key={'s' + i} />)
    if (!c.delMes && ajustes.ocultarOtrosMeses) {
      hijos.push(<span key={c.iso} className="celda-oculta" aria-hidden="true" />)
      return
    }
    const dia = dias.get(c.iso)
    const ts = turnosDelDia(dia, turnoPorId)
    const fest = festivos.get(c.iso)
    const clases = ['celda', c.delMes ? '' : 'fuera', c.iso === hoyIso ? 'hoy' : '', elegidos.has(c.iso) ? 'sel' : '', ts.length === 2 ? 'dos' : '', fest ? 'festivo' : '', c.diaSemana >= 6 ? 'finde' : '']
    // Cada línea de cada nota se ve por separado dentro de la celda (como en Shifter)
    const lineas = (dia?.notas ?? []).flatMap((nota) => {
      const ls = nota.texto.split('\n').map((l) => l.trim()).filter(Boolean)
      if (ls.length === 0) return nota.icono ? [nota.icono] : nota.fotos.length > 0 ? [] : ['📝'] // nota solo con foto: no lleva texto, se marca con la cámara junto al número
      return ls.map((l, j) => (j === 0 && nota.icono ? `${nota.icono} ${l}` : l))
    })
    const hayNotas = (dia?.notas.length ?? 0) > 0
    const hayFoto = (dia?.notas ?? []).some((n) => n.fotos.length > 0)
    const numero = (
      <span className="num-fila">
        <span className="num">{c.d}</span>
        {hayFoto && <IconoCamara />}
      </span>
    )
    hijos.push(
      <button
        key={c.iso}
        data-iso={c.iso}
        className={clases.join(' ').replace(/\s+/g, ' ').trim()}
        style={ts.length === 2 ? undefined : estiloDia(dia, turnoPorId)}
        onClick={() => onDia(c.iso)}
        aria-pressed={elegidos.has(c.iso)}
        aria-label={`${c.d} del ${c.m} de ${c.y}${hayFoto ? ', con foto' : ''}${ts.length ? ': ' + ts.map((t) => t.nombre).join(' y ') : ''}${dia?.notas.length ? `, ${dia.notas.length} ${dia.notas.length === 1 ? 'nota' : 'notas'}` : ''}${fest ? `, festivo: ${fest.map((f) => f.nombre).join(', ')}` : ''}`}
      >
        {ts.length === 2 ? (
          <>
            <span className="banda" style={{ background: ts[0].fondo, color: textoLegible(ts[0]) }}>
              {numero}
              <span className="abrev">{ts[0].abreviatura}</span>
            </span>
            <span className="banda" style={{ background: ts[1].fondo, color: textoLegible(ts[1]) }}>
              <span className="abrev">{ts[1].abreviatura}</span>
            </span>
          </>
        ) : (
          <>
            {numero}
            {ts.length === 1 && <span className="abrev">{ts[0].abreviatura}</span>}
          </>
        )}
        {ajustes.notasEnCeldas && lineas.length > 0 && (
          <span className="notas-celda" aria-hidden="true">
            {lineas.map((l, j) => (
              <span key={j} className="nota-celda">{l}</span>
            ))}
          </span>
        )}
        {!ajustes.notasEnCeldas && ajustes.iconoNotas && hayNotas && (
          <span className="icono-nota" aria-hidden="true">📝</span>
        )}
      </button>,
    )
  })

  return (
    <div className="mes-vista" {...(pintando ? {} : deslizar)}>
      <div className="semana-cabecera" style={columnas}>
        {semanas && <span />}
        {cabecera.map((idx, i) => (
          <span key={i} className={idx >= 5 ? 'finde' : ''}>{DIAS_SEMANA_CORTOS[idx]}</span>
        ))}
      </div>
      <div className={'cuadricula' + (pintando ? ' pintando' : '')} style={columnas} {...pincel}>{hijos}</div>
    </div>
  )
}
