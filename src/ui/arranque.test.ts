import { describe, expect, it } from 'vitest'
import type { Dia } from '../domain/types'
import { diasCercanos, leerInstantanea } from './arranque'

const dia = (fecha: string): Dia => ({ calendarioId: 1, fecha, turnos: [], notas: [] })

describe('arranque rápido', () => {
  it('guarda solo el mes anterior, el actual y el siguiente (también con cambio de año)', () => {
    const dias = ['2026-10-31', '2026-11-01', '2026-12-15', '2027-01-31', '2027-02-01'].map(dia)
    expect(diasCercanos(dias, new Date(2026, 11, 5)).map((d) => d.fecha)).toEqual(['2026-11-01', '2026-12-15', '2027-01-31'])
  })
  it('sin almacenamiento o con datos rotos no falla', () => {
    expect(leerInstantanea()).toBeNull()
  })
})
