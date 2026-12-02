/** Formatos de hora y fecha elegidos en Ajustes (se guardan aquí para usarlos desde cualquier pantalla). */
let formatoHoraActual: 'auto' | '24h' | 'ampm' = 'auto'
let formatoFechaActual: 'auto' | 'dd/MM/aaaa' | 'MM/dd/aaaa' | 'aaaa/dd/MM' | 'aaaa/MM/dd' = 'auto'

export function definirFormatos(hora: typeof formatoHoraActual, fecha: typeof formatoFechaActual) {
  formatoHoraActual = hora
  formatoFechaActual = fecha
}

/** "15:30" → "15:30" (24h, también en automático por ser español) o "3:30 PM". */
export function formatoHora(hhmm: string): string {
  const r = /^(\d{1,2}):(\d{2})$/.exec(hhmm)
  if (!r || formatoHoraActual !== 'ampm') return hhmm
  const h = Number(r[1])
  return `${h % 12 === 0 ? 12 : h % 12}:${r[2]} ${h < 12 ? 'AM' : 'PM'}`
}

/** "2026-12-08" → "08/12/2026" según el formato elegido. */
export function fechaNumerica(iso: string): string {
  const [a, m, d] = iso.split('-')
  switch (formatoFechaActual) {
    case 'MM/dd/aaaa': return `${m}/${d}/${a}`
    case 'aaaa/dd/MM': return `${a}/${d}/${m}`
    case 'aaaa/MM/dd': return `${a}/${m}/${d}`
    default: return `${d}/${m}/${a}`
  }
}
