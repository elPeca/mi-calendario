import Dexie, { type EntityTable } from 'dexie'
import type { Calendario, CopiaInterna, Dia, Festivo, Foto, Nota, Patron, Turno } from '../domain/types'

/**
 * Base de datos local (IndexedDB). Vive solo en el dispositivo del usuario.
 * Cada cambio de estructura debe añadir una nueva versión con .version(n+1) para no perder datos.
 */
class BaseDeDatos extends Dexie {
  calendarios!: EntityTable<Calendario, 'id'>
  turnos!: EntityTable<Turno, 'id'>
  dias!: Dexie.Table<Dia, [number, string]>
  patrones!: EntityTable<Patron, 'id'>
  fotos!: EntityTable<Foto, 'id'>
  copias!: EntityTable<CopiaInterna, 'id'>
  festivos!: EntityTable<Festivo, 'id'>

  constructor() {
    super('mi-calendario')
    this.version(1).stores({
      calendarios: '++id',
      turnos: '++id, calendarioId',
      dias: '[calendarioId+fecha], calendarioId',
    })
    // Versión 2: las notas pasan de texto simple a objetos; nuevas tablas de patrones, fotos y copias.
    this.version(2)
      .stores({
        calendarios: '++id',
        turnos: '++id, calendarioId',
        dias: '[calendarioId+fecha], calendarioId',
        patrones: '++id, calendarioId',
        fotos: '++id, calendarioId',
        copias: '++id',
      })
      .upgrade(async (tx) => {
        await tx.table('dias').toCollection().modify((d: { notas: unknown[] }) => {
          d.notas = (d.notas ?? []).map((n, i): Nota =>
            typeof n === 'string' ? { id: `m${i}-${Math.random().toString(36).slice(2, 7)}`, texto: n, fotos: [] } : (n as Nota),
          )
        })
      })
    // Versión 3: festivos.
    this.version(3).stores({
      calendarios: '++id',
      turnos: '++id, calendarioId',
      dias: '[calendarioId+fecha], calendarioId',
      patrones: '++id, calendarioId',
      fotos: '++id, calendarioId',
      copias: '++id',
      festivos: '++id, calendarioId, [calendarioId+fecha]',
    })
  }
}

export const db = new BaseDeDatos()
