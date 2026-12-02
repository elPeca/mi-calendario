import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import initSqlJs from 'sql.js'
import { beforeAll, describe, expect, it } from 'vitest'
import { previsualizar } from './convertir'
import { exportarShifter } from './exportar'
import { leerShifter } from './leer'

const ARCHIVO = join(process.cwd(), 'samples', 'calendario prueba fotos.Shifter')
let SQL: Awaited<ReturnType<typeof initSqlJs>>
beforeAll(async () => { SQL = await initSqlJs() })

// Solo se ejecuta si el archivo de muestra existe en el PC del usuario (samples/ no se sube a Git).
describe.skipIf(!existsSync(ARCHIVO))('fotos en un archivo real de Shifter', () => {
  it('la foto es un JPEG normal y se importa, también cuando el día no tiene nota', async () => {
    const v = previsualizar(leerShifter(SQL, new Uint8Array(readFileSync(ARCHIVO))), '2000-01-01', '2100-12-31')
    const conFoto = v.dias.filter((d) => d.nota?.foto)
    expect(conFoto.map((d) => d.fecha)).toEqual(['2026-12-10', '2027-01-06'])
    expect(conFoto[0].nota?.texto).toBe('Foto')
    expect(conFoto[1].nota?.texto).toBe('')
    expect(conFoto[0].nota!.foto!.type).toBe('image/jpeg')
    expect(conFoto[0].nota!.foto!.size).toBe(1320839)
    expect(v.resumen.fotos).toBe(2)
    expect(v.noInterpretado.filter((x) => x.includes('Foto'))).toEqual([])
  })
})

describe('exportar fotos a Shifter', () => {
  it('escribe la primera foto de cada día como JPEG en la columna foto y se vuelve a leer igual', async () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5])
    const otra = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 9, 9])
    const r = exportarShifter(SQL, {
      nombreCalendario: 'T', turnos: [], desde: '2026-12-01', hasta: '2026-12-31',
      dias: [
        { calendarioId: 1, fecha: '2026-12-10', turnos: [], notas: [{ id: 'a', texto: 'Foto', fotos: [7, 8] }] },
        { calendarioId: 1, fecha: '2026-12-11', turnos: [], notas: [{ id: 'b', texto: '', fotos: [8] }] },
      ],
      fotos: new Map([[7, jpeg], [8, otra]]),
    })
    expect(r.avisos.some((a) => a.includes('varias fotos'))).toBe(true)
    const v = previsualizar(leerShifter(SQL, r.bytes), '2000-01-01', '2100-12-31')
    const fotos = v.dias.filter((d) => d.nota?.foto)
    expect(fotos.map((d) => d.fecha)).toEqual(['2026-12-10', '2026-12-11'])
    expect(new Uint8Array(await fotos[0].nota!.foto!.arrayBuffer())).toEqual(jpeg)
  })
})
