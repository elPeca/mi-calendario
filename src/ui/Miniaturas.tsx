import { useEffect, useState } from 'react'
import { obtenerFoto } from '../storage/repositorio'

/** Fotos de una nota en pequeño; al tocar una se ve en grande, con otro toque se cierra. */
export function Miniaturas({ ids }: { ids: number[] }) {
  const [urls, setUrls] = useState<Map<number, string>>(new Map())
  const [grande, setGrande] = useState<number | null>(null)
  const clave = ids.join(',')

  useEffect(() => {
    let vivo = true
    const creadas: string[] = []
    ;(async () => {
      const mapa = new Map<number, string>()
      for (const id of ids) {
        const blob = await obtenerFoto(id)
        if (blob) { const u = URL.createObjectURL(blob); creadas.push(u); mapa.set(id, u) }
      }
      if (vivo) setUrls(mapa)
    })()
    return () => { vivo = false; creadas.forEach((u) => URL.revokeObjectURL(u)) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave])

  if (ids.length === 0) return null
  return (
    <>
      <div className="miniaturas">
        {ids.map((id) => urls.get(id) && (
          <button key={id} className="miniatura" onClick={() => setGrande(id)} aria-label="Ver foto en grande">
            <img src={urls.get(id)} alt="Foto del día" />
          </button>
        ))}
      </div>
      {grande !== null && urls.get(grande) && (
        <div className="foto-grande" onClick={() => setGrande(null)} role="dialog" aria-label="Foto ampliada">
          <img src={urls.get(grande)} alt="Foto ampliada" />
        </div>
      )}
    </>
  )
}
