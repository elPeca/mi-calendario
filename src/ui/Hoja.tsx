import type { ReactNode } from 'react'

interface Props {
  titulo: string
  onCerrar: () => void
  children: ReactNode
  /** Botón de la izquierda de la cabecera (por ejemplo «Atrás») */
  atras?: { texto: string; onClick: () => void }
}

/** Hoja que sube desde abajo, como las de iOS. */
export function Hoja({ titulo, onCerrar, children, atras }: Props) {
  return (
    <div className="velo" onClick={onCerrar}>
      <div className="hoja" role="dialog" aria-label={titulo} onClick={(e) => e.stopPropagation()}>
        <div className="hoja-cabecera">
          {atras ? <button className="atras" onClick={atras.onClick}>‹ {atras.texto}</button> : <span />}
          <h2>{titulo}</h2>
          <button onClick={onCerrar} aria-label="Cerrar">✕</button>
        </div>
        <div className="hoja-cuerpo">{children}</div>
      </div>
    </div>
  )
}
