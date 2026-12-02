import { useRef } from 'react'
import type { TouchEvent } from 'react'

/**
 * Deslizar el dedo en horizontal: de derecha a izquierda = siguiente, de izquierda a derecha = anterior.
 * Solo cuenta si el gesto es claramente horizontal (para no molestar al desplazar hacia arriba o abajo).
 */
export function useDeslizar(onSiguiente: () => void, onAnterior: () => void) {
  const inicio = useRef<{ x: number; y: number } | null>(null)
  return {
    onTouchStart: (e: TouchEvent) => {
      const t = e.touches[0]
      inicio.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null
    },
    onTouchEnd: (e: TouchEvent) => {
      const i = inicio.current
      inicio.current = null
      if (!i) return
      const t = e.changedTouches[0]
      const dx = t.clientX - i.x
      const dy = t.clientY - i.y
      if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return
      if (dx < 0) onSiguiente(); else onAnterior()
    },
    onTouchCancel: () => { inicio.current = null },
  }
}
