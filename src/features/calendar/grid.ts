import { diasDelMes, isoDe } from '../../formats/shifter/date'

export interface Celda {
  /** Fecha interna "AAAA-MM-DD" */
  iso: string
  y: number
  m: number
  d: number
  /** false si el día pertenece al mes anterior o al siguiente */
  delMes: boolean
  /** 1 = lunes … 7 = domingo */
  diaSemana: number
}

/** 1 = lunes … 7 = domingo, para una fecha con mes de 1 a 12. */
export function diaDeLaSemana(y: number, m: number, d: number): number {
  const js = new Date(Date.UTC(y, m - 1, d)).getUTCDay() // 0 = domingo
  return js === 0 ? 7 : js
}

/** Mes anterior/siguiente con cambio de año. */
export function mesMas(y: number, m: number, delta: number): { y: number; m: number } {
  const total = y * 12 + (m - 1) + delta
  return { y: Math.floor(total / 12), m: (total % 12) + 1 }
}

/**
 * Cuadrícula de un mes con semanas que empiezan en lunes.
 * Devuelve siempre 42 celdas (6 semanas) para que la pantalla no salte de tamaño.
 */
export function cuadriculaMes(y: number, m: number, primerDiaSemana = 1): Celda[] {
  // Posición del día 1 dentro de la semana (1 = primer día de la semana elegido)
  const primero = ((diaDeLaSemana(y, m, 1) - primerDiaSemana + 7) % 7) + 1
  const previo = mesMas(y, m, -1)
  const siguiente = mesMas(y, m, 1)
  const diasPrevio = diasDelMes(previo.y, previo.m)
  const diasMes = diasDelMes(y, m)
  const celdas: Celda[] = []
  for (let i = 0; i < 42; i++) {
    const offset = i - (primero - 1) // 0 = día 1 del mes
    let cy = y, cm = m, cd = offset + 1, delMes = true
    if (offset < 0) { cy = previo.y; cm = previo.m; cd = diasPrevio + offset + 1; delMes = false }
    else if (offset >= diasMes) { cy = siguiente.y; cm = siguiente.m; cd = offset - diasMes + 1; delMes = false }
    celdas.push({ iso: isoDe(cy, cm, cd), y: cy, m: cm, d: cd, delMes, diaSemana: diaDeLaSemana(cy, cm, cd) })
  }
  return celdas
}

/** Número de semana ISO (1–53) de una fecha con mes de 1 a 12. */
export function numeroSemana(y: number, m: number, d: number): number {
  const f = new Date(Date.UTC(y, m - 1, d))
  const dia = f.getUTCDay() || 7
  f.setUTCDate(f.getUTCDate() + 4 - dia)
  const inicio = Date.UTC(f.getUTCFullYear(), 0, 1)
  return Math.ceil(((f.getTime() - inicio) / 86400000 + 1) / 7)
}

export const NOMBRES_MES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
]
export const DIAS_SEMANA_CORTOS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
