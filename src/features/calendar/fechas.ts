import { isoDe, parseIso } from '../../formats/shifter/date'

const MS_DIA = 86_400_000

/** Suma (o resta) días a una fecha "AAAA-MM-DD". */
export function sumarDias(iso: string, n: number): string {
  const f = parseIso(iso)
  if (!f) throw new RangeError(`Fecha no válida: ${iso}`)
  const d = new Date(Date.UTC(f.y, f.m - 1, f.d) + n * MS_DIA)
  return isoDe(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())
}

/** Días entre dos fechas (b - a). */
export function diferenciaDias(a: string, b: string): number {
  const fa = parseIso(a)
  const fb = parseIso(b)
  if (!fa || !fb) throw new RangeError(`Fecha no válida: ${a} / ${b}`)
  return Math.round((Date.UTC(fb.y, fb.m - 1, fb.d) - Date.UTC(fa.y, fa.m - 1, fa.d)) / MS_DIA)
}
