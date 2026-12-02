import { useEffect, useRef, useState } from 'react'
import type { Nota } from '../domain/types'
import { nuevoId } from '../features/dias/operaciones'
import { añadirFoto, borrarFotos, obtenerFoto } from '../storage/repositorio'
import { Hoja } from './Hoja'

export const ICONOS = ['🐾', '🎂', '✈️', '🏥', '💊', '✂️', '🛒', '💼', '📞', '🎉', '⭐', '📌']

interface Props {
  calendarioId: number
  titulo: string
  nota: Nota | null
  onGuardar: (n: Nota) => Promise<void>
  onBorrar: (n: Nota) => Promise<void>
  onCerrar: () => void
}

/** Reduce la foto a un máximo de 1600 px y la guarda como JPEG para ocupar poco espacio. */
async function reducirFoto(archivo: File): Promise<Blob> {
  const bmp = await createImageBitmap(archivo)
  const escala = Math.min(1, 1600 / Math.max(bmp.width, bmp.height))
  const lienzo = document.createElement('canvas')
  lienzo.width = Math.round(bmp.width * escala)
  lienzo.height = Math.round(bmp.height * escala)
  lienzo.getContext('2d')?.drawImage(bmp, 0, 0, lienzo.width, lienzo.height)
  bmp.close()
  return new Promise((ok, fallo) => lienzo.toBlob((b) => (b ? ok(b) : fallo(new Error('No se pudo reducir la foto'))), 'image/jpeg', 0.85))
}

export function HojaNota({ calendarioId, titulo, nota, onGuardar, onBorrar, onCerrar }: Props) {
  const [texto, setTexto] = useState(nota?.texto ?? '')
  const [icono, setIcono] = useState<string | undefined>(nota?.icono)
  const [fotos, setFotos] = useState<number[]>(nota?.fotos ?? [])
  const nuevasFotos = useRef<number[]>([])
  const [urls, setUrls] = useState<Map<number, string>>(new Map())
  const [grande, setGrande] = useState<number | null>(null)
  const [error, setError] = useState('')
  const entrada = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let vivo = true
    const creadas: string[] = []
    ;(async () => {
      const mapa = new Map<number, string>()
      for (const id of fotos) {
        const blob = await obtenerFoto(id)
        if (blob) { const u = URL.createObjectURL(blob); creadas.push(u); mapa.set(id, u) }
      }
      if (vivo) setUrls(mapa)
    })()
    return () => { vivo = false; creadas.forEach((u) => URL.revokeObjectURL(u)) }
  }, [fotos])

  const elegirFoto = async (lista: FileList | null) => {
    if (!lista?.length) return
    try {
      const ids: number[] = []
      for (const f of Array.from(lista)) ids.push(await añadirFoto(calendarioId, await reducirFoto(f)))
      nuevasFotos.current.push(...ids)
      setFotos((a) => [...a, ...ids])
    } catch {
      setError('No se pudo añadir la foto. Prueba con otra imagen.')
    }
    if (entrada.current) entrada.current.value = ''
  }

  const quitarFoto = (id: number) => setFotos((a) => a.filter((x) => x !== id))

  const cancelar = async () => {
    await borrarFotos(nuevasFotos.current) // fotos añadidas en esta hoja que no se guardaron
    onCerrar()
  }

  const guardar = async () => {
    if (!texto.trim() && fotos.length === 0) { setError('Escribe algo o añade una foto.'); return }
    const quitadas = (nota?.fotos ?? []).filter((id) => !fotos.includes(id))
    await borrarFotos(quitadas)
    await onGuardar({ id: nota?.id ?? nuevoId(), texto: texto.trim(), icono, fotos })
  }

  return (
    <Hoja titulo={nota ? 'Editar nota' : 'Nueva nota'} onCerrar={cancelar}>
      <p className="ayuda">{titulo}</p>
      <textarea className="nota-texto" rows={4} value={texto} maxLength={2000} placeholder="Por ejemplo: Veterinario"
        onChange={(e) => { setTexto(e.target.value); setError('') }} />

      <div className="campo">Icono (opcional)
        <div className="iconos">
          <button className={'icono-opcion' + (icono === undefined ? ' marcada' : '')} onClick={() => setIcono(undefined)} aria-label="Sin icono">∅</button>
          {ICONOS.map((i) => (
            <button key={i} className={'icono-opcion' + (icono === i ? ' marcada' : '')} onClick={() => setIcono(i)} aria-label={`Icono ${i}`}>{i}</button>
          ))}
        </div>
      </div>

      <div className="campo">Fotos
        <div className="fotos">
          {fotos.map((id) => (
            <div key={id} className="foto">
              {urls.get(id) && <img src={urls.get(id)} alt="Foto de la nota" onClick={() => setGrande(id)} />}
              <button className="quitar" onClick={() => quitarFoto(id)} aria-label="Quitar foto">✕</button>
            </div>
          ))}
          <button className="foto añadir" onClick={() => entrada.current?.click()} aria-label="Añadir foto">+ Foto</button>
        </div>
        <input ref={entrada} type="file" accept="image/*" multiple hidden onChange={(e) => void elegirFoto(e.target.files)} />
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      <button className="boton principal" onClick={guardar}>Guardar nota</button>
      {nota && <button className="boton peligro" onClick={async () => { if (confirm('¿Borrar esta nota y sus fotos?')) await onBorrar(nota) }}>Borrar nota</button>}

      {grande !== null && urls.get(grande) && (
        <div className="foto-grande" onClick={() => setGrande(null)}>
          <img src={urls.get(grande)} alt="Foto ampliada" />
        </div>
      )}
    </Hoja>
  )
}
