import type { Calendario, Dia, Festivo, Patron, Turno } from '../domain/types'
import type { CambiosDias } from '../features/dias/operaciones'
import { db } from './db'

/** Turnos de ejemplo para la primera vez que se abre la aplicación. */
const TURNOS_INICIALES: Array<Omit<Turno, 'calendarioId' | 'id'>> = [
  { nombre: 'Trabajo', abreviatura: 'Trab', fondo: '#E5484D', texto: '#FFFFFF' },
  { nombre: 'Libre', abreviatura: 'Libre', fondo: '#3ECF8E', texto: '#06281A' },
  { nombre: 'Vacaciones', abreviatura: 'Vac', fondo: '#F5A524', texto: '#2B1A00' },
]

let inicio: Promise<number> | null = null

/** Crea el primer calendario si no existe ninguno. Si se llama varias veces a la vez, solo se crea uno. */
export function iniciarDatos(): Promise<number> {
  inicio ??= db.transaction('rw', db.calendarios, db.turnos, async () => {
    const existente = await db.calendarios.toCollection().first()
    if (existente?.id !== undefined) return existente.id
    const id = (await db.calendarios.add({ nombre: 'Mi calendario' })) as number
    await db.turnos.bulkAdd(TURNOS_INICIALES.map((t) => ({ ...t, calendarioId: id })))
    return id
  })
  return inicio
}

export interface DatosCalendario {
  turnos: Turno[]
  dias: Map<string, Dia>
  patrones: Patron[]
  festivos: Festivo[]
}

export async function cargarCalendario(id: number): Promise<DatosCalendario> {
  const [turnos, dias, patrones, festivos] = await Promise.all([
    db.turnos.where('calendarioId').equals(id).toArray(),
    db.dias.where('calendarioId').equals(id).toArray(),
    db.patrones.where('calendarioId').equals(id).toArray(),
    db.festivos.where('calendarioId').equals(id).toArray(),
  ])
  return { turnos, dias: new Map(dias.map((d) => [d.fecha, d])), patrones, festivos }
}

// ---------- Festivos ----------

export async function añadirFestivo(calendarioId: number, fecha: string, nombre: string): Promise<void> {
  await db.festivos.add({ calendarioId, fecha, nombre })
}
export async function borrarFestivo(id: number): Promise<void> { await db.festivos.delete(id) }

export const listarCalendarios = () => db.calendarios.toArray()

/** Escribe un conjunto de cambios de días (null = borrar el día). */
export async function guardarCambios(calendarioId: number, cambios: CambiosDias): Promise<void> {
  const aBorrar: Array<[number, string]> = []
  const aGuardar: Dia[] = []
  for (const [fecha, dia] of cambios) {
    if (dia === null) aBorrar.push([calendarioId, fecha])
    else aGuardar.push(dia)
  }
  await db.transaction('rw', db.dias, async () => {
    if (aBorrar.length) await db.dias.bulkDelete(aBorrar)
    if (aGuardar.length) await db.dias.bulkPut(aGuardar)
  })
}

/** Copia interna automática, antes de borrar cosas. Se guardan solo las 5 últimas. */
export async function crearCopiaInterna(motivo: string): Promise<void> {
  const [calendarios, turnos, dias, patrones, fotos, festivos] = await Promise.all([
    db.calendarios.toArray(), db.turnos.toArray(), db.dias.toArray(), db.patrones.toArray(), db.fotos.toArray(), db.festivos.toArray(),
  ])
  await db.copias.add({ creada: new Date().toISOString(), motivo, datos: { calendarios, turnos, dias, patrones, fotos, festivos } })
  const todas = await db.copias.orderBy('id').primaryKeys()
  if (todas.length > 5) await db.copias.bulkDelete(todas.slice(0, todas.length - 5))
}

// ---------- Turnos ----------

export async function guardarTurno(turno: Turno): Promise<number> {
  return (await db.turnos.put(turno)) as number
}

export async function duplicarTurno(turno: Turno): Promise<number> {
  const { id: _id, ...resto } = turno
  return (await db.turnos.add({ ...resto, nombre: `${turno.nombre} (copia)` })) as number
}

/** Cuántos días usan un turno (para avisar antes de borrarlo). */
export async function diasConTurno(calendarioId: number, turnoId: number): Promise<number> {
  return db.dias.where('calendarioId').equals(calendarioId).filter((d) => d.turnos.includes(turnoId)).count()
}

/** Borra un turno y lo quita de los días y patrones que lo usaban. Hace antes una copia interna. */
export async function borrarTurno(calendarioId: number, turnoId: number): Promise<void> {
  await crearCopiaInterna('Antes de borrar un turno')
  await db.transaction('rw', db.turnos, db.dias, db.patrones, async () => {
    await db.dias.where('calendarioId').equals(calendarioId).modify((d) => {
      d.turnos = d.turnos.filter((t) => t !== turnoId)
    })
    const vacios = await db.dias.where('calendarioId').equals(calendarioId)
      .filter((d) => d.turnos.length === 0 && d.notas.length === 0).primaryKeys()
    if (vacios.length) await db.dias.bulkDelete(vacios)
    await db.patrones.where('calendarioId').equals(calendarioId).modify((p) => {
      p.pasos = p.pasos.map((paso) => paso.filter((t) => t !== turnoId))
    })
    await db.turnos.delete(turnoId)
  })
}

// ---------- Patrones ----------

export async function guardarPatron(p: Patron): Promise<void> { await db.patrones.put(p) }
export async function borrarPatron(id: number): Promise<void> { await db.patrones.delete(id) }

// ---------- Calendarios ----------

export async function crearCalendario(nombre: string, conTurnosDeEjemplo = true): Promise<number> {
  const id = (await db.calendarios.add({ nombre })) as number
  if (conTurnosDeEjemplo) await db.turnos.bulkAdd(TURNOS_INICIALES.map((t) => ({ ...t, calendarioId: id })))
  return id
}

export async function renombrarCalendario(id: number, nombre: string): Promise<void> {
  await db.calendarios.update(id, { nombre })
}

/** Duplica un calendario completo: turnos, días, patrones y fotos (con identificadores nuevos). */
export async function duplicarCalendario(origenId: number, nombre: string): Promise<number> {
  const datos = await cargarCalendario(origenId)
  return db.transaction('rw', [db.calendarios, db.turnos, db.dias, db.patrones, db.fotos, db.festivos], async () => {
    const nuevoId = (await db.calendarios.add({ nombre })) as number
    await db.festivos.bulkAdd(datos.festivos.map(({ id: _id, ...f }) => ({ ...f, calendarioId: nuevoId })))
    const mapaTurnos = new Map<number, number>()
    for (const t of datos.turnos) {
      const { id, ...resto } = t
      mapaTurnos.set(id as number, (await db.turnos.add({ ...resto, calendarioId: nuevoId })) as number)
    }
    const mapaFotos = new Map<number, number>()
    for (const d of datos.dias.values()) {
      for (const n of d.notas) for (const f of n.fotos) {
        if (mapaFotos.has(f)) continue
        const foto = await db.fotos.get(f)
        if (foto) mapaFotos.set(f, (await db.fotos.add({ calendarioId: nuevoId, blob: foto.blob })) as number)
      }
    }
    const remap = (ids: number[]) => ids.map((i) => mapaTurnos.get(i)).filter((i): i is number => i !== undefined)
    await db.dias.bulkAdd([...datos.dias.values()].map((d) => ({
      ...d, calendarioId: nuevoId, turnos: remap(d.turnos),
      notas: d.notas.map((n) => ({ ...n, fotos: n.fotos.map((f) => mapaFotos.get(f)).filter((f): f is number => f !== undefined) })),
    })))
    await db.patrones.bulkAdd(datos.patrones.map(({ id: _id, ...p }) => ({
      ...p, calendarioId: nuevoId, pasos: p.pasos.map(remap),
    })))
    return nuevoId
  })
}

/** Borra un calendario entero. Hace antes una copia interna. */
export async function borrarCalendario(id: number): Promise<void> {
  await crearCopiaInterna('Antes de borrar un calendario')
  await db.transaction('rw', [db.calendarios, db.turnos, db.dias, db.patrones, db.fotos, db.festivos], async () => {
    await db.festivos.where('calendarioId').equals(id).delete()
    await db.dias.where('calendarioId').equals(id).delete()
    await db.turnos.where('calendarioId').equals(id).delete()
    await db.patrones.where('calendarioId').equals(id).delete()
    await db.fotos.where('calendarioId').equals(id).delete()
    await db.calendarios.delete(id)
  })
}

// ---------- Fotos ----------

export async function añadirFoto(calendarioId: number, blob: Blob): Promise<number> {
  return (await db.fotos.add({ calendarioId, blob })) as number
}
export async function obtenerFoto(id: number): Promise<Blob | undefined> {
  return (await db.fotos.get(id))?.blob
}
export async function borrarFotos(ids: number[]): Promise<void> {
  if (ids.length) await db.fotos.bulkDelete(ids)
}

export type { Calendario }
