import { describe, expect, it } from 'vitest'
import type { Dia, Turno } from '../../domain/types'
import { crearCsv } from './csv'

const turnos = new Map<number, Turno>([
  [1, { id: 1, calendarioId: 1, nombre: 'Mañana', abreviatura: 'M', fondo: '#fff', texto: '#000', inicio: '08:00', fin: '15:30' }],
  [2, { id: 2, calendarioId: 1, nombre: 'Libre', abreviatura: 'L', fondo: '#fff', texto: '#000' }],
])
const dias = new Map<string, Dia>([
  ['2026-12-02', { calendarioId: 1, fecha: '2026-12-02', turnos: [2], notas: [] }],
  ['2026-12-01', { calendarioId: 1, fecha: '2026-12-01', turnos: [1], notas: [{ id: 'a', texto: 'Dr "López"; 10h', fotos: [] }] }],
  ['2027-01-01', { calendarioId: 1, fecha: '2027-01-01', turnos: [1], notas: [] }],
])

describe('csv', () => {
  it('ordena por fecha, filtra por mes, escapa y no inventa horas', () => {
    const csv = crearCsv(dias, turnos, '2026-12').split('\r\n')
    expect(csv[0]).toBe('fecha;turnos;horas;notas')
    expect(csv[1]).toBe('2026-12-01;Mañana;7,5;"Dr ""López""; 10h"')
    expect(csv[2]).toBe('2026-12-02;Libre;0;')
    expect(csv.length).toBe(4)
  })
  it('sin filtro incluye todo', () => {
    expect(crearCsv(dias, turnos, '').split('\r\n').length).toBe(5)
  })
})
