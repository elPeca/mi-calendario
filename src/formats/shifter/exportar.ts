import type { SqlJsStatic } from 'sql.js'
import type { Dia, Turno } from '../../domain/types'
import { cssAShifterColor } from './color'
import { isoAShifter } from './date'

/**
 * Exportación a un archivo .Shifter (SQLite 3).
 *
 * Se crea una base nueva con EXACTAMENTE las sentencias CREATE TABLE del archivo real de Shifter
 * (ver docs/SHIFTER_FORMAT.md §2) y se rellena con los mismos tipos de valores que Shifter usa:
 * cadenas vacías en vez de NULL, ceros en los enteros, horas como texto «HH:MM».
 *
 * IMPORTANTE: no se debe declarar compatible hasta que el usuario lo haya importado en Shifter PRO.
 */

export const ESQUEMA_SHIFTER: string[] = [
  'CREATE TABLE dias (fecha INTEGER PRIMARY KEY, turno1 INTEGER, turno2 INTEGER, alarma1 INTEGER, alarma2 INTEGER, notas TEXT, notificacion INTEGER, hora INTEGER, alarma1T2 INTEGER, alarma2T2 INTEGER, sonido TEXT, notificacionDiaAntes INTEGER, notificacion2 INTEGER, notificacion2DiaAntes INTEGER, hora2 INTEGER, sonido2 TEXT, instruccionesDibujo TEXT, foto BLOB, horasExtraT1 INTEGER, horasExtraT2 INTEGER, ingresoExtra INTEGER, salidaAnticipadaT1 INTEGER, salidaAnticipadaT2 INTEGER, icono INTEGER, horasExtraT1Acumula INTEGER, horasExtraT2Acumula INTEGER)',
  'CREATE TABLE tablaTurnos (_id INTEGER PRIMARY KEY, texto TEXT, horaAlarma TEXT, alarma INTEGER, alarmaDiaAntes INTEGER, color INTEGER, colorTexto INTEGER, codigoSecuencial INTEGER, textSize REAL, horaAlarma2 TEXT, alarma2 INTEGER, alarma2DiaAntes INTEGER, sonido1 TEXT, sonido2 TEXT, abreviatura TEXT, horaInicio1 TEXT, horaFinal1 TEXT, horaInicio2 TEXT, horaFinal2 TEXT, turnoPartido INTEGER, realizarAccion TEXT, ingresosHora INTEGER, ingresoHoraExtra INTEGER, tiempoDescanso INTEGER, tiempoTurno INTEGER, calcularTiempoTurnoManual INTEGER)',
  'CREATE TABLE nombreCalendario (_id INTEGER PRIMARY KEY, nombre TEXT, posicion INTEGER, moneda TEXT)',
  'CREATE TABLE patrones (_id INTEGER PRIMARY KEY, nombre TEXT, numeroDias INTEGER)',
  'CREATE TABLE contenidoPatron (_id INTEGER PRIMARY KEY, idPatron INTEGER, dia INTEGER, turno1 INTEGER, turno2 INTEGER)',
  'CREATE TABLE festivos (_id INTEGER PRIMARY KEY, fecha INTEGER, fiesta TEXT, oculto INTEGER)',
]

type V = number | string | null

/** Valores por defecto observados en los archivos reales de Shifter (columna → valor). */
const DIA_POR_DEFECTO: Record<string, V> = {
  alarma1: 0, alarma2: 0, notificacion: 0, hora: '08:00', alarma1T2: 0, alarma2T2: 0, sonido: '',
  notificacionDiaAntes: 0, notificacion2: 0, notificacion2DiaAntes: 0, hora2: '14:00', sonido2: '',
  instruccionesDibujo: '', foto: null, horasExtraT1: 0, horasExtraT2: 0, ingresoExtra: 0,
  salidaAnticipadaT1: 0, salidaAnticipadaT2: 0, icono: 0, horasExtraT1Acumula: 0, horasExtraT2Acumula: 0,
}
const COLUMNAS_DIA = ['fecha', 'turno1', 'turno2', 'alarma1', 'alarma2', 'notas', 'notificacion', 'hora', 'alarma1T2', 'alarma2T2', 'sonido', 'notificacionDiaAntes', 'notificacion2', 'notificacion2DiaAntes', 'hora2', 'sonido2', 'instruccionesDibujo', 'foto', 'horasExtraT1', 'horasExtraT2', 'ingresoExtra', 'salidaAnticipadaT1', 'salidaAnticipadaT2', 'icono', 'horasExtraT1Acumula', 'horasExtraT2Acumula']

const TURNO_POR_DEFECTO: Record<string, V> = {
  horaAlarma: '08:00', alarma: 0, alarmaDiaAntes: 0, textSize: 12.0, horaAlarma2: '17:00', alarma2: 0, alarma2DiaAntes: 0,
  sonido1: '', sonido2: '', horaInicio1: '00:00', horaFinal1: '00:00', horaInicio2: '15:00', horaFinal2: '15:00',
  turnoPartido: 0, realizarAccion: '000000', ingresosHora: '', ingresoHoraExtra: '', tiempoDescanso: 0, tiempoTurno: '',
  calcularTiempoTurnoManual: 0,
}
const COLUMNAS_TURNO = ['_id', 'texto', 'horaAlarma', 'alarma', 'alarmaDiaAntes', 'color', 'colorTexto', 'codigoSecuencial', 'textSize', 'horaAlarma2', 'alarma2', 'alarma2DiaAntes', 'sonido1', 'sonido2', 'abreviatura', 'horaInicio1', 'horaFinal1', 'horaInicio2', 'horaFinal2', 'turnoPartido', 'realizarAccion', 'ingresosHora', 'ingresoHoraExtra', 'tiempoDescanso', 'tiempoTurno', 'calcularTiempoTurnoManual']

export interface DatosExportacion {
  nombreCalendario: string
  turnos: Turno[]
  dias: Dia[]
  /** Intervalo inclusivo «AAAA-MM-DD» */
  desde: string
  hasta: string
  /** Bytes (JPEG) de las fotos, por su número de foto. Shifter admite UNA foto por día. */
  fotos?: Map<number, Uint8Array>
}

export interface ResultadoExportacion {
  bytes: Uint8Array
  diasExportados: number
  turnosExportados: number
  /** Limitaciones que hay que enseñar al usuario */
  avisos: string[]
}

/** Valor crudo guardado al importar (solo se acepta lo que SQLite puede guardar). */
function crudo(o: Record<string, unknown> | undefined, k: string): V | undefined {
  const v = o?.[k]
  return typeof v === 'number' || typeof v === 'string' || v === null ? v : undefined
}

export function exportarShifter(SQL: SqlJsStatic, datos: DatosExportacion): ResultadoExportacion {
  const avisos: string[] = []
  const db = new SQL.Database()
  try {
    for (const sql of ESQUEMA_SHIFTER) db.run(sql)

    db.run('INSERT INTO nombreCalendario (_id, nombre, posicion, moneda) VALUES (1, ?, 1, ?)', [datos.nombreCalendario, ''])

    // Turnos: los que vienen de Shifter conservan su _id original (así los días siguen apuntando
    // al mismo turno); los creados en Mi Calendario reciben el siguiente número libre.
    const idShifter = new Map<number, number>()
    const usadosIds = new Set<number>()
    for (const t of datos.turnos) {
      const quiere = crudo(t.origen, '_id')
      if (typeof quiere === 'number' && quiere > 0 && !usadosIds.has(quiere)) { idShifter.set(t.id as number, quiere); usadosIds.add(quiere) }
    }
    let siguiente = Math.max(0, ...usadosIds) + 1
    for (const t of datos.turnos) {
      if (!idShifter.has(t.id as number)) { idShifter.set(t.id as number, siguiente); usadosIds.add(siguiente); siguiente++ }
    }
    const insTurno = db.prepare(`INSERT INTO tablaTurnos (${COLUMNAS_TURNO.join(',')}) VALUES (${COLUMNAS_TURNO.map(() => '?').join(',')})`)
    datos.turnos.forEach((t, i) => {
      const n = idShifter.get(t.id as number) as number
      const fila: Record<string, V> = {
        ...TURNO_POR_DEFECTO,
        // lo que vino de Shifter se devuelve tal cual (alarmas, sonidos, tamaño de letra...)
        ...Object.fromEntries(COLUMNAS_TURNO.map((c) => [c, crudo(t.origen, c)]).filter(([, v]) => v !== undefined)),
        _id: n, texto: t.nombre, abreviatura: t.abreviatura,
        color: cssAShifterColor(t.fondo), colorTexto: cssAShifterColor(t.texto),
        codigoSecuencial: crudo(t.origen, '_id') === n ? (crudo(t.origen, 'codigoSecuencial') ?? i + 1) : i + 1,
        horaInicio1: t.inicio ?? '00:00', horaFinal1: t.fin ?? '00:00',
        horaInicio2: t.inicio2 ?? '15:00', horaFinal2: t.fin2 ?? '15:00',
        turnoPartido: t.inicio && t.inicio2 && t.fin2 ? 1 : 0,
      }
      // Los importes solo se escriben si el usuario los configuró; su formato exacto en Shifter no está verificado
      if (t.ingresoHora !== undefined) fila.ingresosHora = String(t.ingresoHora)
      if (t.ingresoHoraExtra !== undefined) fila.ingresoHoraExtra = String(t.ingresoHoraExtra)
      if (t.descansoMin !== undefined) fila.tiempoDescanso = t.descansoMin
      insTurno.run(COLUMNAS_TURNO.map((c) => fila[c] ?? null))
    })
    insTurno.free()

    // Días del intervalo (inclusivo)
    const dias = datos.dias.filter((d) => d.fecha >= datos.desde && d.fecha <= datos.hasta).sort((a, b) => (a.fecha < b.fecha ? -1 : 1))
    const insDia = db.prepare(`INSERT INTO dias (${COLUMNAS_DIA.join(',')}) VALUES (${COLUMNAS_DIA.map(() => '?').join(',')})`)
    let conVariasNotas = 0, fotosExportadas = 0, diasConVariasFotos = 0, sinTurnoEnLista = 0
    for (const d of dias) {
      const [t1, t2] = d.turnos.map((id) => idShifter.get(id)).filter((x): x is number => x !== undefined)
      if (d.turnos.length > 0 && t1 === undefined) sinTurnoEnLista++
      if (d.notas.length > 1) conVariasNotas++
      const idsFoto = d.notas.flatMap((n) => n.fotos).filter((id) => datos.fotos?.has(id))
      if (idsFoto.length > 1) diasConVariasFotos++
      const bytesFoto = idsFoto.length ? datos.fotos!.get(idsFoto[0]) ?? null : null
      if (bytesFoto) fotosExportadas++
      const fila: Record<string, V> = {
        ...DIA_POR_DEFECTO,
        ...Object.fromEntries(COLUMNAS_DIA.map((c) => [c, crudo(d.origen, c)]).filter(([, v]) => v !== undefined)),
        fecha: isoAShifter(d.fecha), turno1: t1 ?? 0, turno2: t2 ?? 0,
        // Shifter tiene una sola nota por día: varias notas se unen, una por línea
        notas: d.notas.map((n) => n.texto).filter((x) => x !== '').join('\n'),
        foto: bytesFoto,
      }
      insDia.run(COLUMNAS_DIA.map((c) => fila[c] ?? null))
    }
    insDia.free()

    if (conVariasNotas) avisos.push(`${conVariasNotas} ${conVariasNotas === 1 ? 'día tiene' : 'días tienen'} varias notas: Shifter solo admite una por día, así que se han unido en un solo texto, una por línea.`)
    if (diasConVariasFotos) avisos.push(`${diasConVariasFotos} ${diasConVariasFotos === 1 ? 'día tiene' : 'días tienen'} varias fotos: Shifter solo admite una por día, así que se exporta la primera.`)
    if (sinTurnoEnLista) avisos.push(`${sinTurnoEnLista} días tenían un turno que ya no existe y se han exportado sin él.`)
    avisos.push('Los festivos y los patrones no se exportan todavía: su formato en Shifter no está verificado con un archivo real.')
    avisos.push('Los iconos de las notas de Mi Calendario no tienen equivalente en Shifter y no se exportan.')

    if (fotosExportadas) avisos.push(`${fotosExportadas} ${fotosExportadas === 1 ? 'foto exportada' : 'fotos exportadas'} como JPEG, igual que las guarda Shifter (pendiente de comprobar en Shifter PRO).`)
    return { bytes: db.export(), diasExportados: dias.length, turnosExportados: datos.turnos.length, avisos }
  } finally {
    db.close()
  }
}
