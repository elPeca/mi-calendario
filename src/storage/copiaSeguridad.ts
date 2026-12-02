import type { Table } from 'dexie'
import { crearArchivoCopia, prepararAnadido, type ArchivoCopia, type DatosCopia, type FotoCopia } from '../formats/backup/copia'
import { db } from './db'
import { crearCopiaInterna } from './repositorio'

const CLAVE_AJUSTES = 'mi-calendario:ajustes'

function blobABase64(blob: Blob): Promise<string> {
  return new Promise((ok, mal) => {
    const lector = new FileReader()
    lector.onload = () => ok(String(lector.result).split(',')[1] ?? '')
    lector.onerror = () => mal(lector.error)
    lector.readAsDataURL(blob)
  })
}

function base64ABlob(base64: string, tipo: string): Blob {
  const bin = atob(base64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: tipo })
}

/** Reúne todos los datos del dispositivo en un archivo de copia (sin tocar nada). */
export async function crearCopiaCompleta(): Promise<ArchivoCopia> {
  const [calendarios, turnos, dias, patrones, festivos, fotosDb] = await Promise.all([
    db.calendarios.toArray(), db.turnos.toArray(), db.dias.toArray(), db.patrones.toArray(), db.festivos.toArray(), db.fotos.toArray(),
  ])
  const fotos: FotoCopia[] = []
  for (const f of fotosDb) fotos.push({ id: f.id!, calendarioId: f.calendarioId, tipo: f.blob.type || 'image/jpeg', base64: await blobABase64(f.blob) })
  let ajustes: Record<string, unknown> | undefined
  try { const bruto = localStorage.getItem(CLAVE_AJUSTES); if (bruto) ajustes = JSON.parse(bruto) } catch { /* sin ajustes */ }
  return crearArchivoCopia({ calendarios, turnos, dias, patrones, festivos, fotos }, ajustes)
}

async function siguienteId(tabla: Table<{ id?: number }, number>): Promise<number> {
  const ultimo = await tabla.orderBy(':id').last()
  return (ultimo?.id ?? 0) + 1
}

export type ModoRestaurar = 'anadir' | 'reemplazar'

/**
 * Restaura una copia. Antes de cambiar nada guarda una copia interna.
 * - anadir: los calendarios de la copia se suman como calendarios nuevos; lo que hay no se toca.
 * - reemplazar: borra lo que hay y deja exactamente lo de la copia (incluidos los ajustes).
 * Devuelve el id del primer calendario restaurado.
 */
export async function restaurarCopia(c: ArchivoCopia, modo: ModoRestaurar): Promise<number> {
  await crearCopiaInterna(modo === 'reemplazar' ? 'Antes de restaurar una copia (reemplazando todo)' : 'Antes de restaurar una copia (añadiendo)')
  const aDb = (fotos: FotoCopia[]) => fotos.map((f) => ({ id: f.id, calendarioId: f.calendarioId, blob: base64ABlob(f.base64, f.tipo) }))
  let primero = 0
  await db.transaction('rw', [db.calendarios, db.turnos, db.dias, db.patrones, db.festivos, db.fotos], async () => {
    let datos: DatosCopia
    if (modo === 'reemplazar') {
      await Promise.all([db.calendarios.clear(), db.turnos.clear(), db.dias.clear(), db.patrones.clear(), db.festivos.clear(), db.fotos.clear()])
      datos = c
    } else {
      const [calendario, turno, patron, foto, festivo] = await Promise.all([
        siguienteId(db.calendarios as never), siguienteId(db.turnos as never), siguienteId(db.patrones as never),
        siguienteId(db.fotos as never), siguienteId(db.festivos as never),
      ])
      datos = prepararAnadido(c, { calendario, turno, patron, foto, festivo })
    }
    await db.calendarios.bulkAdd(datos.calendarios)
    await db.turnos.bulkAdd(datos.turnos)
    await db.dias.bulkPut(datos.dias)
    await db.patrones.bulkAdd(datos.patrones)
    await db.festivos.bulkAdd(datos.festivos)
    await db.fotos.bulkAdd(aDb(datos.fotos))
    primero = datos.calendarios[0]?.id ?? 0
  })
  if (modo === 'reemplazar' && c.ajustes) {
    try { localStorage.setItem(CLAVE_AJUSTES, JSON.stringify(c.ajustes)) } catch { /* sin almacenamiento */ }
  }
  return primero
}
