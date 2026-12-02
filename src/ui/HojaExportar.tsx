import { useState } from 'react'
import type { Dia, Turno } from '../domain/types'
import { crearCsv } from '../formats/csv/csv'
import { crearIcs } from '../formats/ics/ics'
import { crearPdf } from '../formats/pdf/calendarioPdf'
import { NOMBRES_MES } from '../features/calendar/grid'
import { Hoja } from './Hoja'
import { textoLegible } from './fondo'

interface Props {
  y: number
  m: number
  nombreCalendario: string
  dias: Map<string, Dia>
  turnoPorId: Map<number, Turno>
  primerDia: number
  onShifter: () => void
  onCerrar: () => void
}

function descargar(archivo: File) {
  const url = URL.createObjectURL(archivo)
  const a = document.createElement('a')
  a.href = url; a.download = archivo.name
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** Abre el menú de compartir del móvil con el archivo (Archivos, Drive, WhatsApp…); si no existe, lo descarga. */
async function entregar(archivo: File): Promise<string> {
  if (navigator.canShare?.({ files: [archivo] })) {
    try { await navigator.share({ files: [archivo], title: archivo.name }); return '' }
    catch (e) { if (e instanceof DOMException && e.name === 'AbortError') return ''; throw e }
  }
  descargar(archivo)
  return `Archivo «${archivo.name}» descargado.`
}

export function HojaExportar({ y, m, nombreCalendario, dias, turnoPorId, primerDia, onShifter, onCerrar }: Props) {
  const [periodo, setPeriodo] = useState<'mes' | 'anio'>('mes')
  const [soloColor, setSoloColor] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')
  const prefijo = periodo === 'mes' ? `${y}-${String(m).padStart(2, '0')}` : String(y)

  const hacer = async (crear: () => File) => {
    setError(''); setMensaje('')
    try { setMensaje(await entregar(crear())) }
    catch (e) { setError(`No se pudo exportar: ${e instanceof Error ? e.message : 'error desconocido'}.`) }
  }

  const pdf = () => hacer(() => {
    const meses = periodo === 'mes' ? [{ y, m }] : Array.from({ length: 12 }, (_, i) => ({ y, m: i + 1 }))
    const bytes = crearPdf({ nombreCalendario, meses, primerDia, dias, turnoPorId, colorTexto: textoLegible })
    return new File([bytes as BlobPart], `MiCalendario-${prefijo}.pdf`, { type: 'application/pdf' })
  })

  const csv = () => hacer(() =>
    new File(['﻿' + crearCsv(dias, turnoPorId, prefijo)], `MiCalendario-${prefijo}.csv`, { type: 'text/csv' }), // BOM: Excel abre bien las tildes
  )

  const ics = () => hacer(() =>
    new File([crearIcs(nombreCalendario, dias, turnoPorId, prefijo, new Date(), soloColor)], `MiCalendario-${prefijo}.ics`, { type: 'text/calendar' }),
  )

  return (
    <Hoja titulo="Importar y exportar" onCerrar={onCerrar}>
      <h3>Exportar</h3>
      <div className="segmentado" role="group" aria-label="Periodo">
        <button className={periodo === 'mes' ? 'marcada' : ''} aria-pressed={periodo === 'mes'} onClick={() => setPeriodo('mes')}>{NOMBRES_MES[m - 1]} {y}</button>
        <button className={periodo === 'anio' ? 'marcada' : ''} aria-pressed={periodo === 'anio'} onClick={() => setPeriodo('anio')}>Año {y}</button>
      </div>

      <button className="fila" style={{ marginTop: 12 }} onClick={() => void pdf()}>
        <span className="fila-texto"><span>PDF</span><span className="suave">Una página por mes, con colores y notas. Para imprimir o compartir</span></span>
        <span className="suave">›</span>
      </button>
      <button className="fila" style={{ marginTop: 8 }} onClick={() => void csv()}>
        <span className="fila-texto"><span>CSV (Excel)</span><span className="suave">Un renglón por día: fecha, turnos, horas y notas</span></span>
        <span className="suave">›</span>
      </button>
      <div className="fila" style={{ marginTop: 8, flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
        <button style={{ display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left', background: 'none', color: 'inherit', padding: 0 }} onClick={() => void ics()}>
          <span className="fila-texto"><span>Google Calendar / Apple (.ics)</span><span className="suave">Cada turno y cada nota como evento de día completo</span></span>
          <span className="suave">›</span>
        </button>
        <label style={{ display: 'flex', alignItems: 'center', gap: 10, borderTop: '1px solid var(--borde)', paddingTop: 10 }}>
          <input type="checkbox" checked={soloColor} onChange={(e) => setSoloColor(e.target.checked)} style={{ width: 22, height: 22, padding: 0, flex: 'none' }} />
          <span className="fila-texto"><span>Incluir los días que solo llevan color</span><span className="suave">Solo para el archivo .ics. Son turnos sin abreviatura; normalmente no hace falta</span></span>
        </label>
      </div>
      {mensaje && <p className="ayuda" role="status">{mensaje}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <p className="ayuda">Se exporta el calendario «{nombreCalendario}». Las horas solo cuentan en turnos con horario.</p>

      <h3 style={{ marginTop: 20 }}>Importar y exportar con Shifter</h3>
      <button className="fila" onClick={onShifter}>
        <span className="fila-texto"><span>Shifter</span><span className="suave">Importar o exportar un archivo .Shifter</span></span>
        <span className="suave">›</span>
      </button>
    </Hoja>
  )
}
