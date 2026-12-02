import { describe, expect, it } from 'vitest'
import { cssAShifterColor, shifterColorACss } from './color'

// Colores reales de los 7 turnos del archivo de prueba (confirmados a ojo por el usuario).
const REALES: Array<[number, string]> = [
  [-2407, '#FFF699'], [-10724253, '#5C5C63'],
  [-746814, '#F49AC2'], [-9763538, '#6B052E'],
  [-8729144, '#7ACDC8'], [-16752783, '#005F71'],
  [-1983764, '#E1BAEC'], [-10745512, '#5C0958'],
  [-3675698, '#C7E9CE'], [-15309480, '#166558'],
  [-6562568, '#9BDCF8'],
  [-551046, '#F7977A'], [-11204604, '#550804'],
]

describe('colores de Shifter', () => {
  it('convierte los colores reales a CSS', () => {
    for (const [n, css] of REALES) expect(shifterColorACss(n)).toBe(css)
  })

  it('ida y vuelta devuelve exactamente el mismo entero', () => {
    for (const [n, css] of REALES) expect(cssAShifterColor(css)).toBe(n)
  })

  it('negro y blanco', () => {
    expect(shifterColorACss(-16777216)).toBe('#000000')
    expect(shifterColorACss(-1)).toBe('#FFFFFF')
    expect(cssAShifterColor('#FFFFFF')).toBe(-1)
  })

  it('rechaza colores mal escritos', () => {
    expect(() => cssAShifterColor('rojo')).toThrow()
  })
})
