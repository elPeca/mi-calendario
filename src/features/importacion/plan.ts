import type { Dia, Festivo, Patron, Turno } from '../../domain/types'
import type { DiaImportado, TurnoImportado, VistaPrevia } from '../../formats/shifter/convertir'

/**
 * Plan de importación: decide, sin tocar la base de datos, qué se crea, qué se actualiza
 * y qué se omite. Así se puede enseñar al usuario ANTES de confirmar y probar sin base de datos.
 */

export type ModoConflicto = 'omitir' | 'actualizar' | 'sustituir'

export interface Existentes {
  turnos: Turno[]
  dias: Map<string, Dia>
  festivos: Festivo[]
  patrones: Patron[]
}

export interface PlanDia {
  dia: DiaImportado
  accion: 'nuevo' | 'actualizar'
  /** Si ya existe ese día y es 'actualizar': no duplicar notas con el mismo texto */
  notaYaExiste: boolean
}

export interface Plan {
  modo: ModoConflicto
  /** Turnos que hay que crear (no existe ninguno igual) */
  turnosNuevos: TurnoImportado[]
  /** _id de Shifter → id del turno que ya existía y coincide */
  turnosCoincidentes: Map<number, number>
  dias: PlanDia[]
  /** Días existentes que se borrarán (solo en modo «sustituir») */
  diasABorrar: string[]
  festivosNuevos: Array<{ fecha: string; nombre: string; oculto: boolean }>
  festivosABorrar: number[]
  patronesNuevos: VistaPrevia['patrones']
  estadisticas: {
    diasNuevos: number
    diasActualizados: number
    diasOmitidos: number
    diasBorrados: number
    turnosNuevos: number
    turnosReutilizados: number
    notasDuplicadasOmitidas: number
    festivosNuevos: number
    patronesNuevos: number
  }
  /** ¿Va a modificar o borrar algo que ya existe? Entonces hace falta copia de seguridad y aviso */
  destructivo: boolean
}

/**
 * Construye el día final que se guardará. `fotoId` es la foto ya guardada en la base (si había).
 * - día nuevo: se crea tal cual viene de Shifter.
 * - día que ya existía («actualizar»): los turnos importados sustituyen a los actuales (si el archivo
 *   trae turnos), las notas actuales se conservan y se añade la importada si no es repetida.
 */
export function construirDia(
  calendarioId: number, pd: PlanDia, existente: Dia | undefined,
  mapaTurnos: Map<number, number>, fotoId: number | undefined, nuevoId: () => string,
): Dia {
  const importados = pd.dia.turnosShifter.map((t) => mapaTurnos.get(t)).filter((t): t is number => t !== undefined)
  const nota = pd.dia.nota && !pd.notaYaExiste
    ? [{ id: nuevoId(), texto: pd.dia.nota.texto, fotos: fotoId !== undefined ? [fotoId] : [] }]
    : []
  if (pd.accion === 'nuevo' || !existente) {
    return { calendarioId, fecha: pd.dia.fecha, turnos: importados, notas: nota, origen: { ...pd.dia.origen } }
  }
  return {
    ...existente,
    turnos: importados.length > 0 ? importados : existente.turnos,
    notas: [...existente.notas, ...nota],
    origen: { ...existente.origen, ...pd.dia.origen },
  }
}

const mismo = (a: string, b: string) => a.trim().toLocaleLowerCase('es') === b.trim().toLocaleLowerCase('es')

export function planificarImportacion(vista: VistaPrevia, existentes: Existentes, modo: ModoConflicto): Plan {
  // Turnos: reutilizar los que sean idénticos (nombre + abreviatura + color de fondo)
  const turnosNuevos: TurnoImportado[] = []
  const turnosCoincidentes = new Map<number, number>()
  for (const t of vista.turnos) {
    const igual = existentes.turnos.find((e) =>
      mismo(e.nombre, t.turno.nombre) && mismo(e.abreviatura, t.turno.abreviatura) && e.fondo.toUpperCase() === t.turno.fondo.toUpperCase())
    if (igual?.id !== undefined) turnosCoincidentes.set(t.idShifter, igual.id)
    else turnosNuevos.push(t)
  }

  // Días
  const diasABorrar = modo === 'sustituir'
    ? [...existentes.dias.keys()].filter((f) => f >= vista.desde && f <= vista.hasta)
    : []
  const aBorrar = new Set(diasABorrar)
  const dias: PlanDia[] = []
  let omitidos = 0, duplicadas = 0, nuevos = 0, actualizados = 0
  for (const d of vista.dias) {
    const actual = aBorrar.has(d.fecha) ? undefined : existentes.dias.get(d.fecha)
    if (!actual) { dias.push({ dia: d, accion: 'nuevo', notaYaExiste: false }); nuevos++; continue }
    if (modo === 'omitir') { omitidos++; continue }
    const notaYaExiste = !!d.nota && actual.notas.some((n) => mismo(n.texto, d.nota?.texto ?? ''))
    if (notaYaExiste) duplicadas++
    dias.push({ dia: d, accion: 'actualizar', notaYaExiste })
    actualizados++
  }

  // Festivos: no duplicar (misma fecha y nombre)
  const festivosABorrar = modo === 'sustituir'
    ? existentes.festivos.filter((f) => f.fecha >= vista.desde && f.fecha <= vista.hasta).map((f) => f.id as number)
    : []
  const borrados = new Set(festivosABorrar)
  const vigentes = existentes.festivos.filter((f) => !borrados.has(f.id as number))
  const festivosNuevos = vista.festivos.filter((f) => !vigentes.some((e) => e.fecha === f.fecha && mismo(e.nombre, f.nombre)))

  // Patrones: no duplicar por nombre
  const patronesNuevos = vista.patrones.filter((p) => !existentes.patrones.some((e) => mismo(e.nombre, p.nombre)))

  const destructivo = diasABorrar.length > 0 || festivosABorrar.length > 0 || actualizados > 0

  return {
    modo, turnosNuevos, turnosCoincidentes, dias, diasABorrar, festivosNuevos, festivosABorrar, patronesNuevos,
    estadisticas: {
      diasNuevos: nuevos, diasActualizados: actualizados, diasOmitidos: omitidos, diasBorrados: diasABorrar.length,
      turnosNuevos: turnosNuevos.length, turnosReutilizados: turnosCoincidentes.size,
      notasDuplicadasOmitidas: duplicadas, festivosNuevos: festivosNuevos.length, patronesNuevos: patronesNuevos.length,
    },
    destructivo,
  }
}
