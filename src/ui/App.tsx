import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Calendario, Dia, Festivo, Nota, Patron, Turno } from '../domain/types'
import { mesMas, NOMBRES_MES } from '../features/calendar/grid'
import {
  alternarTurno, aplicarPatron, borrarDias, copiar, cortar, inversoDe, pegar, pintarDia, accionPincel, type AccionPincel,
  type CambiosDias, type Portapapeles,
} from '../features/dias/operaciones'
import { isoDe } from '../formats/shifter/date'
import { añadirFestivo, borrarFestivo, borrarFotos, cargarCalendario, guardarCambios, iniciarDatos, listarCalendarios } from '../storage/repositorio'
import { AnioVista } from './AnioVista'
import { Ajustes, aplicarAjustes, leerAjustes, POR_DEFECTO, type AjustesVisuales } from './Ajustes'
import { fechaNumerica } from './formatos'
import { BarraPintar, type Pincel } from './BarraPintar'
import { HojaBuscar } from './HojaBuscar'
import { HojaCalendarios } from './HojaCalendarios'
import { HojaNota } from './HojaNota'
import { HojaPatrones } from './HojaPatrones'
import { HojaTurnos } from './HojaTurnos'
import { MesVista } from './MesVista'
import { PanelDia, textoFecha } from './PanelDia'
import { Hoja } from './Hoja'
import type { ReactNode } from 'react'

/** Un solo día tocado: se abre en una hoja (como en Shifter). Varios días: panel de abajo. */
function ContenedorPanel({ abierto, titulo, onCerrar, children }: { abierto: boolean; titulo: string; onCerrar: () => void; children: ReactNode }) {
  return abierto ? <Hoja titulo={titulo} onCerrar={onCerrar}>{children}</Hoja> : <>{children}</>
}

// La pantalla de Shifter lleva sql.js (más de 600 KB): solo se carga cuando se abre.
import { diasCercanos, guardarInstantanea, leerInstantanea } from './arranque'
import { HojaCopia } from './HojaCopia'
import { HojaExportar } from './HojaExportar'
import { HojaEstadisticas } from './HojaEstadisticas'
const HojaShifter = lazy(() => import('./HojaShifter').then((m) => ({ default: m.HojaShifter })))

type Vista = 'mes' | 'anio'
type Hoja = 'turnos' | 'patrones' | 'calendarios' | 'ajustes' | 'shifter' | 'buscar' | 'copia' | 'estadisticas' | 'exportar' | null

const CLAVE_ACTIVO = 'mi-calendario:calendario-activo'

function hoy() {
  const n = new Date()
  return { y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate() }
}

export function App() {
  // Lo último que se vio, para pintar el calendario al instante mientras carga la base de datos
  const [previa] = useState(leerInstantanea)
  const [listo, setListo] = useState(false)
  const [falloCarga, setFalloCarga] = useState(false)
  const [calendarios, setCalendarios] = useState<Calendario[]>(previa?.calendarios ?? [])
  const [calendarioId, setCalendarioId] = useState<number | null>(previa?.calendarioId ?? null)
  const [turnos, setTurnos] = useState<Turno[]>(previa?.turnos ?? [])
  const [patrones, setPatrones] = useState<Patron[]>([])
  const [festivos, setFestivos] = useState<Festivo[]>(previa?.festivos ?? [])
  const [dias, setDias] = useState<Map<string, Dia>>(() => new Map((previa?.dias ?? []).map((d) => [d.fecha, d])))
  const [vista, setVista] = useState<Vista>('mes')
  const [{ y, m }, setMes] = useState(() => ({ y: hoy().y, m: hoy().m }))
  const [seleccion, setSeleccion] = useState<string[]>([])
  const [modoVarios, setModoVarios] = useState(false)
  const [pintando, setPintando] = useState(false)
  const pintadoAntes = useRef(false)
  const ultimoToquePintar = useRef(0)
  const accionArrastre = useRef<AccionPincel>('poner')
  const [pincel, setPincel] = useState<Pincel>({ turnoId: null })
  const [clip, setClip] = useState<Portapapeles | null>(null)
  const [hoja, setHoja] = useState<Hoja>(null)
  const [editandoNota, setEditandoNota] = useState<{ fecha: string; nota: Nota | null } | null>(null)
  const [ajustes, setAjustes] = useState<AjustesVisuales>(leerAjustes)
  const [hayDeshacer, setHayDeshacer] = useState(false)
  const pilaDeshacer = useRef<CambiosDias[]>([])

  useEffect(() => { aplicarAjustes(ajustes) }, [ajustes])
  // Con «Modo oscuro: Auto» se sigue el modo del iPhone al cambiar
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const alCambiar = () => setAjustes((a) => ({ ...a }))
    mq.addEventListener('change', alCambiar)
    return () => mq.removeEventListener('change', alCambiar)
  }, [])
  // Si el ajuste está desactivado, los días que ya tienen turno se dejan como están
  const respetarTurnos = (cambios: CambiosDias): CambiosDias => {
    if (ajustes.sobrescribirTurnos) return cambios
    const r: CambiosDias = new Map()
    for (const [f, d] of cambios) if (!((dias.get(f)?.turnos.length ?? 0) > 0)) r.set(f, d)
    return r
  }

  const recargar = useCallback(async (id: number) => {
    const d = await cargarCalendario(id)
    setTurnos(d.turnos); setDias(d.dias); setPatrones(d.patrones); setFestivos(d.festivos)
  }, [])

  const recargarCalendarios = useCallback(async (preferido?: number): Promise<number> => {
    const lista = await listarCalendarios()
    setCalendarios(lista)
    const guardado = Number(localStorage.getItem(CLAVE_ACTIVO))
    const candidatos = [preferido, guardado]
    const id = candidatos.find((c) => c !== undefined && lista.some((x) => x.id === c)) ?? (lista[0].id as number)
    localStorage.setItem(CLAVE_ACTIVO, String(id))
    setCalendarioId(id)
    return id
  }, [])

  useEffect(() => {
    let vivo = true
    ;(async () => {
      await iniciarDatos()
      const id = await recargarCalendarios()
      if (vivo) await recargar(id)
      if (vivo) setListo(true)
    })().catch((e) => { console.error(e); if (vivo) setFalloCarga(true) })
    return () => { vivo = false }
  }, [recargar, recargarCalendarios])

  useEffect(() => {
    if (!listo || calendarioId === null) return
    guardarInstantanea({ calendarios, calendarioId, turnos, dias: diasCercanos(dias.values()), festivos })
  }, [listo, calendarios, calendarioId, turnos, dias, festivos])

  const turnoPorId = useMemo(() => new Map(turnos.map((t) => [t.id as number, t])), [turnos])
  const fechas = useMemo(() => [...seleccion].sort(), [seleccion])

  /** Guarda cambios de días y apunta cómo deshacerlos. */
  const aplicar = useCallback(async (cambios: CambiosDias, mismoPaso = false) => {
    if (calendarioId === null || cambios.size === 0) return
    const inverso = inversoDe(dias, cambios)
    const cima = pilaDeshacer.current[pilaDeshacer.current.length - 1]
    // Varios días de un mismo arrastre = un solo «deshacer»
    if (mismoPaso && cima) { for (const [f, d] of inverso) if (!cima.has(f)) cima.set(f, d) }
    else pilaDeshacer.current.push(inverso)
    if (pilaDeshacer.current.length > 30) pilaDeshacer.current.shift()
    setHayDeshacer(true)
    await guardarCambios(calendarioId, cambios)
    await recargar(calendarioId)
  }, [calendarioId, dias, recargar])

  const deshacer = async () => {
    const inverso = pilaDeshacer.current.pop()
    setHayDeshacer(pilaDeshacer.current.length > 0)
    if (!inverso || calendarioId === null) return
    await guardarCambios(calendarioId, inverso)
    await recargar(calendarioId)
  }

  const elegirCalendario = async (id: number) => {
    localStorage.setItem(CLAVE_ACTIVO, String(id))
    setCalendarioId(id)
    setSeleccion([]); setClip(null)
    pilaDeshacer.current = []; setHayDeshacer(false)
    await recargar(id)
  }

  const cambioCalendarios = async () => {
    const id = await recargarCalendarios(calendarioId ?? undefined)
    if (id !== calendarioId) await elegirCalendario(id)
    else await recargar(id)
  }

  const tocarDia = (iso: string) => {
    if (pintando && calendarioId !== null) {
      if (Date.now() - ultimoToquePintar.current < 700) return // ya lo pintó el gesto táctil
      void aplicar(pintarDia(calendarioId, dias, iso, pincel.turnoId))
      return
    }
    setSeleccion((a) => {
      if (modoVarios) return a.includes(iso) ? a.filter((x) => x !== iso) : [...a, iso]
      return [iso]
    })
  }

  const abrirPintar = () => {
    setSeleccion([]); setModoVarios(false); setPintando(true)
    // La primera vez, el pincel es el primer turno; después se recuerda el último (o la goma)
    if (!pintadoAntes.current) setPincel((p) => ({ ...p, turnoId: (turnos[0]?.id as number | undefined) ?? null }))
    pintadoAntes.current = true
  }

  /** Gesto táctil sobre el calendario con la barra de pintar abierta (un toque o arrastrar por varios días). */
  const pintarConDedo = (iso: string, inicio: boolean) => {
    if (calendarioId === null) return
    ultimoToquePintar.current = Date.now()
    if (inicio) accionArrastre.current = accionPincel(dias, iso, pincel.turnoId)
    void aplicar(pintarDia(calendarioId, dias, iso, pincel.turnoId, accionArrastre.current), !inicio)
  }

  const alternarModoVarios = () => {
    if (!modoVarios) setPintando(false)
    setModoVarios((v) => !v)
    setSeleccion((a) => a.slice(0, 1))
  }

  const guardarNota = async (fecha: string, nota: Nota) => {
    if (calendarioId === null) return
    const actual = dias.get(fecha) ?? { calendarioId, fecha, turnos: [], notas: [] }
    const existe = actual.notas.some((n) => n.id === nota.id)
    const notas = existe ? actual.notas.map((n) => (n.id === nota.id ? nota : n)) : [...actual.notas, nota]
    await guardarCambios(calendarioId, new Map([[fecha, { ...actual, notas }]]))
    await recargar(calendarioId)
    setEditandoNota(null)
  }

  const borrarNota = async (fecha: string, nota: Nota) => {
    if (calendarioId === null) return
    const actual = dias.get(fecha)
    if (!actual) return
    await borrarFotos(nota.fotos)
    const notas = actual.notas.filter((n) => n.id !== nota.id)
    const vacio = notas.length === 0 && actual.turnos.length === 0
    await guardarCambios(calendarioId, new Map([[fecha, vacio ? null : { ...actual, notas }]]))
    await recargar(calendarioId)
    setEditandoNota(null)
  }

  /** Festivos visibles agrupados por fecha. */
  const festivosPorFecha = useMemo(() => {
    const m = new Map<string, Festivo[]>()
    for (const f of festivos) if (!f.oculto) m.set(f.fecha, [...(m.get(f.fecha) ?? []), f])
    return m
  }, [festivos])

  const nuevoFestivo = async (fecha: string) => {
    if (calendarioId === null) return
    const nombre = prompt(`Nombre del festivo del ${textoFecha(fecha)}`)?.trim()
    if (!nombre) return
    await añadirFestivo(calendarioId, fecha, nombre.slice(0, 60))
    await recargar(calendarioId)
  }

  const quitarFestivo = async (id: number) => {
    if (calendarioId === null) return
    await borrarFestivo(id)
    await recargar(calendarioId)
  }

  /** Tras importar: ir al calendario importado y al mes de su primer día. */
  const importacionTerminada = async (id: number, primeraFecha: string | null) => {
    await recargarCalendarios(id)
    pilaDeshacer.current = []; setHayDeshacer(false)
    setSeleccion([]); setClip(null)
    localStorage.setItem(CLAVE_ACTIVO, String(id))
    setCalendarioId(id)
    await recargar(id)
    if (primeraFecha) { setMes({ y: Number(primeraFecha.slice(0, 4)), m: Number(primeraFecha.slice(5, 7)) }); setVista('mes') }
  }

  const irAHoy = () => { const h = hoy(); setMes({ y: h.y, m: h.m }); setVista('mes') }
  const mover = (delta: number) => setMes((a) => mesMas(a.y, a.m, delta))
  const nombreCalendario = calendarios.find((c) => c.id === calendarioId)?.nombre ?? ''

  if (calendarioId === null) return <div className="cargando">{falloCarga ? 'No se pudieron leer los datos. Cierra la app del todo y vuelve a abrirla.' : 'Cargando…'}</div>

  return (
    // Mientras se muestra la «foto» de arranque no se puede tocar nada: así nunca se guarda sobre datos incompletos
    <div className="app" inert={!listo} aria-busy={!listo}>
      {falloCarga && <p className="error" role="alert">No se pudieron leer los datos. Cierra la app del todo y vuelve a abrirla.</p>}
      <header className="cabecera">
        <div className="titulo">
          {vista === 'mes' ? (
            <button className="titulo-boton" onClick={() => setVista('anio')} aria-label="Ver el año completo">
              <span className="mes">{NOMBRES_MES[m - 1]}</span> <span className="anio">{y}</span>
            </button>
          ) : (
            <span className="mes">{y}</span>
          )}
        </div>
        <div className="acciones">
          <button onClick={() => (vista === 'mes' ? mover(-1) : setMes((a) => ({ ...a, y: a.y - 1 })))} aria-label="Anterior">‹</button>
          <button className="hoy" onClick={irAHoy}>Hoy</button>
          <button onClick={() => (vista === 'mes' ? mover(1) : setMes((a) => ({ ...a, y: a.y + 1 })))} aria-label="Siguiente">›</button>
          <button onClick={() => setHoja('ajustes')} aria-label="Ajustes">⚙</button>
        </div>
      </header>

      <nav className="barra">
        <button className="etiqueta" onClick={() => setHoja('calendarios')}>{nombreCalendario} ▾</button>
        <button className="etiqueta" onClick={() => setHoja('buscar')}>Buscar</button>
        <button className="etiqueta" onClick={() => setHoja('turnos')}>Turnos</button>
        <button className={'etiqueta' + (modoVarios ? ' activa' : '')} onClick={alternarModoVarios} aria-pressed={modoVarios}>Varios</button>
        <button className="etiqueta" onClick={() => setHoja('estadisticas')}>Estadísticas</button>
        {hayDeshacer && <button className="etiqueta" onClick={() => void deshacer()}>↶ Deshacer</button>}
      </nav>

      {vista === 'mes' ? (
        <main className="principal">
          <MesVista y={y} m={m} dias={dias} turnoPorId={turnoPorId} festivos={festivosPorFecha} seleccion={seleccion} ajustes={ajustes} onDia={tocarDia} onMover={mover}
            pintando={pintando} onPintar={pintarConDedo} onFinPintar={() => { ultimoToquePintar.current = Date.now() }} />
          <ContenedorPanel abierto={!modoVarios && fechas.length === 1} titulo={fechas[0] ? fechaNumerica(fechas[0]) : ''} onCerrar={() => setSeleccion([])}>
          {(modoVarios || fechas.length > 0) && <PanelDia
            fechas={fechas} dias={dias} turnos={turnos}
            festivos={fechas.length === 1 ? festivosPorFecha.get(fechas[0]) ?? [] : []}
            onNuevoFestivo={() => void nuevoFestivo(fechas[0])}
            onQuitarFestivo={(id) => void quitarFestivo(id)}
            hayPortapapeles={clip !== null} abarcaPortapapeles={clip?.abarca ?? 0}
            onTurno={(id) => void aplicar(alternarTurno(calendarioId, dias, fechas, id))}
            onCopiar={() => setClip(copiar(dias, fechas))}
            onCortar={() => { setClip(copiar(dias, fechas)); void aplicar(cortar(dias, fechas)) }}
            onPegar={() => { if (clip) void aplicar(respetarTurnos(pegar(calendarioId, clip, fechas[0]))) }}
            onBorrar={() => void aplicar(borrarDias(dias, fechas, false))}
            onPatron={() => setHoja('patrones')}
            onNota={(nota) => setEditandoNota({ fecha: fechas[0], nota })}
          />}
          </ContenedorPanel>
        </main>
      ) : (
        <AnioVista
          y={y} dias={dias} turnoPorId={turnoPorId} primerDia={ajustes.primerDia || 1}
          onMover={(d) => setMes((a) => ({ ...a, y: a.y + d }))}
          onElegirMes={(mes) => { setMes({ y, m: mes }); setVista('mes') }}
        />
      )}

      {vista === 'mes' && (
        <BarraPintar abierta={pintando} turnos={turnos} pincel={pincel} onPincel={setPincel} onAbrir={abrirPintar} onCerrar={() => setPintando(false)} />
      )}

      {hoja === 'buscar' && (
        <HojaBuscar
          dias={dias} festivos={festivosPorFecha} turnoPorId={turnoPorId}
          onIr={(iso) => { setMes({ y: Number(iso.slice(0, 4)), m: Number(iso.slice(5, 7)) }); setVista('mes'); setPintando(false); setModoVarios(false); setSeleccion([iso]); setHoja(null) }}
          onCerrar={() => setHoja(null)}
        />
      )}
      {hoja === 'ajustes' && <Ajustes valor={ajustes} onCambio={setAjustes} onCerrar={() => setHoja(null)} onRestablecer={() => setAjustes(POR_DEFECTO)} onAbrir={setHoja} />}
      {hoja === 'turnos' && (
        <HojaTurnos calendarioId={calendarioId} turnos={turnos} onCambio={() => recargar(calendarioId)} onCerrar={() => setHoja(null)} />
      )}
      {hoja === 'patrones' && (
        <HojaPatrones
          calendarioId={calendarioId} turnos={turnos} patrones={patrones}
          inicioPropuesto={fechas[0] ?? isoDe(hoy().y, hoy().m, hoy().d)} diasSeleccionados={fechas.length}
          onCambio={() => recargar(calendarioId)}
          onAplicar={(p, inicio, cantidad) => aplicar(respetarTurnos(aplicarPatron(calendarioId, dias, p, inicio, cantidad)))}
          onCerrar={() => setHoja(null)}
        />
      )}
      {hoja === 'calendarios' && (
        <HojaCalendarios calendarios={calendarios} activo={calendarioId} onElegir={elegirCalendario} onCambio={cambioCalendarios} onCerrar={() => setHoja(null)} />
      )}
      {hoja === 'estadisticas' && <HojaEstadisticas y={y} m={m} dias={dias} turnoPorId={turnoPorId} onCerrar={() => setHoja(null)} />}
      {hoja === 'exportar' && <HojaExportar y={y} m={m} nombreCalendario={nombreCalendario} dias={dias} turnoPorId={turnoPorId} primerDia={ajustes.primerDia || 1} onShifter={() => setHoja('shifter')} onCerrar={() => setHoja(null)} />}
      {hoja === 'copia' && (
        <HojaCopia
          onRestaurado={async (id, reemplazado) => {
            if (reemplazado) { location.reload(); return } // recarga también los ajustes restaurados
            await importacionTerminada(id, null)
          }}
          onCerrar={() => setHoja(null)}
        />
      )}
      {hoja === 'shifter' && (
        <Suspense fallback={<div className="velo"><div className="hoja"><p className="ayuda">Cargando…</p></div></div>}>
          <HojaShifter
            calendarioId={calendarioId} nombreCalendario={nombreCalendario} turnos={turnos} dias={dias}
            onTerminado={importacionTerminada} onCerrar={() => setHoja(null)}
          />
        </Suspense>
      )}
      {editandoNota && (
        <HojaNota
          calendarioId={calendarioId} titulo={textoFecha(editandoNota.fecha)} nota={editandoNota.nota}
          onGuardar={(n) => guardarNota(editandoNota.fecha, n)}
          onBorrar={(n) => borrarNota(editandoNota.fecha, n)}
          onCerrar={() => setEditandoNota(null)}
        />
      )}
    </div>
  )
}
