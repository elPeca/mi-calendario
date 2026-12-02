import type { Dia, Patron, Turno } from '../domain/types'
import type { VistaPrevia } from '../formats/shifter/convertir'
import { nuevoId } from '../features/dias/operaciones'
import { construirDia, planificarImportacion, type ModoConflicto, type Plan } from '../features/importacion/plan'
import { db } from './db'
import { reducirImagen } from './imagenes'
import { cargarCalendario, crearCalendario, crearCopiaInterna } from './repositorio'

export interface Destino {
  /** Calendario existente donde importar, o `null` para crear uno nuevo con ese nombre */
  calendarioId: number | null
  nombreNuevo: string
}

export interface ResultadoImportacion {
  calendarioId: number
  estadisticas: Plan['estadisticas']
}

/** Calcula el plan sin escribir nada (para la vista previa). */
export async function calcularPlan(vista: VistaPrevia, calendarioId: number | null, modo: ModoConflicto): Promise<Plan> {
  const datos = calendarioId === null
    ? { turnos: [], dias: new Map<string, Dia>(), patrones: [], festivos: [] }
    : await cargarCalendario(calendarioId)
  return planificarImportacion(vista, datos, modo)
}

/**
 * Importa de verdad. Si el plan modifica o borra algo que ya existía, antes se guarda
 * una copia interna de seguridad. Todo se escribe en una sola transacción: o entra todo o nada.
 */
export async function importarShifter(vista: VistaPrevia, destino: Destino, modo: ModoConflicto): Promise<ResultadoImportacion> {
  const calendarioId = destino.calendarioId ?? await crearCalendario(destino.nombreNuevo, false)
  const datos = await cargarCalendario(calendarioId)
  const plan = planificarImportacion(vista, datos, modo)
  if (plan.destructivo) await crearCopiaInterna('Antes de importar desde Shifter')
  // Las fotos de Shifter pesan 1-2 MB: se reducen ANTES de abrir la transacción (no se puede esperar a nada ajeno a la base de datos dentro de ella)
  for (const pd of plan.dias) if (pd.dia.nota?.foto && !pd.notaYaExiste) pd.dia.nota = { ...pd.dia.nota, foto: await reducirImagen(pd.dia.nota.foto) }

  await db.transaction('rw', [db.turnos, db.dias, db.patrones, db.fotos, db.festivos], async () => {
    // Turnos nuevos → ids reales
    const mapa = new Map<number, number>(plan.turnosCoincidentes)
    for (const t of plan.turnosNuevos) {
      const turno: Turno = { ...t.turno, calendarioId }
      mapa.set(t.idShifter, (await db.turnos.add(turno)) as number)
    }

    // Días
    if (plan.diasABorrar.length) await db.dias.bulkDelete(plan.diasABorrar.map((f): [number, string] => [calendarioId, f]))
    const aGuardar: Dia[] = []
    for (const pd of plan.dias) {
      let fotoId: number | undefined
      if (pd.dia.nota?.foto && !pd.notaYaExiste) fotoId = (await db.fotos.add({ calendarioId, blob: pd.dia.nota.foto })) as number
      const existente = plan.diasABorrar.includes(pd.dia.fecha) ? undefined : datos.dias.get(pd.dia.fecha)
      aGuardar.push(construirDia(calendarioId, pd, existente, mapa, fotoId, nuevoId))
    }
    if (aGuardar.length) await db.dias.bulkPut(aGuardar)

    // Festivos
    if (plan.festivosABorrar.length) await db.festivos.bulkDelete(plan.festivosABorrar)
    if (plan.festivosNuevos.length) {
      await db.festivos.bulkAdd(plan.festivosNuevos.map((f) => ({ calendarioId, fecha: f.fecha, nombre: f.nombre, oculto: f.oculto })))
    }

    // Patrones
    const patrones: Patron[] = plan.patronesNuevos.map((p) => ({
      calendarioId, nombre: p.nombre,
      pasos: p.pasosShifter.map((paso) => paso.map((t) => mapa.get(t)).filter((t): t is number => t !== undefined)),
    }))
    if (patrones.length) await db.patrones.bulkAdd(patrones)
  })

  return { calendarioId, estadisticas: plan.estadisticas }
}
