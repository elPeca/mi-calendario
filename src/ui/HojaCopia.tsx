import { useState } from 'react'
import { CopiaNoValida, desempaquetarCopia, empaquetarCopia, leerArchivoCopia, nombreArchivoCopia, resumirCopia, type ArchivoCopia } from '../formats/backup/copia'
import { crearCopiaCompleta, restaurarCopia, type ModoRestaurar } from '../storage/copiaSeguridad'
import { Hoja } from './Hoja'

interface Props {
  /** Se llama al terminar de restaurar; recibe el id del primer calendario restaurado. */
  onRestaurado: (calendarioId: number, reemplazado: boolean) => Promise<void>
  onCerrar: () => void
}

function descargar(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = nombre
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export function HojaCopia({ onRestaurado, onCerrar }: Props) {
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [copia, setCopia] = useState<{ nombre: string; datos: ArchivoCopia } | null>(null)
  const [modo, setModo] = useState<ModoRestaurar>('anadir')

  const guardar = async () => {
    setError(''); setMensaje(''); setOcupado(true)
    try {
      const datos = await crearCopiaCompleta()
      const nombre = nombreArchivoCopia()
      // Tipo genérico: así el móvil lo trata como un archivo cualquiera y deja guardarlo en Drive, OneDrive, Archivos…
      const archivo = new File([await empaquetarCopia(datos) as BlobPart], nombre, { type: 'application/octet-stream' })
      if (navigator.canShare?.({ files: [archivo] })) {
        try {
          await navigator.share({ files: [archivo], title: 'Copia de Mi Calendario' })
          setMensaje('Listo. Si elegiste Drive, OneDrive o Archivos, la copia ya está guardada allí.')
        } catch (e) {
          if (!(e instanceof DOMException && e.name === 'AbortError')) throw e // cancelar no es un error
        }
      } else {
        descargar(archivo, nombre)
        setMensaje('Copia descargada. Súbela después a Drive, OneDrive o donde quieras.')
      }
    } catch (e) {
      setError(`No se pudo crear la copia: ${e instanceof Error ? e.message : 'error desconocido'}.`)
    } finally {
      setOcupado(false)
    }
  }

  const elegir = async (lista: FileList | null) => {
    const f = lista?.[0]
    if (!f) return
    setError(''); setMensaje('')
    try {
      setCopia({ nombre: f.name, datos: leerArchivoCopia(await desempaquetarCopia(new Uint8Array(await f.arrayBuffer()))) })
    } catch (e) {
      setCopia(null)
      setError(e instanceof CopiaNoValida ? e.message : 'No se pudo leer el archivo.')
    }
  }

  const restaurar = async () => {
    if (!copia) return
    const aviso = modo === 'reemplazar'
      ? 'Se borrará TODO lo que hay ahora en la app y se dejará solo lo de la copia. Antes se guarda una copia interna de seguridad. ¿Continuar?'
      : 'Los calendarios de la copia se añadirán como calendarios nuevos. Lo que ya tienes no se toca. ¿Continuar?'
    if (!confirm(aviso)) return
    setOcupado(true); setError('')
    try {
      const id = await restaurarCopia(copia.datos, modo)
      await onRestaurado(id, modo === 'reemplazar')
      setCopia(null)
      setMensaje('Copia restaurada.')
    } catch (e) {
      setError(`No se pudo restaurar: ${e instanceof Error ? e.message : 'error desconocido'}. No se ha cambiado nada.`)
    } finally {
      setOcupado(false)
    }
  }

  const r = copia ? resumirCopia(copia.datos) : null

  return (
    <Hoja titulo="Copia de seguridad" onCerrar={onCerrar}>
      <p className="ayuda">Guarda todos tus calendarios, turnos, notas y fotos en un solo archivo. Tus datos no salen del móvil a ningún sitio salvo que tú elijas dónde guardarlo.</p>

      <button className="boton principal" disabled={ocupado} onClick={() => void guardar()}>Guardar copia…</button>
      <p className="ayuda">Se abre el menú de compartir del móvil: elige <b>Guardar en Archivos</b>, <b>Drive</b>, <b>OneDrive</b>… Así podrás recuperarla desde otro móvil, también Android.</p>

      <h3 style={{ marginTop: 20 }}>Restaurar</h3>
      <label className="boton" style={{ display: 'block', textAlign: 'center' }}>
        Elegir archivo de copia…
        <input type="file" hidden onChange={(e) => { void elegir(e.target.files); e.target.value = '' }} />
      </label>
      <p className="ayuda">En «Elegir archivo» puedes buscar en Drive u OneDrive (se mostrarán si tienes su app instalada).</p>

      {copia && r && (
        <div className="tarjeta" style={{ marginTop: 12 }}>
          <p><b>{copia.nombre}</b></p>
          <p className="suave">Creada el {new Date(copia.datos.creada).toLocaleString('es-ES')}</p>
          <ul className="resumen">
            <li><b>{r.calendarios}</b> calendarios</li>
            <li><b>{r.turnos}</b> turnos · <b>{r.dias}</b> días con datos</li>
            <li><b>{r.notas}</b> notas · <b>{r.fotos}</b> fotos</li>
          </ul>
          <label className="fila"><input type="radio" checked={modo === 'anadir'} onChange={() => setModo('anadir')} />
            <span className="fila-texto"><span>Añadir como calendarios nuevos</span><span className="suave">No toca lo que ya tienes (recomendado)</span></span></label>
          <label className="fila"><input type="radio" checked={modo === 'reemplazar'} onChange={() => setModo('reemplazar')} />
            <span className="fila-texto"><span>Reemplazar todo</span><span className="suave">Para un móvil nuevo: deja la app igual que la copia</span></span></label>
          <button className="boton principal" disabled={ocupado} onClick={() => void restaurar()} style={{ marginTop: 8 }}>Restaurar</button>
        </div>
      )}

      {mensaje && <p className="ayuda" role="status">{mensaje}</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </Hoja>
  )
}
