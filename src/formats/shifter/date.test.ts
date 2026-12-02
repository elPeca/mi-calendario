import { describe, expect, it } from 'vitest'
import {
  diasDelMes, formatShifterDate, isoAShifter, parseShifterDate, shifterAIso,
} from './date'

describe('fechas de Shifter (mes interno de 0 a 11)', () => {
  it('lee los valores reales del archivo de prueba 1 (diciembre de 2026)', () => {
    const esperado: Array<[number, string]> = [
      [20261101, '2026-12-01'], [20261102, '2026-12-02'], [20261103, '2026-12-03'],
      [20261104, '2026-12-04'], [20261105, '2026-12-05'], [20261107, '2026-12-07'],
    ]
    for (const [valor, iso] of esperado) expect(shifterAIso(valor)).toBe(iso)
  })

  it('20261101 es 1 de diciembre y NO 1 de noviembre', () => {
    expect(parseShifterDate(20261101)).toEqual({ y: 2026, m: 12, d: 1 })
  })

  it('lee los valores reales del archivo de prueba 2', () => {
    expect(shifterAIso(20261114)).toBe('2026-12-14')
    expect(shifterAIso(20261131)).toBe('2026-12-31')
    expect(shifterAIso(20270001)).toBe('2027-01-01') // enero = mes 0, cambio de año
    expect(shifterAIso(20280129)).toBe('2028-02-29') // febrero = mes 1, bisiesto
  })

  it('escribe enero como 00 y diciembre como 11', () => {
    expect(formatShifterDate(2027, 1, 1)).toBe(20270001)
    expect(formatShifterDate(2026, 12, 31)).toBe(20261131)
    expect(formatShifterDate(2028, 2, 29)).toBe(20280129)
  })

  it('rechaza valores que no son fechas reales', () => {
    expect(parseShifterDate(20261201)).toBeNull() // mes interno 12 no existe
    expect(parseShifterDate(20261100)).toBeNull() // día 0
    expect(parseShifterDate(20260131)).toBeNull() // 31 de febrero
    expect(parseShifterDate(20270129)).toBeNull() // 29 de febrero de 2027 (no bisiesto)
  })

  it('abril tiene 30 días: el 31 de abril (mes interno 3) no existe', () => {
    expect(parseShifterDate(20260331)).toBeNull()
    expect(parseShifterDate(20260330)).toEqual({ y: 2026, m: 4, d: 30 })
  })

  it('formatShifterDate lanza error con fechas imposibles', () => {
    expect(() => formatShifterDate(2027, 2, 29)).toThrow()
    expect(() => formatShifterDate(2026, 13, 1)).toThrow()
    expect(() => formatShifterDate(2026, 0, 1)).toThrow()
  })

  it('años bisiestos', () => {
    expect(diasDelMes(2028, 2)).toBe(29)
    expect(diasDelMes(2027, 2)).toBe(28)
    expect(diasDelMes(2100, 2)).toBe(28) // siglo no divisible entre 400
    expect(diasDelMes(2000, 2)).toBe(29)
  })

  it('último día de cada mes y primero del siguiente', () => {
    for (const y of [2026, 2028]) {
      for (let m = 1; m <= 12; m++) {
        const ultimo = diasDelMes(y, m)
        expect(parseShifterDate(formatShifterDate(y, m, ultimo))).toEqual({ y, m, d: ultimo })
        expect(() => formatShifterDate(y, m, ultimo + 1)).toThrow()
      }
    }
  })

  it('ida y vuelta: todos los días de 1990 a 2100 recuperan el mismo valor interno', () => {
    let total = 0
    for (let y = 1990; y <= 2100; y++) {
      for (let m = 1; m <= 12; m++) {
        for (let d = 1; d <= diasDelMes(y, m); d++) {
          const valor = formatShifterDate(y, m, d)
          const iso = shifterAIso(valor)
          expect(iso).not.toBeNull()
          expect(isoAShifter(iso as string)).toBe(valor)
          total++
        }
      }
    }
    const esperados = (Date.UTC(2101, 0, 1) - Date.UTC(1990, 0, 1)) / 86_400_000
    expect(total).toBe(esperados) // todos los días del calendario real, ni uno más ni uno menos
  })

  it('el orden numérico de Shifter coincide con el orden de las fechas', () => {
    expect(formatShifterDate(2026, 12, 31)).toBeLessThan(formatShifterDate(2027, 1, 1))
    expect(formatShifterDate(2027, 1, 31)).toBeLessThan(formatShifterDate(2027, 2, 1))
  })
})
