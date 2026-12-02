import type { Database, SqlJsStatic } from 'sql.js'

/**
 * Lectura de un archivo .Shifter (SQLite 3). Se abre SIEMPRE en memoria a partir de los bytes:
 * el archivo original del usuario nunca se modifica.
 *
 * Es tolerante con el esquema: lee las tablas y columnas que existan en el archivo real y no
 * falla si falta alguna (otras versiones de Shifter podrían no tener todas las columnas).
 */

export type Valor = number | string | Uint8Array | null
export type Fila = Record<string, Valor>

export const TABLAS_CONOCIDAS = ['dias', 'tablaTurnos', 'nombreCalendario', 'patrones', 'contenidoPatron', 'festivos'] as const

export interface ArchivoShifter {
  /** Todas las tablas del archivo (también las desconocidas) y sus columnas */
  columnas: Record<string, string[]>
  /** Filas de cada tabla conocida (vacío si la tabla no existe) */
  dias: Fila[]
  turnos: Fila[]
  calendarios: Fila[]
  patrones: Fila[]
  contenidoPatron: Fila[]
  festivos: Fila[]
  /** Tablas que no conocemos; se avisan al usuario pero no se importan */
  tablasDesconocidas: string[]
  /** Tablas conocidas que faltan en el archivo */
  tablasFaltantes: string[]
}

export class ArchivoNoValido extends Error {}

function filasDe(db: Database, tabla: string): { columnas: string[]; filas: Fila[] } {
  const r = db.exec(`SELECT * FROM "${tabla}"`)
  if (r.length === 0) {
    const cols = db.exec(`PRAGMA table_info("${tabla}")`)
    return { columnas: cols[0]?.values.map((v) => String(v[1])) ?? [], filas: [] }
  }
  const { columns, values } = r[0]
  const filas = values.map((v) => Object.fromEntries(columns.map((c, i) => [c, v[i] as Valor])) as Fila)
  return { columnas: columns, filas }
}

export function leerShifter(SQL: SqlJsStatic, bytes: Uint8Array): ArchivoShifter {
  const cabecera = new TextDecoder().decode(bytes.slice(0, 15))
  if (cabecera !== 'SQLite format 3') throw new ArchivoNoValido('El archivo no es una base de datos SQLite, así que no parece un archivo de Shifter.')

  let db: Database
  try {
    db = new SQL.Database(bytes)
  } catch {
    throw new ArchivoNoValido('No se pudo abrir el archivo. Puede estar dañado.')
  }
  try {
    const existentes = db.exec(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'`)[0]?.values.map((v) => String(v[0])) ?? []
    const tablasFaltantes = TABLAS_CONOCIDAS.filter((t) => !existentes.includes(t))
    // Un archivo sin ninguna de las tablas principales no es de Shifter
    if (!existentes.includes('dias') && !existentes.includes('tablaTurnos')) {
      throw new ArchivoNoValido('Es una base de datos SQLite, pero no tiene las tablas de Shifter (dias y tablaTurnos).')
    }
    const columnas: Record<string, string[]> = {}
    const leer = (t: string): Fila[] => {
      if (!existentes.includes(t)) return []
      const r = filasDe(db, t)
      columnas[t] = r.columnas
      return r.filas
    }
    const resultado: ArchivoShifter = {
      columnas,
      dias: leer('dias'),
      turnos: leer('tablaTurnos'),
      calendarios: leer('nombreCalendario'),
      patrones: leer('patrones'),
      contenidoPatron: leer('contenidoPatron'),
      festivos: leer('festivos'),
      tablasDesconocidas: existentes.filter((t) => !(TABLAS_CONOCIDAS as readonly string[]).includes(t)),
      tablasFaltantes,
    }
    for (const t of resultado.tablasDesconocidas) columnas[t] = filasDe(db, t).columnas
    return resultado
  } finally {
    db.close()
  }
}
