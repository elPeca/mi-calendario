import { describe, expect, it } from 'vitest'
import type { Dia, Turno } from '../../domain/types'
import { crearIcs } from './ics'

const turnos = new Map<number, Turno>([[1, { id: 1, calendarioId: 1, nombre: 'Mañana', abreviatura: 'M', fondo: '#fff', texto: '#000', inicio: '08:00', fin: '15:00' }]])
const dias = new Map<string, Dia>([
  ['2026-12-31', { calendarioId: 1, fecha: '2026-12-31', turnos: [1], notas: [{ id: 'a', texto: 'Cena, con; amigos\nen casa', fotos: [] }] }],
  ['2027-01-05', { calendarioId: 1, fecha: '2027-01-05', turnos: [1], notas: [] }],
])

describe('ics', () => {
  const ics = crearIcs('Mi cal', dias, turnos, '2026', new Date('2026-12-02T10:00:00Z'))
  it('eventos de día completo, fin = día siguiente (cambio de año), solo el periodo pedido', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
    expect(ics.trimEnd().endsWith('END:VCALENDAR')).toBe(true)
    expect(ics).toContain('DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101')
    expect(ics.match(/BEGIN:VEVENT/g)!.length).toBe(2) // turno + nota de 2026; el de 2027 se excluye
    expect(ics).toContain('DESCRIPTION:Horario: 08:00–15:00')
  })
  it('turnos sin abreviatura (solo color) no generan evento salvo que se pida', () => {
    const t2 = new Map<number, Turno>([[1, { id: 1, calendarioId: 1, nombre: 'Evento', abreviatura: '', fondo: '#f00', texto: '#fff' }]])
    const d = new Map<string, Dia>([['2026-12-09', { calendarioId: 1, fecha: '2026-12-09', turnos: [1], notas: [] }]])
    expect(crearIcs('x', d, t2, '').includes('BEGIN:VEVENT')).toBe(false)
    expect(crearIcs('x', d, t2, '', new Date(), true).includes('SUMMARY:Evento')).toBe(true)
  })
  it('escapa y separa título y resto de la nota', () => {
    expect(ics).toContain('SUMMARY:Cena\\, con\\; amigos')
    expect(ics).toContain('DESCRIPTION:en casa')
  })
  it('ningún renglón pasa de 75 bytes', () => {
    const largo = new Map<string, Dia>([['2026-12-01', { calendarioId: 1, fecha: '2026-12-01', turnos: [], notas: [{ id: 'b', texto: 'ñ'.repeat(200), fotos: [] }] }]])
    for (const l of crearIcs('x', largo, turnos, '').split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75)
  })
})
