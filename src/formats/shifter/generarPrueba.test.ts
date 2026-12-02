import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import initSqlJs from 'sql.js'
import { describe, expect, it } from 'vitest'
import type { Turno } from '../../domain/types'
import { nuevoId } from '../../features/dias/operaciones'
import { construirDia, planificarImportacion } from '../../features/importacion/plan'
import { previsualizar } from './convertir'
import { exportarShifter } from './exportar'
import { leerShifter } from './leer'

/**
 * Generador de archivos de PRUEBA para abrir en Shifter PRO. No se ejecuta en las pruebas normales:
 *   $env:GENERAR_PRUEBA = "1"; npx vitest run generarPrueba
 * Escribe en la carpeta `exportados-de-prueba/` (que no va a Git).
 */
const ORIGEN = join(process.cwd(), 'samples', 'calendario prueba 2.Shifter')
const SALIDA = join(process.cwd(), 'exportados-de-prueba')

describe.runIf(process.env.GENERAR_PRUEBA === '1' && existsSync(ORIGEN))('generar archivos de prueba para Shifter PRO', () => {
  it('crea los archivos', async () => {
    const SQL = await initSqlJs()
    mkdirSync(SALIDA, { recursive: true })
    const original = leerShifter(SQL, new Uint8Array(readFileSync(ORIGEN)))
    const v = previsualizar(original, '1990-01-01', '2100-12-31')
    const turnos: Turno[] = v.turnos.map((t) => ({ ...t.turno, id: t.idShifter, calendarioId: 1 }))
    const mapa = new Map(turnos.map((t) => [t.id as number, t.id as number]))
    const plan = planificarImportacion(v, { turnos: [], dias: new Map(), festivos: [], patrones: [] }, 'omitir')
    const dias = plan.dias.map((pd) => construirDia(1, pd, undefined, mapa, undefined, nuevoId))

    // 1) Todo el contenido, tal cual (ida y vuelta completa)
    const todo = exportarShifter(SQL, { nombreCalendario: 'PRUEBA 1 todo', turnos, dias, desde: '1990-01-01', hasta: '2100-12-31' })
    writeFileSync(join(SALIDA, 'PRUEBA 1 - todo el calendario.Shifter'), todo.bytes)

    // 2) Solo diciembre de 2026 (intervalo inclusivo): debe aparecer el 1, 2, 3, 4, 5, 7, 14 y 31 y NADA de enero de 2027 ni febrero de 2028
    const dic = exportarShifter(SQL, { nombreCalendario: 'PRUEBA 2 solo diciembre', turnos, dias, desde: '2026-12-01', hasta: '2026-12-31' })
    writeFileSync(join(SALIDA, 'PRUEBA 2 - solo diciembre 2026.Shifter'), dic.bytes)

    // 3) Un turno y días creados desde cero en Mi Calendario (sin origen de Shifter)
    const nuevo: Turno = { id: 900, calendarioId: 1, nombre: 'Guardia MiCal', abreviatura: 'GMC', fondo: '#E5484D', texto: '#FFFFFF', inicio: '08:00', fin: '15:00' }
    const libreSinHorario: Turno = { id: 901, calendarioId: 1, nombre: 'Libre MiCal', abreviatura: 'LMC', fondo: '#3ECF8E', texto: '#06281A' }
    const propios = exportarShifter(SQL, {
      nombreCalendario: 'PRUEBA 3 creado en Mi Calendario', turnos: [nuevo, libreSinHorario],
      dias: [
        { calendarioId: 1, fecha: '2027-01-01', turnos: [900], notas: [{ id: 'a', texto: 'Nota de prueba', fotos: [] }] },
        { calendarioId: 1, fecha: '2027-01-02', turnos: [901], notas: [] },
        { calendarioId: 1, fecha: '2028-02-29', turnos: [900, 901], notas: [] },
      ],
      desde: '2027-01-01', hasta: '2028-12-31',
    })
    writeFileSync(join(SALIDA, 'PRUEBA 3 - creado en Mi Calendario.Shifter'), propios.bytes)

    // 4) Fotos: se reutilizan las 2 fotos del archivo de muestra de fotos (JPEG tal cual) en días creados desde cero
    const ORIGEN_FOTOS = join(process.cwd(), 'samples', 'calendario prueba fotos.Shifter')
    if (existsSync(ORIGEN_FOTOS)) {
      const conFotos = previsualizar(leerShifter(SQL, new Uint8Array(readFileSync(ORIGEN_FOTOS))), '1990-01-01', '2100-12-31').dias.filter((d) => d.nota?.foto)
      const bytes = await Promise.all(conFotos.map(async (d) => new Uint8Array(await d.nota!.foto!.arrayBuffer())))
      const conFoto = exportarShifter(SQL, {
        nombreCalendario: 'PRUEBA 4 fotos', turnos: [nuevo],
        dias: [
          { calendarioId: 1, fecha: '2027-03-10', turnos: [900], notas: [{ id: 'f1', texto: 'Foto con nota', fotos: [1] }] },
          { calendarioId: 1, fecha: '2027-03-11', turnos: [], notas: [{ id: 'f2', texto: '', fotos: [2] }] },
        ],
        desde: '2027-03-01', hasta: '2027-03-31',
        fotos: new Map(bytes.map((b, i) => [i + 1, b])),
      })
      writeFileSync(join(SALIDA, 'PRUEBA 4 - con fotos.Shifter'), conFoto.bytes)
      expect(leerShifter(SQL, conFoto.bytes).dias.filter((d) => d.foto).length).toBe(2)
    }

    // Comprobación: se vuelven a leer con nuestro propio lector
    const a = leerShifter(SQL, dic.bytes)
    expect(a.dias.map((d) => d.fecha)).toEqual([20261101, 20261102, 20261103, 20261104, 20261105, 20261107, 20261114, 20261131])
    expect(leerShifter(SQL, propios.bytes).dias.map((d) => d.fecha)).toEqual([20270001, 20270002, 20280129])
  })
})
