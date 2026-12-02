import { describe, expect, it } from 'vitest'
import type { Dia, Turno } from '../../domain/types'
import { calcularEstadisticas, minutosDeTurno, textoHoras } from './estadisticas'

const t = (id: number, extra: Partial<Turno> = {}): Turno => ({ id, calendarioId: 1, nombre: 'T' + id, abreviatura: '', fondo: '#fff', texto: '#000', ...extra })
const dia = (fecha: string, turnos: number[], notas = 0): Dia => ({ calendarioId: 1, fecha, turnos, notas: Array.from({ length: notas }, (_, i) => ({ id: 'n' + i, texto: 'x', fotos: [] })) })

describe('estadísticas', () => {
  it('horas: sin horario es 0, nocturno cruza medianoche, descanso se resta, partido suma', () => {
    expect(minutosDeTurno(t(1))).toBe(0)
    expect(minutosDeTurno(t(1, { inicio: '08:00', fin: '15:30' }))).toBe(450)
    expect(minutosDeTurno(t(1, { inicio: '22:00', fin: '06:00' }))).toBe(480)
    expect(minutosDeTurno(t(1, { inicio: '08:00', fin: '16:00', descansoMin: 30 }))).toBe(450)
    expect(minutosDeTurno(t(1, { inicio: '08:00', fin: '12:00', inicio2: '16:00', fin2: '20:00' }))).toBe(480)
  })
  it('cuenta días por turno y mes; sin horario cuenta el día con 0 horas', () => {
    const turnos = new Map([[1, t(1, { inicio: '08:00', fin: '16:00' })], [2, t(2)]])
    const dias = new Map([
      ['2026-12-01', dia('2026-12-01', [1], 1)], ['2026-12-02', dia('2026-12-02', [1, 2])],
      ['2026-12-03', dia('2026-12-03', [2])], ['2027-01-01', dia('2027-01-01', [1])],
    ])
    const mes = calcularEstadisticas(dias, turnos, '2026-12')
    expect(mes.diasConTurno).toBe(3)
    expect(mes.diasConNota).toBe(1)
    expect(mes.minutosTotales).toBe(960)
    expect(mes.porTurno).toEqual([{ turnoId: 1, dias: 2, minutos: 960 }, { turnoId: 2, dias: 2, minutos: 0 }])
    expect(calcularEstadisticas(dias, turnos, '2027').diasConTurno).toBe(1)
  })
  it('formato de horas', () => {
    expect(textoHoras(0)).toBe('—')
    expect(textoHoras(450)).toBe('7 h 30 min')
    expect(textoHoras(480)).toBe('8 h')
  })
})
