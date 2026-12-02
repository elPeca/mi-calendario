import { describe, expect, it } from 'vitest'
import { CopiaNoValida, desempaquetarCopia, empaquetarCopia, crearArchivoCopia, leerArchivoCopia, nombreArchivoCopia, prepararAnadido, resumirCopia, type DatosCopia } from './copia'

const datos: DatosCopia = {
  calendarios: [{ id: 1, nombre: 'Trabajo' }],
  turnos: [{ id: 5, calendarioId: 1, nombre: 'Mañana', abreviatura: 'M', fondo: '#fff', texto: '#000' }],
  dias: [{ calendarioId: 1, fecha: '2026-12-01', turnos: [5], notas: [{ id: 'n1', texto: 'hola', fotos: [9] }] }],
  patrones: [{ id: 2, calendarioId: 1, nombre: 'P', pasos: [[5], []] }],
  festivos: [{ id: 3, calendarioId: 1, fecha: '2026-12-25', nombre: 'Navidad' }],
  fotos: [{ id: 9, calendarioId: 1, tipo: 'image/jpeg', base64: 'AAAA' }],
}

describe('copia de seguridad', () => {
  it('ida y vuelta sin perder nada', () => {
    const txt = JSON.stringify(crearArchivoCopia(datos, { a: 1 }))
    const c = leerArchivoCopia(txt)
    expect(c.calendarios).toEqual(datos.calendarios)
    expect(c.dias).toEqual(datos.dias)
    expect(c.ajustes).toEqual({ a: 1 })
    expect(resumirCopia(c)).toEqual({ calendarios: 1, turnos: 1, dias: 1, notas: 1, fotos: 1 })
  })
  it('rechaza archivos que no son copias', () => {
    expect(() => leerArchivoCopia('hola')).toThrow(CopiaNoValida)
    expect(() => leerArchivoCopia('{"formato":"otro"}')).toThrow(CopiaNoValida)
    expect(() => leerArchivoCopia(JSON.stringify({ formato: 'mi-calendario-copia', version: 99, calendarios: [], turnos: [], dias: [] }))).toThrow(/más nueva/)
  })
  it('añadir: rehace identificadores y referencias sin tocar el original', () => {
    const copia = JSON.stringify(datos)
    const r = prepararAnadido(datos, { calendario: 10, turno: 20, patron: 30, foto: 40, festivo: 50 })
    expect(r.calendarios[0].id).toBe(10)
    expect(r.turnos[0]).toMatchObject({ id: 20, calendarioId: 10 })
    expect(r.dias[0]).toMatchObject({ calendarioId: 10, turnos: [20] })
    expect(r.dias[0].notas[0].fotos).toEqual([40])
    expect(r.patrones[0]).toMatchObject({ id: 30, calendarioId: 10, pasos: [[20], []] })
    expect(r.festivos[0]).toMatchObject({ id: 50, calendarioId: 10 })
    expect(r.fotos[0]).toMatchObject({ id: 40, calendarioId: 10 })
    expect(JSON.stringify(datos)).toBe(copia)
  })
  it('comprime y descomprime, y sigue leyendo copias antiguas en texto', async () => {
    const c = crearArchivoCopia(datos, undefined)
    const bytes = await empaquetarCopia(c)
    expect(bytes[0]).toBe(0x1f)
    expect(leerArchivoCopia(await desempaquetarCopia(bytes)).dias).toEqual(datos.dias)
    expect(leerArchivoCopia(await desempaquetarCopia(new TextEncoder().encode(JSON.stringify(c)))).dias).toEqual(datos.dias)
  })
  it('nombre de archivo con fecha', () => {
    expect(nombreArchivoCopia(new Date(2026, 11, 2))).toBe('MiCalendario-copia-2026-12-02.micalendario')
  })
})
