/**
 * Fechas de Shifter.
 *
 * Shifter guarda la fecha como AAAA*10000 + MES0*100 + DD, donde MES0 va de 0 a 11
 * (enero = 0, diciembre = 11). Por eso 20261101 es el 1 de DICIEMBRE de 2026.
 * Nunca se debe interpretar como AAAAMMDD normal. Ver docs/SHIFTER_FORMAT.md.
 */

export interface FechaSimple {
  /** Año completo, por ejemplo 2026 */
  y: number
  /** Mes de 1 a 12 (el normal, no el de Shifter) */
  m: number
  /** Día del mes */
  d: number
}

export function esBisiesto(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
}

/** Número de días de un mes (m de 1 a 12). */
export function diasDelMes(y: number, m: number): number {
  if (m === 2) return esBisiesto(y) ? 29 : 28
  return [4, 6, 9, 11].includes(m) ? 30 : 31
}

function esFechaReal(y: number, m: number, d: number): boolean {
  return (
    Number.isInteger(y) && Number.isInteger(m) && Number.isInteger(d) &&
    y >= 1 && y <= 9999 && m >= 1 && m <= 12 && d >= 1 && d <= diasDelMes(y, m)
  )
}

/**
 * Convierte el valor interno de Shifter en una fecha normal.
 * Devuelve null si el valor no es una fecha real (mes interno > 11, día inexistente...).
 */
export function parseShifterDate(valor: number): FechaSimple | null {
  if (!Number.isInteger(valor) || valor < 0) return null
  const y = Math.floor(valor / 10000)
  const mesInterno = Math.floor(valor / 100) % 100
  const d = valor % 100
  const m = mesInterno + 1
  return esFechaReal(y, m, d) ? { y, m, d } : null
}

/** Convierte una fecha normal (mes de 1 a 12) en el valor interno de Shifter. */
export function formatShifterDate(y: number, m: number, d: number): number {
  if (!esFechaReal(y, m, d)) throw new RangeError(`Fecha no válida: ${y}-${m}-${d}`)
  return y * 10000 + (m - 1) * 100 + d
}

/** Valor de Shifter → texto interno "AAAA-MM-DD", o null si no es una fecha real. */
export function shifterAIso(valor: number): string | null {
  const f = parseShifterDate(valor)
  return f ? isoDe(f.y, f.m, f.d) : null
}

/** Texto interno "AAAA-MM-DD" → valor de Shifter. */
export function isoAShifter(iso: string): number {
  const f = parseIso(iso)
  if (!f) throw new RangeError(`Fecha no válida: ${iso}`)
  return formatShifterDate(f.y, f.m, f.d)
}

export function isoDe(y: number, m: number, d: number): string {
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

export function parseIso(iso: string): FechaSimple | null {
  const r = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!r) return null
  const f = { y: Number(r[1]), m: Number(r[2]), d: Number(r[3]) }
  return esFechaReal(f.y, f.m, f.d) ? f : null
}
