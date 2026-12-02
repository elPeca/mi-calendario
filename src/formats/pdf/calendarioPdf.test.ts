import { describe, expect, it } from 'vitest'
import type { Dia, Turno } from '../../domain/types'
import { crearPdf, partirTexto } from './calendarioPdf'

const turnos = new Map<number, Turno>([
  [1, { id: 1, calendarioId: 1, nombre: 'Mañana', abreviatura: 'M', fondo: '#4C8DFF', texto: '#000000' }],
])
const dias = new Map<string, Dia>([
  ['2026-12-03', { calendarioId: 1, fecha: '2026-12-03', turnos: [1], notas: [{ id: 'a', texto: 'Médico (10:00) ñandú', fotos: [] }] }],
])
const texto = (b: Uint8Array) => Array.from(b, (x) => String.fromCharCode(x)).join('')

describe('pdf', () => {
  it('genera un PDF válido: cabecera, final y tabla de posiciones correcta', () => {
    const pdf = texto(crearPdf({ nombreCalendario: 'Mi calendario', meses: [{ y: 2026, m: 12 }, { y: 2027, m: 1 }], primerDia: 1, dias, turnoPorId: turnos, colorTexto: () => '#000000' }))
    expect(pdf.startsWith('%PDF-1.4')).toBe(true)
    expect(pdf.trimEnd().endsWith('%%EOF')).toBe(true)
    expect(pdf).toContain('/Count 2')
    const inicio = Number(/startxref\n(\d+)/.exec(pdf)![1])
    expect(pdf.slice(inicio, inicio + 4)).toBe('xref')
    // cada posición de la tabla apunta al inicio de su objeto
    const lineas = [...pdf.slice(inicio).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]))
    lineas.forEach((p, i) => expect(pdf.slice(p).startsWith(`${i + 1} 0 obj`)).toBe(true))
    // el texto con tildes y paréntesis va escapado
    expect(pdf).toContain('M\xe9dico \\(10:00\\) \xf1and\xfa')
  })
  it('parte textos largos en renglones', () => {
    expect(partirTexto('hola mundo cruel', 10)).toEqual(['hola mundo', 'cruel'])
    expect(partirTexto('abcdefghijkl', 5)).toEqual(['abcde', 'fghij', 'kl'])
  })
})
