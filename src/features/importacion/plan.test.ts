import { describe, expect, it } from 'vitest'
import type { Dia, Turno } from '../../domain/types'
import type { DiaImportado, VistaPrevia } from '../../formats/shifter/convertir'
import { construirDia, planificarImportacion, type Existentes } from './plan'

function vista(dias: DiaImportado[], desde = '2026-12-01', hasta = '2026-12-31'): VistaPrevia {
  return {
    nombreCalendario: 'x', rangoArchivo: null, desde, hasta,
    turnos: [{ idShifter: 1, turno: { nombre: 'Mañana', abreviatura: 'M', fondo: '#FFF699', texto: '#5C5C63' } }],
    dias, festivos: [{ fecha: '2026-12-25', nombre: 'Navidad', oculto: false }], patrones: [],
    resumen: { diasEnArchivo: dias.length, diasEnIntervalo: dias.length, diasConTurno: dias.length, diasConDosTurnos: 0, notas: 0, fotos: 0, festivos: 1, patrones: 0, turnosUsados: 1 },
    noInterpretado: [], avisos: [],
  }
}
const diaImp = (fecha: string, nota?: string): DiaImportado => ({ fecha, turnosShifter: [1], nota: nota ? { texto: nota, iconoShifter: 0 } : undefined, origen: {} })
const turnoExistente: Turno = { id: 7, calendarioId: 1, nombre: 'mañana', abreviatura: 'm', fondo: '#fff699', texto: '#000000' }
const existente = (fecha: string, turnos: number[], notas: string[] = []): Dia => ({ calendarioId: 1, fecha, turnos, notas: notas.map((t, i) => ({ id: `e${i}`, texto: t, fotos: [] })) })
const base = (...dias: Dia[]): Existentes => ({ turnos: [turnoExistente], dias: new Map(dias.map((d) => [d.fecha, d])), festivos: [], patrones: [] })

describe('plan de importación', () => {
  it('reutiliza turnos idénticos (sin distinguir mayúsculas) y no los duplica', () => {
    const p = planificarImportacion(vista([diaImp('2026-12-01')]), base(), 'omitir')
    expect(p.turnosNuevos).toHaveLength(0)
    expect(p.turnosCoincidentes.get(1)).toBe(7)
  })

  it('con base vacía crea el turno y los días y no es destructivo', () => {
    const p = planificarImportacion(vista([diaImp('2026-12-01'), diaImp('2026-12-02')]), { ...base(), turnos: [] }, 'omitir')
    expect(p.estadisticas).toMatchObject({ diasNuevos: 2, turnosNuevos: 1, festivosNuevos: 1 })
    expect(p.destructivo).toBe(false)
  })

  it('omitir: no toca los días que ya existen', () => {
    const p = planificarImportacion(vista([diaImp('2026-12-01'), diaImp('2026-12-02')]), base(existente('2026-12-01', [9])), 'omitir')
    expect(p.estadisticas).toMatchObject({ diasNuevos: 1, diasOmitidos: 1, diasActualizados: 0 })
    expect(p.destructivo).toBe(false)
  })

  it('actualizar: sustituye los turnos de los días coincidentes y exige copia de seguridad', () => {
    const e = existente('2026-12-01', [9], ['Mi nota'])
    const p = planificarImportacion(vista([diaImp('2026-12-01', 'Veterinario')]), base(e), 'actualizar')
    expect(p.estadisticas.diasActualizados).toBe(1)
    expect(p.destructivo).toBe(true)
    const final = construirDia(1, p.dias[0], e, new Map([[1, 7]]), undefined, () => 'nueva')
    expect(final.turnos).toEqual([7])
    expect(final.notas.map((n) => n.texto)).toEqual(['Mi nota', 'Veterinario']) // se conserva la nota existente
  })

  it('actualizar: si el archivo no trae turnos se conservan los actuales', () => {
    const e = existente('2026-12-01', [9])
    const sinTurnos: DiaImportado = { fecha: '2026-12-01', turnosShifter: [], nota: { texto: 'Solo nota', iconoShifter: 0 }, origen: {} }
    const p = planificarImportacion(vista([sinTurnos]), base(e), 'actualizar')
    expect(construirDia(1, p.dias[0], e, new Map(), undefined, () => 'n').turnos).toEqual([9])
  })

  it('sustituir: borra solo los días existentes DENTRO del intervalo', () => {
    const e = base(existente('2026-11-30', [9]), existente('2026-12-05', [9]), existente('2026-12-31', [9]), existente('2027-01-01', [9]))
    const p = planificarImportacion(vista([diaImp('2026-12-02')]), e, 'sustituir')
    expect(p.diasABorrar.sort()).toEqual(['2026-12-05', '2026-12-31']) // 30-nov y 1-ene quedan intactos; el intervalo es inclusivo
    expect(p.destructivo).toBe(true)
  })

  it('sustituir: el día importado reemplaza al existente en vez de fusionarse', () => {
    const e = base(existente('2026-12-02', [9], ['Vieja']))
    const p = planificarImportacion(vista([diaImp('2026-12-02')]), e, 'sustituir')
    expect(p.dias[0].accion).toBe('nuevo')
  })

  it('festivos: no se duplican al importar otra vez', () => {
    const e = { ...base(), festivos: [{ id: 3, calendarioId: 1, fecha: '2026-12-25', nombre: 'navidad' }] }
    expect(planificarImportacion(vista([]), e, 'omitir').estadisticas.festivosNuevos).toBe(0)
  })
})
