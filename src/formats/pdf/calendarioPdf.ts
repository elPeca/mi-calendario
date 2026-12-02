import type { Dia, Turno } from '../../domain/types'
import { cuadriculaMes, DIAS_SEMANA_CORTOS, NOMBRES_MES } from '../../features/calendar/grid'

/**
 * Generador mínimo de PDF (sin dependencias, funciona sin conexión): un mes por página, A4 vertical,
 * con los colores de los turnos y las notas de cada día. Usa las letras estándar de PDF (Helvetica).
 */

export interface OpcionesPdf {
  nombreCalendario: string
  meses: Array<{ y: number; m: number }>
  /** 1 = lunes … 7 = domingo */
  primerDia: number
  dias: Map<string, Dia>
  turnoPorId: Map<number, Turno>
  /** Color de letra legible sobre el fondo de un turno ("#RRGGBB") */
  colorTexto: (t: Turno) => string
}

const ANCHO = 595, ALTO = 842, MARGEN = 30

/** Texto → cadena de bytes en WinAnsi (tildes y ñ valen; lo que no existe se cambia por «?»). */
function winAnsi(t: string): string {
  let r = ''
  for (const ch of t.replace(/[\r\n\t]+/g, ' ')) {
    const c = ch.codePointAt(0)!
    r += c >= 32 && c < 256 ? ch : ch === '€' ? '\x80' : '?'
  }
  return r.replace(/([\\()])/g, '\\$1')
}

function rgb(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return '0.9 0.9 0.9'
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => (v / 255).toFixed(3)).join(' ')
}

const num = (n: number) => n.toFixed(2)

/** Parte un texto en renglones de como mucho `max` letras (aproximado, la letra Helvetica mide ~0,5 de su tamaño). */
export function partirTexto(texto: string, max: number): string[] {
  const out: string[] = []
  let linea = ''
  for (const palabra of texto.split(/\s+/).filter(Boolean)) {
    let p = palabra
    while (p.length > max) { if (linea) { out.push(linea); linea = '' } out.push(p.slice(0, max)); p = p.slice(max) }
    if (!linea) linea = p
    else if ((linea + ' ' + p).length <= max) linea += ' ' + p
    else { out.push(linea); linea = p }
  }
  if (linea) out.push(linea)
  return out
}

function paginaMes(o: OpcionesPdf, y: number, m: number): string {
  const celdas = cuadriculaMes(y, m, o.primerDia)
  const filas = celdas.slice(35).some((c) => c.delMes) ? 6 : 5
  const w = (ANCHO - 2 * MARGEN) / 7
  const cabY = ALTO - MARGEN - 40 // borde superior de la cabecera de días
  const alto = Math.min(110, (cabY - 18 - MARGEN) / filas)
  const c: string[] = []
  const texto = (x: number, yy: number, s: string, tam: number, negrita = false, color = '0 0 0') =>
    c.push(`BT ${color} rg /${negrita ? 'F2' : 'F1'} ${tam} Tf ${num(x)} ${num(yy)} Td (${winAnsi(s)}) Tj ET`)

  texto(MARGEN, ALTO - MARGEN - 16, `${NOMBRES_MES[m - 1][0].toUpperCase()}${NOMBRES_MES[m - 1].slice(1)} ${y}`, 22, true)
  texto(MARGEN, ALTO - MARGEN - 32, o.nombreCalendario, 10, false, '0.4 0.4 0.4')

  for (let i = 0; i < 7; i++) {
    const x = MARGEN + i * w
    c.push(`0.93 0.93 0.93 rg ${num(x)} ${num(cabY - 18)} ${num(w)} 18 re f`)
    texto(x + 4, cabY - 13, DIAS_SEMANA_CORTOS[(o.primerDia - 1 + i) % 7], 10, true)
  }

  for (let f = 0; f < filas; f++) {
    for (let i = 0; i < 7; i++) {
      const cel = celdas[f * 7 + i]
      const x = MARGEN + i * w
      const top = cabY - 18 - f * alto
      const yb = top - alto
      const dia = cel.delMes ? o.dias.get(cel.iso) : undefined
      const ts = (dia?.turnos ?? []).map((id) => o.turnoPorId.get(id)).filter((t): t is Turno => !!t)
      let tinta = cel.delMes ? '0 0 0' : '0.7 0.7 0.7'
      if (cel.delMes && ts.length === 1) { c.push(`${rgb(ts[0].fondo)} rg ${num(x)} ${num(yb)} ${num(w)} ${num(alto)} re f`); tinta = rgb(o.colorTexto(ts[0])) }
      else if (cel.delMes && ts.length >= 2) {
        c.push(`${rgb(ts[0].fondo)} rg ${num(x)} ${num(yb + alto / 2)} ${num(w)} ${num(alto / 2)} re f`)
        c.push(`${rgb(ts[1].fondo)} rg ${num(x)} ${num(yb)} ${num(w)} ${num(alto / 2)} re f`)
        tinta = rgb(o.colorTexto(ts[0]))
      }
      c.push(`0.6 0.6 0.6 RG 0.5 w ${num(x)} ${num(yb)} ${num(w)} ${num(alto)} re S`)
      // Todo lo de dentro se recorta a la casilla
      c.push(`q ${num(x + 1)} ${num(yb + 1)} ${num(w - 2)} ${num(alto - 2)} re W n`)
      texto(x + 3, top - 11, String(cel.d), 10, true, tinta)
      if (cel.delMes) {
        let yy = top - 22
        for (const t of ts) { texto(x + 3, yy, t.abreviatura || t.nombre, 8, true, tinta); yy -= 9 }
        const maxLetras = Math.floor((w - 6) / (6.5 * 0.5))
        for (const n of dia?.notas ?? []) for (const l of partirTexto(n.texto, maxLetras)) { texto(x + 3, yy, l, 6.5, false, tinta); yy -= 7.5 }
      }
      c.push('Q')
    }
  }
  return c.join('\n')
}

export function crearPdf(o: OpcionesPdf): Uint8Array {
  const objetos: string[] = []
  const nuevo = (cuerpo: string) => { objetos.push(cuerpo); return objetos.length }
  nuevo('<< /Type /Catalog /Pages 2 0 R >>')
  nuevo('') // 2: lista de páginas (se rellena al final)
  nuevo('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
  nuevo('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>')
  const paginas: number[] = []
  for (const { y, m } of o.meses) {
    const flujo = paginaMes(o, y, m)
    const cont = nuevo(`<< /Length ${flujo.length} >>\nstream\n${flujo}\nendstream`)
    paginas.push(nuevo(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ANCHO} ${ALTO}] /Contents ${cont} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >>`))
  }
  objetos[1] = `<< /Type /Pages /Kids [${paginas.map((p) => `${p} 0 R`).join(' ')}] /Count ${paginas.length} >>`

  let pdf = '%PDF-1.4\n'
  const posiciones: number[] = []
  objetos.forEach((cuerpo, i) => { posiciones.push(pdf.length); pdf += `${i + 1} 0 obj\n${cuerpo}\nendobj\n` })
  const xref = pdf.length
  pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`
  for (const p of posiciones) pdf += `${String(p).padStart(10, '0')} 00000 n \n`
  pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`

  const bytes = new Uint8Array(pdf.length) // todo es de 1 byte por letra (WinAnsi)
  for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i) & 255
  return bytes
}
