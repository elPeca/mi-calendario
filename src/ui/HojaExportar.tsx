import { useState } from 'react'
import { createPortal } from 'react-dom'
import type { Dia, Turno } from '../domain/types'
import { crearCsv } from '../formats/csv/csv'
import { cuadriculaMes, DIAS_SEMANA_CORTOS, NOMBRES_MES } from '../features/calendar/grid'
import { Hoja } from './Hoja'
import { estiloDia, turnosDelDia } from './fondo'

interface Props {
  y: number
  m: number
  nombreCalendario: string
  dias: Map<string, Dia>
  turnoPorId: Map<number, Turno>
  primerDia: number
  onCerrar: () => void
}

function descargar(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = nombre
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** Páginas para imprimir: un mes por página, con los colores de los turnos y las notas. */
function Impresion({ meses, y, nombreCalendario, dias, turnoPorId, primerDia }: { meses: number[]; y: number; nombreCalendario: string; dias: Map<string, Dia>; turnoPorId: Map<number, Turno>; primerDia: number }) {
  const cab = Array.from({ length: 7 }, (_, i) => DIAS_SEMANA_CORTOS[(primerDia - 1 + i) % 7])
  return createPortal(
    <div id="impresion">
      {meses.map((m) => {
        const celdas = cuadriculaMes(y, m, primerDia)
        const semanas = celdas.length / 7
        return (
          <section key={m} className="pagina-impresa">
            <h1>{NOMBRES_MES[m - 1]} {y} <small>· {nombreCalendario}</small></h1>
            <table>
              <thead><tr>{cab.map((c) => <th key={c}>{c}</th>)}</tr></thead>
              <tbody>
                {Array.from({ length: semanas }, (_, s) => (
                  <tr key={s}>
                    {celdas.slice(s * 7, s * 7 + 7).map((c) => {
                      const d = dias.get(c.iso)
                      const ts = turnosDelDia(d, turnoPorId)
                      return (
                        <td key={c.iso} className={c.delMes ? '' : 'fuera'} style={c.delMes ? estiloDia(d, turnoPorId) : undefined}>
                          <b>{c.d}</b>
                          {c.delMes && ts.map((t) => <div key={t.id} className="imp-turno">{t.abreviatura || t.nombre}</div>)}
                          {c.delMes && d?.notas.map((n) => <div key={n.id} className="imp-nota">{n.texto}</div>)}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )
      })}
    </div>,
    document.body,
  )
}

export function HojaExportar({ y, m, nombreCalendario, dias, turnoPorId, primerDia, onCerrar }: Props) {
  const [periodo, setPeriodo] = useState<'mes' | 'anio'>('mes')
  const [imprimiendo, setImprimiendo] = useState(false)
  const prefijo = periodo === 'mes' ? `${y}-${String(m).padStart(2, '0')}` : String(y)
  const meses = periodo === 'mes' ? [m] : Array.from({ length: 12 }, (_, i) => i + 1)

  const csv = () => {
    const texto = '﻿' + crearCsv(dias, turnoPorId, prefijo) // BOM: Excel abre bien las tildes
    descargar(new Blob([texto], { type: 'text/csv;charset=utf-8' }), `MiCalendario-${prefijo}.csv`)
  }

  const pdf = () => {
    setImprimiendo(true)
    document.body.classList.add('imprimiendo')
    // Esperamos a que se pinte la página impresa y abrimos la impresión (ahí se elige «Guardar como PDF» o compartir)
    setTimeout(() => {
      window.print()
      document.body.classList.remove('imprimiendo')
      setImprimiendo(false)
    }, 300)
  }

  return (
    <Hoja titulo="Exportar" onCerrar={onCerrar}>
      <div className="segmentado" role="group" aria-label="Periodo">
        <button className={periodo === 'mes' ? 'marcada' : ''} aria-pressed={periodo === 'mes'} onClick={() => setPeriodo('mes')}>{NOMBRES_MES[m - 1]} {y}</button>
        <button className={periodo === 'anio' ? 'marcada' : ''} aria-pressed={periodo === 'anio'} onClick={() => setPeriodo('anio')}>Año {y}</button>
      </div>

      <button className="fila" style={{ marginTop: 12 }} onClick={pdf}>
        <span className="fila-texto"><span>PDF para imprimir o compartir</span><span className="suave">Se abre la impresión del móvil; elige «Guardar como PDF» o compartir</span></span>
        <span className="suave">›</span>
      </button>
      <button className="fila" style={{ marginTop: 8 }} onClick={csv}>
        <span className="fila-texto"><span>Tabla CSV (Excel)</span><span className="suave">Un renglón por día: fecha, turnos, horas y notas</span></span>
        <span className="suave">›</span>
      </button>
      <p className="ayuda">Se exporta el calendario «{nombreCalendario}». Las horas solo cuentan en turnos con horario.</p>
      {imprimiendo && <Impresion meses={meses} y={y} nombreCalendario={nombreCalendario} dias={dias} turnoPorId={turnoPorId} primerDia={primerDia} />}
    </Hoja>
  )
}
