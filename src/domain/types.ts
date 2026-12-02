/** Modelo interno de Mi Calendario. No depende del formato de Shifter. */

export interface Calendario {
  id?: number
  nombre: string
}

export interface Turno {
  id?: number
  calendarioId: number
  nombre: string
  abreviatura: string
  /** Color de fondo "#RRGGBB" (independiente del tema) */
  fondo: string
  /** Color del texto "#RRGGBB" */
  texto: string
  /** Horario opcional "HH:MM". Si no existe, el día se marca igual de completo. */
  inicio?: string
  fin?: string
  /** Segunda franja opcional (turno partido) */
  inicio2?: string
  fin2?: string
  /** Opciones avanzadas opcionales (se usarán en las estadísticas) */
  ingresoHora?: number
  ingresoHoraExtra?: number
  descansoMin?: number
  /** Valores crudos de origen para exportar sin pérdidas (Fase 3) */
  origen?: Record<string, unknown>
}

export interface Nota {
  /** Identificador único dentro del día */
  id: string
  texto: string
  /** Emoji elegido como icono (opcional) */
  icono?: string
  /** Identificadores de fotos guardadas en la tabla `fotos` */
  fotos: number[]
}

export interface Dia {
  calendarioId: number
  /** "AAAA-MM-DD" */
  fecha: string
  /** Máximo 2 turnos por día (compatibilidad con Shifter) */
  turnos: number[]
  /** Notas independientes del turno (puede haber varias) */
  notas: Nota[]
  /** Campos de Shifter que Mi Calendario aún no modela (alarmas, horas extra, icono...), para exportar sin pérdidas */
  origen?: Record<string, unknown>
}

export interface Festivo {
  id?: number
  calendarioId: number
  /** "AAAA-MM-DD" */
  fecha: string
  nombre: string
  /** Festivo oculto por el usuario (Shifter permite ocultarlos) */
  oculto?: boolean
}

/** Un patrón es un ciclo de días que se repite. Cada paso tiene de 0 a 2 turnos. */
export interface Patron {
  id?: number
  calendarioId: number
  nombre: string
  pasos: number[][]
}

export interface Foto {
  id?: number
  calendarioId: number
  blob: Blob
}

/** Copia de seguridad interna automática antes de operaciones destructivas. */
export interface CopiaInterna {
  id?: number
  creada: string
  motivo: string
  datos: {
    calendarios: Calendario[]
    turnos: Turno[]
    dias: Dia[]
    patrones: Patron[]
    fotos: Foto[]
    festivos?: Festivo[]
  }
}

export const MAX_TURNOS_POR_DIA = 2
