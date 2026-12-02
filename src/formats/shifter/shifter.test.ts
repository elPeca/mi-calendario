import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import initSqlJs, { type SqlJsStatic } from 'sql.js'
import { beforeAll, describe, expect, it } from 'vitest'
import type { Dia, Turno } from '../../domain/types'
import { nuevoId } from '../../features/dias/operaciones'
import { construirDia, planificarImportacion, type Existentes } from '../../features/importacion/plan'
import { previsualizar, type VistaPrevia } from './convertir'
import { ESQUEMA_SHIFTER, exportarShifter } from './exportar'
import { ArchivoNoValido, leerShifter } from './leer'

// Los archivos de muestra son privados (no van a Git): si no están, esas pruebas se saltan.
const CARPETA = join(process.cwd(), 'samples')
const ARCH1 = join(CARPETA, 'calendario prueba.Shifter')
const ARCH2 = join(CARPETA, 'calendario prueba 2.Shifter')
const hayMuestras = existsSync(ARCH1) && existsSync(ARCH2)
const sha = (p: string) => createHash('sha256').update(readFileSync(p)).digest('hex')
const bytes = (p: string) => new Uint8Array(readFileSync(p))

let SQL: SqlJsStatic
beforeAll(async () => { SQL = await initSqlJs() })

const VACIO: Existentes = { turnos: [], dias: new Map(), festivos: [], patrones: [] }

describe.skipIf(!hayMuestras)('archivos reales de Shifter (samples/)', () => {
  it('leer no modifica el archivo original', () => {
    const antes = [sha(ARCH1), sha(ARCH2)]
    leerShifter(SQL, bytes(ARCH1)); leerShifter(SQL, bytes(ARCH2))
    expect([sha(ARCH1), sha(ARCH2)]).toEqual(antes)
  })

  it('archivo 1: estructura y contenido de diciembre de 2026', () => {
    const a = leerShifter(SQL, bytes(ARCH1))
    expect(a.tablasFaltantes).toEqual([])
    expect(a.tablasDesconocidas).toEqual([])
    expect(a.turnos).toHaveLength(7)
    expect(a.dias).toHaveLength(6)
    const v = previsualizar(a, '2026-12-01', '2026-12-31')
    expect(v.nombreCalendario).toBe('calendario prueba')
    expect(v.rangoArchivo).toEqual({ desde: '2026-12-01', hasta: '2026-12-07' })
    expect(v.dias.map((d) => d.fecha)).toEqual(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-07'])
    expect(v.dias.slice(0, 5).every((d) => d.turnosShifter.join() === '5')).toBe(true) // Día libre
    expect(v.dias[5].turnosShifter).toEqual([])
    expect(v.dias[5].nota?.texto).toBe('Veterinario')
    expect(v.noInterpretado).toEqual([])
  })

  it('turnos: nombres con tilde, colores reales y horarios opcionales', () => {
    const v = previsualizar(leerShifter(SQL, bytes(ARCH1)), '2000-01-01', '2100-12-31')
    // Solo salen los turnos usados por los días del intervalo
    expect(v.turnos.map((t) => t.turno.nombre)).toEqual(['Día libre'])
    const todos = leerShifter(SQL, bytes(ARCH1)).turnos
    expect(todos.map((t) => t.texto)).toContain('Mañana')
    const libre = v.turnos[0].turno
    expect(libre.fondo).toBe('#C7E9CE')
    expect(libre.texto).toBe('#166558')
    expect(libre.inicio).toBeUndefined() // 00:00–00:00 = sin horario: no se inventan horas
    expect(libre.fin).toBeUndefined()
  })

  it('intervalo inclusivo y sin fechas de fuera', () => {
    const a = leerShifter(SQL, bytes(ARCH1))
    const fechas = (d: string, h: string) => previsualizar(a, d, h).dias.map((x) => x.fecha)
    expect(fechas('2026-12-02', '2026-12-05')).toEqual(['2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'])
    expect(fechas('2026-12-07', '2026-12-07')).toEqual(['2026-12-07'])
    expect(fechas('2026-12-01', '2026-12-01')).toEqual(['2026-12-01'])
    expect(fechas('2026-12-08', '2027-12-31')).toEqual([])
    expect(fechas('2026-11-01', '2026-11-30')).toEqual([]) // noviembre NO existe: 20261101 es diciembre
    expect(previsualizar(a, '2026-12-02', '2026-12-05').resumen.diasEnArchivo).toBe(6)
  })

  it('archivo 2: enero, diciembre, bisiesto y dos turnos en un día', () => {
    const a = leerShifter(SQL, bytes(ARCH2))
    const f = (d: string, h: string) => previsualizar(a, d, h)
    expect(f('2027-01-01', '2027-01-01').dias).toHaveLength(1)
    expect(f('2028-02-29', '2028-02-29').dias).toHaveLength(1)
    expect(f('2026-12-31', '2027-01-01').dias.map((d) => d.fecha)).toEqual(['2026-12-31', '2027-01-01'])
    expect(f('2000-01-01', '2100-12-31').dias).toHaveLength(10)
    const dos = f('2026-12-14', '2026-12-14').dias[0]
    expect(dos.turnosShifter).toEqual([1, 2]) // Mañana + Tarde
    expect(f('2000-01-01', '2100-12-31').resumen.diasConDosTurnos).toBe(1)
    const m = f('2026-12-31', '2026-12-31')
    expect(m.turnos[0].turno.nombre).toBe('Mañana / Tarde')
    expect(m.turnos[0].turno).toMatchObject({ inicio: '10:00', fin: '14:00', inicio2: '16:00', fin2: '20:00' }) // turno partido
  })

  it('Noche cruza la medianoche y conserva su horario', () => {
    const v = previsualizar(leerShifter(SQL, bytes(ARCH2)), '2027-01-01', '2027-01-01')
    expect(v.turnos[0].turno).toMatchObject({ nombre: 'Noche', inicio: '21:00', fin: '07:00' })
  })

  it('ida y vuelta: importar y exportar devuelve los mismos días y turnos que el original', () => {
    for (const ruta of [ARCH1, ARCH2]) {
      const original = leerShifter(SQL, bytes(ruta))
      const v = previsualizar(original, '1990-01-01', '2100-12-31')
      const { turnos, dias } = construirModelo(v)
      const out = exportarShifter(SQL, { nombreCalendario: v.nombreCalendario, turnos, dias, desde: '1990-01-01', hasta: '2100-12-31' })
      const vuelta = leerShifter(SQL, out.bytes)
      // Días: todas las columnas iguales (incluida la fecha en el formato de Shifter)
      expect(vuelta.dias).toEqual(original.dias)
      // Turnos: solo los usados por los días, con los mismos valores en todas las columnas
      const usados = new Set(v.turnos.map((t) => t.idShifter))
      expect(vuelta.turnos).toEqual(original.turnos.filter((t) => usados.has(t._id as number)))
      expect(vuelta.calendarios[0].nombre).toBe(original.calendarios[0].nombre)
    }
  })

  it('el archivo exportado tiene exactamente las mismas sentencias CREATE TABLE que Shifter', () => {
    const origen = new SQL.Database(bytes(ARCH1))
    const sqlOriginal = origen.exec(`SELECT name, sql FROM sqlite_master WHERE type='table' ORDER BY name`)[0].values
    origen.close()
    const out = exportarShifter(SQL, { nombreCalendario: 'x', turnos: [], dias: [], desde: '2026-01-01', hasta: '2026-12-31' })
    const nuevo = new SQL.Database(out.bytes)
    const sqlNuevo = nuevo.exec(`SELECT name, sql FROM sqlite_master WHERE type='table' ORDER BY name`)[0].values
    nuevo.close()
    expect(sqlNuevo).toEqual(sqlOriginal)
  })

  it('importar el mismo archivo dos veces no crea duplicados', () => {
    const v = previsualizar(leerShifter(SQL, bytes(ARCH2)), '2000-01-01', '2100-12-31')
    const primero = planificarImportacion(v, VACIO, 'omitir')
    expect(primero.estadisticas).toMatchObject({ diasNuevos: 10, turnosNuevos: 5 })
    const { turnos, dias } = construirModelo(v, true)
    const tras: Existentes = { ...VACIO, turnos, dias: new Map(dias.map((d) => [d.fecha, d])) }
    for (const modo of ['omitir', 'actualizar'] as const) {
      const segundo = planificarImportacion(v, tras, modo)
      expect(segundo.estadisticas.turnosNuevos).toBe(0)
      expect(segundo.dias.filter((d) => d.accion === 'nuevo')).toHaveLength(0)
    }
    // Actualizar: la nota «Veterinario» ya existe y no se duplica
    const act = planificarImportacion(v, tras, 'actualizar')
    expect(act.estadisticas.notasDuplicadasOmitidas).toBe(1)
    const pd = act.dias.find((p) => p.dia.fecha === '2026-12-07')
    expect(pd?.notaYaExiste).toBe(true)
    const final = construirDia(1, pd as NonNullable<typeof pd>, tras.dias.get('2026-12-07'), new Map(turnos.map((t) => [t.id as number, t.id as number])), undefined, nuevoId)
    expect(final.notas).toHaveLength(1)
  })
})

/** Convierte la vista previa al modelo interno, como hace la importación real (ids = ids de Shifter). */
function construirModelo(v: VistaPrevia, soloFinal = false): { turnos: Turno[]; dias: Dia[] } {
  void soloFinal
  const turnos: Turno[] = v.turnos.map((t) => ({ ...t.turno, id: t.idShifter, calendarioId: 1 }))
  const mapa = new Map(turnos.map((t) => [t.id as number, t.id as number]))
  const plan = planificarImportacion(v, VACIO, 'omitir')
  const dias = plan.dias.map((pd) => construirDia(1, pd, undefined, mapa, undefined, nuevoId))
  return { turnos, dias }
}

describe('lectura tolerante y errores (sin archivos privados)', () => {
  function archivoPropio(modificar?: (db: InstanceType<SqlJsStatic['Database']>) => void): Uint8Array {
    const db = new SQL.Database()
    for (const s of ESQUEMA_SHIFTER) db.run(s)
    db.run(`INSERT INTO tablaTurnos (_id, texto, abreviatura, color, colorTexto, horaInicio1, horaFinal1, horaInicio2, horaFinal2, turnoPartido) VALUES (1,'Mañana','M',-2407,-10724253,'08:00','14:00','15:00','15:00',0)`)
    db.run(`INSERT INTO dias (fecha, turno1, turno2, notas, hora, hora2, icono) VALUES (20261101,1,0,'','08:00','14:00',0)`)
    modificar?.(db)
    const b = db.export(); db.close(); return b
  }

  it('rechaza archivos que no son SQLite', () => {
    expect(() => leerShifter(SQL, new TextEncoder().encode('esto no es una base de datos, solo texto'))).toThrow(ArchivoNoValido)
  })

  it('rechaza una SQLite que no es de Shifter', () => {
    const db = new SQL.Database(); db.run('CREATE TABLE otra (a INTEGER)'); const b = db.export(); db.close()
    expect(() => leerShifter(SQL, b)).toThrow(ArchivoNoValido)
  })

  it('fechas imposibles se avisan y no se importan', () => {
    const b = archivoPropio((db) => {
      db.run(`INSERT INTO dias (fecha, turno1) VALUES (20261201, 1)`) // mes interno 12: no existe
      db.run(`INSERT INTO dias (fecha, turno1) VALUES (20260131, 1)`) // 31 de febrero
    })
    const v = previsualizar(leerShifter(SQL, b), '2026-01-01', '2026-12-31')
    expect(v.dias.map((d) => d.fecha)).toEqual(['2026-12-01'])
    expect(v.noInterpretado.filter((x) => x.includes('fecha no válida'))).toHaveLength(2)
  })

  it('un turno que no existe en la lista se avisa y el día no lo usa', () => {
    const b = archivoPropio((db) => db.run(`INSERT INTO dias (fecha, turno1) VALUES (20261102, 99)`))
    const v = previsualizar(leerShifter(SQL, b), '2026-12-01', '2026-12-31')
    expect(v.noInterpretado.some((x) => x.includes('Turno número 99'))).toBe(true)
    expect(v.dias.find((d) => d.fecha === '2026-12-02')).toBeUndefined() // quedó vacío
  })

  it('tablas ausentes o desconocidas no rompen la lectura', () => {
    const b = archivoPropio((db) => { db.run('DROP TABLE festivos'); db.run('CREATE TABLE extra (x INTEGER)') })
    const a = leerShifter(SQL, b)
    expect(a.tablasFaltantes).toEqual(['festivos'])
    expect(a.tablasDesconocidas).toEqual(['extra'])
    expect(previsualizar(a, '2026-01-01', '2026-12-31').noInterpretado.some((x) => x.includes('extra'))).toBe(true)
  })

  it('fotos: solo se importan si se reconocen como imagen', () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
    const b = archivoPropio((db) => {
      db.run('INSERT INTO dias (fecha, turno1, foto) VALUES (20261103, 1, ?)', [png])
      db.run('INSERT INTO dias (fecha, turno1, foto) VALUES (20261104, 1, ?)', [new Uint8Array([1, 2, 3, 4, 5])])
    })
    const v = previsualizar(leerShifter(SQL, b), '2026-12-01', '2026-12-31')
    expect(v.resumen.fotos).toBe(1)
    expect(v.dias.find((d) => d.fecha === '2026-12-03')?.nota?.foto?.type).toBe('image/png')
    expect(v.noInterpretado.some((x) => x.includes('2026-12-04'))).toBe(true)
  })

  it('exportar: los turnos de Shifter conservan su _id y los nuevos reciben el siguiente libre', () => {
    const mk = (id: number, origenId: number | undefined, nombre: string): Turno => ({
      id, calendarioId: 1, nombre, abreviatura: nombre.slice(0, 2), fondo: '#112233', texto: '#FFFFFF',
      origen: origenId === undefined ? undefined : { _id: origenId, codigoSecuencial: origenId },
    })
    const turnos = [mk(100, 5, 'Cinco'), mk(101, undefined, 'Nuevo'), mk(102, 5, 'OtroCinco'), mk(103, 2, 'Dos')]
    const dias: Dia[] = [{ calendarioId: 1, fecha: '2026-12-01', turnos: [100, 101], notas: [] }]
    const a = leerShifter(SQL, exportarShifter(SQL, { nombreCalendario: 'x', turnos, dias, desde: '2026-01-01', hasta: '2026-12-31' }).bytes)
    expect(a.turnos.map((t) => [t._id, t.texto])).toEqual([[2, 'Dos'], [5, 'Cinco'], [6, 'Nuevo'], [7, 'OtroCinco']]) // sin repetir ids (SQLite los devuelve por _id)
    expect(a.dias[0]).toMatchObject({ turno1: 5, turno2: 6 })
  })

  it('exportar: intervalo inclusivo, fecha con mes 0–11 y sin horario = 00:00', () => {
    const turnos: Turno[] = [{ id: 10, calendarioId: 1, nombre: 'Trabajo', abreviatura: 'Trab', fondo: '#E5484D', texto: '#FFFFFF' }]
    const dia = (fecha: string, notas: string[] = []): Dia => ({ calendarioId: 1, fecha, turnos: [10], notas: notas.map((t, i) => ({ id: `n${i}`, texto: t, fotos: [] })) })
    const out = exportarShifter(SQL, {
      nombreCalendario: 'Prueba', turnos,
      dias: [dia('2026-11-30'), dia('2026-12-01'), dia('2027-01-01', ['a', 'b']), dia('2027-01-02')],
      desde: '2026-12-01', hasta: '2027-01-01',
    })
    expect(out.diasExportados).toBe(2)
    const a = leerShifter(SQL, out.bytes)
    expect(a.dias.map((d) => d.fecha)).toEqual([20261101, 20270001]) // 1 dic 2026 y 1 ene 2027
    expect(a.dias[1].notas).toBe('a\nb')
    expect(a.dias[1].turno1).toBe(1) // turno creado en Mi Calendario: recibe el primer número libre
    expect(a.turnos[0]).toMatchObject({ _id: 1, texto: 'Trabajo', color: -1750963 /* 0xFFE5484D */, horaInicio1: '00:00', horaFinal1: '00:00', turnoPartido: 0 })
    expect(out.avisos.some((x) => x.includes('varias notas'))).toBe(true)
  })
})
