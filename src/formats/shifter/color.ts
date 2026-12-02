/**
 * Colores de Shifter: enteros de 32 bits con signo, formato ARGB de Android.
 * Ejemplo: -2407 = 0xFFFFF699 = #FFF699 (amarillo pastel).
 */

/** Entero de Shifter → "#RRGGBB" (se ignora la transparencia, siempre es FF en los archivos vistos). */
export function shifterColorACss(valor: number): string {
  const sinSigno = valor >>> 0
  return '#' + (sinSigno & 0xffffff).toString(16).toUpperCase().padStart(6, '0')
}

/** "#RRGGBB" → entero de Shifter (ARGB con alfa FF, con signo). */
export function cssAShifterColor(css: string): number {
  const r = /^#([0-9a-fA-F]{6})$/.exec(css)
  if (!r) throw new RangeError(`Color no válido: ${css}`)
  return (0xff000000 | parseInt(r[1], 16)) | 0
}
