/** Máximo de píxeles del lado más largo al guardar fotos (suficiente para verlas en el móvil). */
export const LADO_MAXIMO_FOTO = 1600

/**
 * Reduce una foto a como mucho 1600 px y la guarda como JPEG. Si no se puede reducir
 * (sin soporte del navegador, error, o ya es pequeña) devuelve la foto original sin tocarla.
 */
export async function reducirImagen(blob: Blob, lado = LADO_MAXIMO_FOTO): Promise<Blob> {
  try {
    if (typeof createImageBitmap === 'undefined' || typeof document === 'undefined') return blob
    const img = await createImageBitmap(blob, { imageOrientation: 'from-image' })
    const escala = Math.min(1, lado / Math.max(img.width, img.height))
    if (escala === 1 && blob.size < 500_000) { img.close(); return blob }
    const lienzo = document.createElement('canvas')
    lienzo.width = Math.round(img.width * escala)
    lienzo.height = Math.round(img.height * escala)
    lienzo.getContext('2d')!.drawImage(img, 0, 0, lienzo.width, lienzo.height)
    img.close()
    const reducida = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, 'image/jpeg', 0.85))
    return reducida && reducida.size < blob.size ? reducida : blob
  } catch {
    return blob
  }
}
