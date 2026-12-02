import { useEffect, useMemo, useState } from 'react'
import type { Dia, Turno } from '../domain/types'
import { previsualizar } from '../formats/shifter/convertir'
import { exportarShifter, type ResultadoExportacion } from '../formats/shifter/exportar'
import { ArchivoNoValido, leerShifter, type ArchivoShifter } from '../formats/shifter/leer'
import { cargarSql } from '../formats/shifter/sqlNavegador'
import type { ModoConflicto, Plan } from '../features/importacion/plan'
import { calcularPlan, importarShifter } from '../storage/importarShifter'
import { obtenerFoto } from '../storage/repositorio'
import { Hoja } from './Hoja'

interface Props {
  calendarioId: number
  nombreCalendario: string
  turnos: Turno[]
  dias: Map<string, Dia>
  onTerminado: (calendarioId: number, primeraFecha: string | null) => Promise<void>
  onCerrar: () => void
}

type Pantalla = 'menu' | 'importar' | 'exportar'

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
export function fechaLarga(iso: string): string {
  return `${Number(iso.slice(8))} de ${MESES[Number(iso.slice(5, 7)) - 1]} de ${iso.slice(0, 4)}`
}

export function HojaShifter(props: Props) {
  const [pantalla, setPantalla] = useState<Pantalla>('menu')
  if (pantalla === 'importar') return <Importar {...props} onAtras={() => setPantalla('menu')} />
  if (pantalla === 'exportar') return <Exportar {...props} onAtras={() => setPantalla('menu')} />
  return (
    <Hoja titulo="Shifter" onCerrar={props.onCerrar}>
      <p className="ayuda">Trae tus datos desde Shifter o llévatelos de vuelta. Tus archivos originales nunca se modifican.</p>
      <button className="fila" onClick={() => setPantalla('importar')}>
        <span className="fila-texto"><span>Importar desde Shifter</span><span className="suave">Elige un archivo .Shifter y las fechas que quieres traer</span></span>
        <span className="suave">›</span>
      </button>
      <button className="fila" onClick={() => setPantalla('exportar')} style={{ marginTop: 8 }}>
        <span className="fila-texto"><span>Exportar a Shifter</span><span className="suave">Crea un archivo .Shifter con las fechas que elijas</span></span>
        <span className="suave">›</span>
      </button>
    </Hoja>
  )
}

// ---------------------------------------------------------------- Importar

function Importar({ calendarioId, nombreCalendario, onTerminado, onCerrar, onAtras }: Props & { onAtras: () => void }) {
  const [archivo, setArchivo] = useState<{ nombre: string; datos: ArchivoShifter } | null>(null)
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [destino, setDestino] = useState<'actual' | 'nuevo'>('actual')
  const [modo, setModo] = useState<ModoConflicto>('omitir')
  const [plan, setPlan] = useState<Plan | null>(null)
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [resultado, setResultado] = useState<Plan['estadisticas'] | null>(null)

  const vista = useMemo(() => (archivo && desde && hasta && desde <= hasta ? previsualizar(archivo.datos, desde, hasta) : null), [archivo, desde, hasta])
  const rango = useMemo(() => (archivo ? previsualizar(archivo.datos, '0001-01-01', '9999-12-31').rangoArchivo : null), [archivo])

  useEffect(() => {
    let vivo = true
    if (!vista) { setPlan(null); return }
    void calcularPlan(vista, destino === 'actual' ? calendarioId : null, modo).then((p) => { if (vivo) setPlan(p) })
    return () => { vivo = false }
  }, [vista, destino, modo, calendarioId])

  const elegirArchivo = async (lista: FileList | null) => {
    const f = lista?.[0]
    if (!f) return
    setError(''); setResultado(null)
    try {
      const SQL = await cargarSql()
      const datos = leerShifter(SQL, new Uint8Array(await f.arrayBuffer()))
      const r = previsualizar(datos, '0001-01-01', '9999-12-31').rangoArchivo
      setArchivo({ nombre: f.name, datos })
      setDesde(r?.desde ?? ''); setHasta(r?.hasta ?? '')
    } catch (e) {
      setArchivo(null)
      setError(e instanceof ArchivoNoValido ? e.message : 'No se pudo leer el archivo.')
    }
  }

  const importar = async () => {
    if (!vista || !plan) return
    if (plan.destructivo) {
      const partes = []
      if (plan.estadisticas.diasActualizados) partes.push(`${plan.estadisticas.diasActualizados} días existentes se actualizarán`)
      if (plan.estadisticas.diasBorrados) partes.push(`${plan.estadisticas.diasBorrados} días existentes se borrarán`)
      if (!confirm(`${partes.join(' y ')}. Antes se guardará una copia interna de seguridad. ¿Continuar?`)) return
    }
    setOcupado(true); setError('')
    try {
      const r = await importarShifter(vista, { calendarioId: destino === 'actual' ? calendarioId : null, nombreNuevo: archivo?.datos.calendarios[0]?.nombre ? String(archivo.datos.calendarios[0].nombre) : 'Importado de Shifter' }, modo)
      setResultado(r.estadisticas)
      await onTerminado(r.calendarioId, vista.dias[0]?.fecha ?? null)
    } catch (e) {
      setError(`No se pudo importar: ${e instanceof Error ? e.message : 'error desconocido'}. No se ha cambiado nada.`)
    } finally {
      setOcupado(false)
    }
  }

  if (resultado) {
    return (
      <Hoja titulo="Importación terminada" onCerrar={onCerrar}>
        <ul className="resumen">
          <li><b>{resultado.diasNuevos}</b> días nuevos</li>
          {resultado.diasActualizados > 0 && <li><b>{resultado.diasActualizados}</b> días actualizados</li>}
          {resultado.diasOmitidos > 0 && <li><b>{resultado.diasOmitidos}</b> días omitidos porque ya existían</li>}
          {resultado.diasBorrados > 0 && <li><b>{resultado.diasBorrados}</b> días sustituidos</li>}
          <li><b>{resultado.turnosNuevos}</b> turnos nuevos ({resultado.turnosReutilizados} ya existían)</li>
          {resultado.festivosNuevos > 0 && <li><b>{resultado.festivosNuevos}</b> festivos</li>}
          {resultado.patronesNuevos > 0 && <li><b>{resultado.patronesNuevos}</b> patrones</li>}
        </ul>
        <button className="boton principal" onClick={onCerrar}>Ver el calendario</button>
      </Hoja>
    )
  }

  return (
    <Hoja titulo="Importar de Shifter" onCerrar={onCerrar} atras={{ texto: 'Atrás', onClick: onAtras }}>
      <label className="boton" style={{ display: 'block', cursor: 'pointer' }}>
        {archivo ? `Archivo: ${archivo.nombre}` : 'Elegir archivo .Shifter'}
        <input type="file" hidden onChange={(e) => void elegirArchivo(e.target.files)} />
      </label>
      {error && <p className="error" role="alert">{error}</p>}

      {archivo && rango && (
        <>
          <p className="ayuda" style={{ marginTop: 12 }}>
            Calendario «{String(archivo.datos.calendarios[0]?.nombre ?? 'sin nombre')}». Tiene datos del {fechaLarga(rango.desde)} al {fechaLarga(rango.hasta)}.
          </p>
          <div className="horas">
            <label>Desde <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
            <label>Hasta (incluido) <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} /></label>
          </div>
          {desde > hasta && <p className="error" role="alert">La fecha «Desde» no puede ser posterior a «Hasta».</p>}
        </>
      )}
      {archivo && !rango && <p className="ayuda">El archivo no tiene ningún día con datos.</p>}

      {vista && (
        <>
          <h3>Vista previa del intervalo</h3>
          <ul className="resumen">
            <li><b>{vista.dias.length}</b> días con datos ({vista.resumen.diasConTurno} con turno, {vista.resumen.diasConDosTurnos} con dos turnos)</li>
            <li><b>{vista.resumen.notas}</b> notas, <b>{vista.resumen.fotos}</b> fotos</li>
            <li><b>{vista.turnos.length}</b> turnos: {vista.turnos.map((t) => t.turno.nombre).join(', ') || 'ninguno'}</li>
            <li><b>{vista.resumen.festivos}</b> festivos, <b>{vista.resumen.patrones}</b> patrones</li>
            {vista.rangoArchivo && vista.resumen.diasEnArchivo > vista.resumen.diasEnIntervalo && (
              <li className="suave">{vista.resumen.diasEnArchivo - vista.resumen.diasEnIntervalo} días del archivo quedan fuera del intervalo y no se importan.</li>
            )}
          </ul>
          {vista.avisos.map((a, i) => <p key={i} className="aviso">{a}</p>)}
          {vista.noInterpretado.length > 0 && (
            <details className="aviso">
              <summary>{vista.noInterpretado.length} cosas no se han podido interpretar</summary>
              <ul>{vista.noInterpretado.map((n, i) => <li key={i}>{n}</li>)}</ul>
            </details>
          )}

          <h3>Dónde importar</h3>
          <label className="interruptor"><input type="radio" name="destino" checked={destino === 'actual'} onChange={() => setDestino('actual')} /> En «{nombreCalendario}» (el calendario actual)</label>
          <label className="interruptor"><input type="radio" name="destino" checked={destino === 'nuevo'} onChange={() => setDestino('nuevo')} /> En un calendario nuevo</label>

          {destino === 'actual' && (
            <>
              <h3>Si ya hay datos esos días</h3>
              <label className="interruptor"><input type="radio" name="modo" checked={modo === 'omitir'} onChange={() => setModo('omitir')} /> Omitir los días que ya existen</label>
              <label className="interruptor"><input type="radio" name="modo" checked={modo === 'actualizar'} onChange={() => setModo('actualizar')} /> Actualizar los días que coinciden</label>
              <label className="interruptor"><input type="radio" name="modo" checked={modo === 'sustituir'} onChange={() => setModo('sustituir')} /> Sustituir todo el intervalo elegido</label>
            </>
          )}

          {plan && (
            <p className={plan.destructivo ? 'aviso fuerte' : 'ayuda'} style={{ marginTop: 14 }}>
              Se crearán {plan.estadisticas.diasNuevos} días nuevos
              {plan.estadisticas.diasActualizados > 0 && `, se actualizarán ${plan.estadisticas.diasActualizados}`}
              {plan.estadisticas.diasOmitidos > 0 && `, se omitirán ${plan.estadisticas.diasOmitidos} que ya existen`}
              {plan.estadisticas.diasBorrados > 0 && `, se borrarán ${plan.estadisticas.diasBorrados} existentes del intervalo`}
              . {plan.estadisticas.turnosNuevos} turnos nuevos y {plan.estadisticas.turnosReutilizados} que ya tenías.
              {plan.destructivo && ' Antes de cambiar nada se guarda una copia interna de seguridad.'}
            </p>
          )}
          <button className="boton principal" disabled={ocupado || !plan || (vista.dias.length === 0 && vista.festivos.length === 0 && vista.patrones.length === 0)} onClick={() => void importar()}>
            {ocupado ? 'Importando…' : 'Importar'}
          </button>
        </>
      )}
    </Hoja>
  )
}

// ---------------------------------------------------------------- Exportar

function Exportar({ nombreCalendario, turnos, dias, onCerrar, onAtras }: Props & { onAtras: () => void }) {
  const fechas = useMemo(() => [...dias.keys()].sort(), [dias])
  const [desde, setDesde] = useState(fechas[0] ?? '')
  const [hasta, setHasta] = useState(fechas[fechas.length - 1] ?? '')
  const [resultado, setResultado] = useState<{ r: ResultadoExportacion; url: string; nombre: string } | null>(null)
  const [error, setError] = useState('')

  useEffect(() => () => { if (resultado) URL.revokeObjectURL(resultado.url) }, [resultado])

  const enIntervalo = fechas.filter((f) => f >= desde && f <= hasta).length

  const generar = async () => {
    setError('')
    try {
      const SQL = await cargarSql()
      const fotos = new Map<number, Uint8Array>()
      for (const d of dias.values()) {
        if (d.fecha < desde || d.fecha > hasta) continue
        for (const n of d.notas) for (const id of n.fotos) {
          const blob = await obtenerFoto(id)
          if (blob) fotos.set(id, new Uint8Array(await blob.arrayBuffer()))
        }
      }
      const r = exportarShifter(SQL, { nombreCalendario, turnos, dias: [...dias.values()], desde, hasta, fotos })
      const url = URL.createObjectURL(new Blob([r.bytes as BlobPart], { type: 'application/octet-stream' }))
      const limpio = nombreCalendario.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'calendario'
      setResultado({ r, url, nombre: `${limpio}.Shifter` })
    } catch (e) {
      setError(`No se pudo crear el archivo: ${e instanceof Error ? e.message : 'error desconocido'}.`)
    }
  }

  return (
    <Hoja titulo="Exportar a Shifter" onCerrar={onCerrar} atras={{ texto: 'Atrás', onClick: onAtras }}>
      <p className="aviso fuerte">
        Función en pruebas: el archivo todavía no se ha comprobado en Shifter PRO. Impórtalo primero en un calendario de prueba de Shifter, nunca en el tuyo de verdad, y comprueba que todo aparece bien.
      </p>
      {fechas.length === 0 ? (
        <p className="ayuda">Este calendario todavía no tiene días con turnos o notas.</p>
      ) : (
        <>
          <div className="horas">
            <label>Desde <input type="date" value={desde} onChange={(e) => { setDesde(e.target.value); setResultado(null) }} /></label>
            <label>Hasta (incluido) <input type="date" value={hasta} onChange={(e) => { setHasta(e.target.value); setResultado(null) }} /></label>
          </div>
          <p className="ayuda" style={{ marginTop: 10 }}>
            {desde <= hasta ? `${enIntervalo} días de «${nombreCalendario}» entre el ${fechaLarga(desde)} y el ${fechaLarga(hasta)}, y ${turnos.length} turnos.` : 'La fecha «Desde» no puede ser posterior a «Hasta».'}
          </p>
          <button className="boton principal" disabled={desde > hasta || enIntervalo === 0} onClick={() => void generar()}>Crear archivo .Shifter</button>
        </>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {resultado && (
        <>
          <a className="boton principal enlace" href={resultado.url} download={resultado.nombre}>Guardar «{resultado.nombre}»</a>
          <p className="ayuda" style={{ marginTop: 10 }}>{resultado.r.diasExportados} días y {resultado.r.turnosExportados} turnos exportados. Lo que no se conserva:</p>
          <ul className="resumen">{resultado.r.avisos.map((a, i) => <li key={i}>{a}</li>)}</ul>
        </>
      )}
    </Hoja>
  )
}
