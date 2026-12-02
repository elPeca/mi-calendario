import type { CSSProperties } from 'react'
import type { Dia, Turno } from '../domain/types'

/**
 * Estilo de una celda de día. El día SIEMPRE se pinta completo con el color del turno.
 * Con dos turnos se reparte el color en dos mitades horizontales (arriba y abajo,
 * como en Shifter); nunca por horas.
 */
export function estiloDia(dia: Dia | undefined, turnoPorId: Map<number, Turno>): CSSProperties {
  const ts = turnosDelDia(dia, turnoPorId)
  if (ts.length === 0) return {}
  if (ts.length === 1) return { background: ts[0].fondo, color: textoLegible(ts[0]) }
  return {
    background: `linear-gradient(180deg, ${ts[0].fondo} 50%, ${ts[1].fondo} 50%)`,
    color: textoLegible(ts[0]),
  }
}

function luminancia(hex: string): number | null {
  const r = /^#([0-9a-fA-F]{6})$/.exec(hex)
  if (!r) return null
  const v = parseInt(r[1], 16)
  const f = (c: number) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 }
  return 0.2126 * f((v >> 16) & 255) + 0.7152 * f((v >> 8) & 255) + 0.0722 * f(v & 255)
}

/**
 * Color de letra que SIEMPRE se lee sobre el fondo del turno. Se respeta el color de texto
 * elegido, salvo que apenas contraste con el fondo (entonces blanco o negro, el que mejor se lea).
 */
export function textoLegible(t: Pick<Turno, 'fondo' | 'texto'>): string {
  const lf = luminancia(t.fondo)
  if (lf === null) return t.texto
  const lt = luminancia(t.texto)
  const contraste = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
  if (lt !== null && contraste(lf, lt) >= 3) return t.texto
  return contraste(lf, 0) >= contraste(lf, 1) ? '#1A1A1A' : '#FFFFFF'
}

export function turnosDelDia(dia: Dia | undefined, turnoPorId: Map<number, Turno>): Turno[] {
  return (dia?.turnos ?? []).map((id) => turnoPorId.get(id)).filter((t): t is Turno => !!t)
}
