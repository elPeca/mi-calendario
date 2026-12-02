import { describe, expect, it } from 'vitest'
import { cuadriculaMes, diaDeLaSemana, mesMas } from './grid'

describe('cuadrícula mensual (semanas desde el lunes)', () => {
  it('1 de diciembre de 2026 es martes', () => {
    expect(diaDeLaSemana(2026, 12, 1)).toBe(2)
  })

  it('diciembre de 2026 empieza el lunes 30 de noviembre', () => {
    const c = cuadriculaMes(2026, 12)
    expect(c).toHaveLength(42)
    expect(c[0].iso).toBe('2026-11-30')
    expect(c[0].delMes).toBe(false)
    expect(c[1].iso).toBe('2026-12-01')
    expect(c[1].delMes).toBe(true)
  })

  it('todas las semanas empiezan en lunes y los días son consecutivos', () => {
    const c = cuadriculaMes(2026, 12)
    c.forEach((celda, i) => {
      expect(celda.diaSemana).toBe((i % 7) + 1)
      if (i > 0) {
        const antes = Date.UTC(c[i - 1].y, c[i - 1].m - 1, c[i - 1].d)
        const ahora = Date.UTC(celda.y, celda.m - 1, celda.d)
        expect(ahora - antes).toBe(86_400_000)
      }
    })
  })

  it('febrero de 2028 (bisiesto) tiene 29 días del mes', () => {
    expect(cuadriculaMes(2028, 2).filter((x) => x.delMes)).toHaveLength(29)
    expect(cuadriculaMes(2027, 2).filter((x) => x.delMes)).toHaveLength(28)
  })

  it('enero de 2027 incluye días de diciembre de 2026', () => {
    const c = cuadriculaMes(2027, 1)
    expect(c[0].iso).toBe('2026-12-28')
    expect(c.find((x) => x.delMes)?.iso).toBe('2027-01-01')
  })

  it('cambio de año al navegar entre meses', () => {
    expect(mesMas(2026, 12, 1)).toEqual({ y: 2027, m: 1 })
    expect(mesMas(2027, 1, -1)).toEqual({ y: 2026, m: 12 })
    expect(mesMas(2026, 12, 13)).toEqual({ y: 2028, m: 1 })
  })
})
