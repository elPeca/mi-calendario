import { useMemo, useState } from 'react'
import type { Dia, Festivo, Turno } from '../domain/types'
import { Hoja } from './Hoja'
import { fechaNumerica } from './formatos'

interface Props {
  dias: Map<string, Dia>
  festivos: Map<string, Festivo[]>
  turnoPorId: Map<number, Turno>
  onIr: (iso: string) => void
  onCerrar: () => void
}

/** Minúsculas y sin tildes, para que «medico» encuentre «Médico». */
const limpio = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

interface Resultado { iso: string; texto: string; tipo: 'nota' | 'festivo'; turnos: Turno[] }

/** Resalta el trozo encontrado (la búsqueda ignora tildes y mayúsculas, pero el texto se muestra tal cual). */
function resaltar(texto: string, q: string) {
  const l = limpio(texto)
  const i = l.indexOf(q)
  if (i < 0 || l.length !== texto.length) return texto
  return <>{texto.slice(0, i)}<mark>{texto.slice(i, i + q.length)}</mark>{texto.slice(i + q.length)}</>
}

export function HojaBuscar({ dias, festivos, turnoPorId, onIr, onCerrar }: Props) {
  const [consulta, setConsulta] = useState('')
  const q = limpio(consulta.trim())

  const resultados = useMemo<Resultado[]>(() => {
    if (q.length === 0) return []
    const r: Resultado[] = []
    for (const d of dias.values()) {
      const ts = d.turnos.map((id) => turnoPorId.get(id)).filter((t): t is Turno => !!t)
      for (const n of d.notas) if (limpio(n.texto).includes(q)) r.push({ iso: d.fecha, texto: n.texto, tipo: 'nota', turnos: ts })
    }
    for (const [iso, fs] of festivos) for (const f of fs) if (limpio(f.nombre).includes(q)) r.push({ iso, texto: f.nombre, tipo: 'festivo', turnos: [] })
    return r.sort((a, b) => (a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : 0))
  }, [q, dias, festivos, turnoPorId])

  return (
    <Hoja titulo="Buscar" onCerrar={onCerrar}>
      <input className="buscador" type="search" autoFocus value={consulta} onChange={(e) => setConsulta(e.target.value)}
        placeholder="Busca en tus notas y festivos…" aria-label="Texto a buscar" />
      {q.length === 0 && <p className="ayuda">Escribe una palabra y verás todos los días que la tienen. Da igual si pones tildes o mayúsculas.</p>}
      {q.length > 0 && resultados.length === 0 && <p className="ayuda">No hay nada con «{consulta.trim()}».</p>}
      {resultados.length > 0 && <p className="ayuda">{resultados.length} {resultados.length === 1 ? 'resultado' : 'resultados'}. Toca uno para ir a ese día.</p>}
      {resultados.slice(0, 200).map((r, i) => (
        <button key={r.iso + i} className="resultado" onClick={() => onIr(r.iso)}>
          <span className="resultado-fecha">
            {fechaNumerica(r.iso)} {r.tipo === 'festivo' && '· festivo'}
            {r.turnos.map((t) => <span key={t.id} className="punto-resultado" style={{ background: t.fondo }} title={t.nombre} />)}
          </span>
          <span className="resultado-texto">{resaltar(r.texto, q)}</span>
        </button>
      ))}
      {resultados.length > 200 && <p className="ayuda">Se muestran los primeros 200. Escribe más letras para afinar.</p>}
    </Hoja>
  )
}
