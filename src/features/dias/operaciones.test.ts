import { describe, expect, it } from 'vitest'
import type { Dia, Patron } from '../../domain/types'
import { diferenciaDias, sumarDias } from '../calendar/fechas'
import { alternarTurno, aplicarPatron, borrarDias, copiar, cortar, inversoDe, pegar, pintarDia, accionPincel } from './operaciones'

const CAL = 1
function dia(fecha: string, turnos: number[] = [], notas: string[] = []): Dia {
  return { calendarioId: CAL, fecha, turnos, notas: notas.map((t, i) => ({ id: `n${i}`, texto: t, fotos: [] })) }
}
function mapa(...ds: Dia[]) { return new Map(ds.map((d) => [d.fecha, d])) }

describe('sumar días', () => {
  it('cruza mes, año y bisiesto', () => {
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01')
    expect(sumarDias('2028-02-28', 1)).toBe('2028-02-29')
    expect(sumarDias('2027-02-28', 1)).toBe('2027-03-01')
    expect(sumarDias('2027-01-01', -1)).toBe('2026-12-31')
    expect(diferenciaDias('2026-12-01', '2027-01-01')).toBe(31)
  })
})

describe('alternar turno', () => {
  it('pone un turno a un día vacío y lo quita al repetir', () => {
    const puesto = alternarTurno(CAL, new Map(), ['2026-12-03'], 5)
    expect(puesto.get('2026-12-03')?.turnos).toEqual([5])
    const quitado = alternarTurno(CAL, mapa(dia('2026-12-03', [5])), ['2026-12-03'], 5)
    expect(quitado.get('2026-12-03')).toBeNull()
  })

  it('máximo 2 turnos: el tercero sustituye al segundo', () => {
    const c = alternarTurno(CAL, mapa(dia('2026-12-03', [1, 2])), ['2026-12-03'], 3)
    expect(c.get('2026-12-03')?.turnos).toEqual([1, 3])
  })

  it('en varios días: si todos lo tienen se quita, si no se añade a los que faltan', () => {
    const base = mapa(dia('2026-12-01', [4]), dia('2026-12-02'))
    const c = alternarTurno(CAL, base, ['2026-12-01', '2026-12-02'], 4)
    expect(c.get('2026-12-01')?.turnos).toEqual([4])
    expect(c.get('2026-12-02')?.turnos).toEqual([4])
    const todos = mapa(dia('2026-12-01', [4]), dia('2026-12-02', [4]))
    const q = alternarTurno(CAL, todos, ['2026-12-01', '2026-12-02'], 4)
    expect(q.get('2026-12-01')).toBeNull()
    expect(q.get('2026-12-02')).toBeNull()
  })

  it('quitar el turno no borra las notas del día', () => {
    const c = alternarTurno(CAL, mapa(dia('2026-12-07', [1], ['Veterinario'])), ['2026-12-07'], 1)
    expect(c.get('2026-12-07')?.notas[0].texto).toBe('Veterinario')
    expect(c.get('2026-12-07')?.turnos).toEqual([])
  })
})

describe('borrar días', () => {
  it('conserva las notas por defecto y las borra si se pide', () => {
    const base = mapa(dia('2026-12-07', [1], ['Veterinario']), dia('2026-12-08', [2]))
    const sinNotas = borrarDias(base, ['2026-12-07', '2026-12-08'], false)
    expect(sinNotas.get('2026-12-07')?.notas).toHaveLength(1)
    expect(sinNotas.get('2026-12-08')).toBeNull()
    expect(borrarDias(base, ['2026-12-07'], true).get('2026-12-07')).toBeNull()
  })
})

describe('copiar y pegar', () => {
  it('mantiene la separación entre días y cruza de mes y de año', () => {
    const base = mapa(dia('2026-12-30', [1]), dia('2026-12-31', [2]), dia('2027-01-02', [3], ['Nota']))
    const clip = copiar(base, ['2027-01-02', '2026-12-30', '2026-12-31'])
    expect(clip.abarca).toBe(4)
    const c = pegar(CAL, clip, '2028-02-27')
    expect(c.get('2028-02-27')?.turnos).toEqual([1])
    expect(c.get('2028-02-28')?.turnos).toEqual([2])
    expect(c.get('2028-02-29')).toBeUndefined() // hueco sin copiar: no se toca
    expect(c.get('2028-03-01')?.turnos).toEqual([3])
    expect(c.get('2028-03-01')?.notas[0].texto).toBe('Nota')
  })

  it('cortar = copiar + borrar: el origen queda vacío y el destino lleno', () => {
    const base = mapa(dia('2026-12-01', [5]), dia('2026-12-02', [5]))
    const clip = copiar(base, ['2026-12-01', '2026-12-02'])
    const borrado = borrarDias(base, ['2026-12-01', '2026-12-02'], true)
    expect(borrado.get('2026-12-01')).toBeNull()
    const pegado = pegar(CAL, clip, '2026-12-10')
    expect(pegado.get('2026-12-10')?.turnos).toEqual([5])
    expect(pegado.get('2026-12-11')?.turnos).toEqual([5])
  })

  it('cortar quita turnos y notas de texto, pero deja las notas con fotos', () => {
    const d = dia('2026-12-01', [5], ['Solo texto', 'Con foto'])
    d.notas[1].fotos = [7]
    const c = cortar(mapa(d), ['2026-12-01'])
    expect(c.get('2026-12-01')?.turnos).toEqual([])
    expect(c.get('2026-12-01')?.notas.map((n) => n.texto)).toEqual(['Con foto'])
    expect(cortar(mapa(dia('2026-12-02', [1])), ['2026-12-02']).get('2026-12-02')).toBeNull()
  })

  it('un día copiado vacío vacía el día de destino', () => {
    const clip = copiar(new Map(), ['2026-12-01'])
    expect(pegar(CAL, clip, '2026-12-05').get('2026-12-05')).toBeNull()
  })

  it('las notas pegadas no comparten identificador ni fotos con las originales', () => {
    const origen = dia('2026-12-01', [], ['Hola'])
    origen.notas[0].fotos = [99]
    const c = pegar(CAL, copiar(mapa(origen), ['2026-12-01']), '2026-12-09')
    expect(c.get('2026-12-09')?.notas[0].fotos).toEqual([])
    expect(c.get('2026-12-09')?.notas[0].id).not.toBe('n0')
  })
})

describe('patrones', () => {
  const patron: Patron = { calendarioId: CAL, nombre: 'M M T T L L', pasos: [[1], [1], [2], [2], [], []] }

  it('repite el ciclo y empieza por el primer paso', () => {
    const c = aplicarPatron(CAL, new Map(), patron, '2026-12-01', 8)
    const turnos = [...c.keys()].sort().map((f) => c.get(f)?.turnos ?? [])
    expect(turnos).toEqual([[1], [1], [2], [2], [], [], [1], [1]])
    expect(c.size).toBe(8)
  })

  it('cruza el cambio de año', () => {
    const c = aplicarPatron(CAL, new Map(), patron, '2026-12-30', 4)
    expect(c.get('2026-12-30')?.turnos).toEqual([1])
    expect(c.get('2027-01-02')?.turnos).toEqual([2])
  })

  it('conserva las notas y quita los turnos en los pasos libres', () => {
    const base = mapa(dia('2026-12-05', [9], ['Cumple']))
    const c = aplicarPatron(CAL, base, patron, '2026-12-01', 6)
    expect(c.get('2026-12-05')?.turnos).toEqual([])
    expect(c.get('2026-12-05')?.notas[0].texto).toBe('Cumple')
  })

  it('patrón sin pasos no cambia nada', () => {
    expect(aplicarPatron(CAL, new Map(), { ...patron, pasos: [] }, '2026-12-01', 5).size).toBe(0)
  })
})

describe('deshacer', () => {
  it('el inverso restaura el estado anterior, también de días que no existían', () => {
    const base = mapa(dia('2026-12-01', [1]))
    const cambios = alternarTurno(CAL, base, ['2026-12-01', '2026-12-02'], 2)
    const inverso = inversoDe(base, cambios)
    expect(inverso.get('2026-12-01')?.turnos).toEqual([1])
    expect(inverso.get('2026-12-02')).toBeNull()
  })
})

describe('pintar días (pincel, como en Shifter)', () => {
  it('en un día vacío pone el turno', () => {
    expect(pintarDia(CAL, new Map(), '2026-12-05', 2).get('2026-12-05')?.turnos).toEqual([2])
  })
  it('tocar otra vez con el mismo pincel quita el turno y conserva las notas', () => {
    const base = mapa(dia('2026-12-01', [1], ['Médico']))
    const c = pintarDia(CAL, base, '2026-12-01', 1)
    expect(c.get('2026-12-01')?.turnos).toEqual([])
    expect(c.get('2026-12-01')?.notas).toHaveLength(1)
  })
  it('un día solo con ese turno y sin notas se borra', () => {
    expect(pintarDia(CAL, mapa(dia('2026-12-01', [1])), '2026-12-01', 1).get('2026-12-01')).toBeNull()
  })
  it('con otro pincel el turno nuevo queda como segundo turno', () => {
    expect(pintarDia(CAL, mapa(dia('2026-12-01', [1])), '2026-12-01', 3).get('2026-12-01')?.turnos).toEqual([1, 3])
  })
  it('con dos turnos, el pincel de uno de ellos lo quita y se queda el otro', () => {
    const base = mapa(dia('2026-12-01', [1, 3]))
    expect(pintarDia(CAL, base, '2026-12-01', 1).get('2026-12-01')?.turnos).toEqual([3])
  })
  it('con dos turnos y un pincel distinto, sustituye el segundo', () => {
    expect(pintarDia(CAL, mapa(dia('2026-12-01', [1, 2])), '2026-12-01', 3).get('2026-12-01')?.turnos).toEqual([1, 3])
  })
  it('la goma quita todos los turnos', () => {
    const base = mapa(dia('2026-12-01', [1, 2], ['Nota']))
    expect(pintarDia(CAL, base, '2026-12-01', null).get('2026-12-01')?.turnos).toEqual([])
  })
  it('al arrastrar se repite la misma acción: poner no quita y quitar no pone', () => {
    const base = mapa(dia('2026-12-01', [1]), dia('2026-12-02'))
    expect(accionPincel(base, '2026-12-02', 1)).toBe('poner')
    expect(accionPincel(base, '2026-12-01', 1)).toBe('quitar')
    expect(pintarDia(CAL, base, '2026-12-01', 1, 'poner').size).toBe(0)
    expect(pintarDia(CAL, base, '2026-12-02', 1, 'quitar').size).toBe(0)
    expect(pintarDia(CAL, base, '2026-12-02', 1, 'poner').get('2026-12-02')?.turnos).toEqual([1])
  })
})
