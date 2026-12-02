import type { Dia, Turno } from '../../domain/types'

function escapar(t: string): string {
  return t.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,')
}

/** Dobla renglones largos (máx. 75 bytes UTF-8 por renglón, continuación con un espacio). */
function doblar(linea: string): string[] {
  const enc = new TextEncoder()
  const out: string[] = []
  let actual = ''
  let bytes = 0
  for (const ch of linea) {
    const b = enc.encode(ch).length
    const limite = out.length === 0 ? 75 : 74
    if (bytes + b > limite) { out.push(actual); actual = ''; bytes = 0 }
    actual += ch; bytes += b
  }
  out.push(actual)
  return out.map((l, i) => (i === 0 ? l : ' ' + l))
}

const compacta = (iso: string) => iso.replace(/-/g, '')

function diaSiguiente(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const f = new Date(Date.UTC(y, m - 1, d + 1))
  return `${f.getUTCFullYear()}${String(f.getUTCMonth() + 1).padStart(2, '0')}${String(f.getUTCDate()).padStart(2, '0')}`
}

/**
 * Archivo .ics (Google Calendar, Apple Calendar, Outlook…): un evento de día completo por cada
 * turno de cada día, y otro por cada nota. El día es la unidad: el horario del turno, si existe,
 * solo va en la descripción. Los turnos sin abreviatura (días que solo van coloreados, sin texto)
 * no se exportan salvo que se pida con `incluirSoloColor`. Solo días cuya fecha empieza por `prefijo` ("" = todos).
 */
export function crearIcs(nombreCalendario: string, dias: Map<string, Dia>, turnoPorId: Map<number, Turno>, prefijo: string, ahora = new Date(), incluirSoloColor = false): string {
  const sello = ahora.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const L: string[] = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mi Calendario//ES', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${escapar(nombreCalendario)}`]
  const evento = (uid: string, fecha: string, titulo: string, descripcion?: string) => {
    L.push('BEGIN:VEVENT', `UID:${uid}@mi-calendario`, `DTSTAMP:${sello}`, `DTSTART;VALUE=DATE:${compacta(fecha)}`, `DTEND;VALUE=DATE:${diaSiguiente(fecha)}`,
      `SUMMARY:${escapar(titulo)}`)
    if (descripcion) L.push(`DESCRIPTION:${escapar(descripcion)}`)
    L.push('TRANSP:TRANSPARENT', 'END:VEVENT')
  }
  const ordenados = [...dias.values()].filter((d) => d.fecha.startsWith(prefijo)).sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0))
  for (const d of ordenados) {
    for (const id of d.turnos) {
      const t = turnoPorId.get(id)
      if (!t) continue
      if (!incluirSoloColor && !t.abreviatura.trim()) continue // turno que en el calendario solo lleva color: no es un evento
      const horario = [t.inicio && t.fin ? `${t.inicio}–${t.fin}` : '', t.inicio2 && t.fin2 ? `${t.inicio2}–${t.fin2}` : ''].filter(Boolean).join(' y ')
      evento(`${d.fecha}-t${id}`, d.fecha, t.nombre || t.abreviatura || 'Turno', horario ? `Horario: ${horario}` : undefined)
    }
    d.notas.forEach((n, i) => {
      const [primera, ...resto] = n.texto.split(/\r?\n/)
      evento(`${d.fecha}-n${i}-${n.id}`, d.fecha, primera || 'Nota', resto.join('\n') || undefined)
    })
  }
  L.push('END:VCALENDAR')
  return L.flatMap(doblar).join('\r\n') + '\r\n'
}
