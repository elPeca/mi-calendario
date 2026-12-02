import { definirFormatos } from './formatos'

export type ModoOscuro = 'auto' | 'on' | 'off'
export type TemaOscuro = 'noche' | 'amoled'
export type Talla = 'XS' | 'S' | 'M' | 'L' | 'XL'
export type FormatoHora = 'auto' | '24h' | 'ampm'
export type FormatoFecha = 'auto' | 'dd/MM/aaaa' | 'MM/dd/aaaa' | 'aaaa/dd/MM' | 'aaaa/MM/dd'

export interface AjustesVisuales {
  // General
  /** 1 = lunes … 7 = domingo; 0 = automático (lunes) */
  primerDia: number
  formatoHora: FormatoHora
  formatoFecha: FormatoFecha
  numerosSemana: boolean
  /** Al pegar o repetir un patrón, sustituir los turnos que ya hay */
  sobrescribirTurnos: boolean
  // Visual
  modoOscuro: ModoOscuro
  temaOscuro: TemaOscuro
  acento: string
  tallaNumeros: Talla
  resaltarFinde: boolean
  iconoNotas: boolean
  ocultarOtrosMeses: boolean
  // Notas
  notasEnCeldas: boolean
  tallaNotas: Talla
  notasTransparencia: number
  notasColorFondo: string
  notasColorTexto: string
}

const CLAVE = 'mi-calendario:ajustes'
export const POR_DEFECTO: AjustesVisuales = {
  primerDia: 0, formatoHora: 'auto', formatoFecha: 'auto', numerosSemana: false, sobrescribirTurnos: true,
  modoOscuro: 'on', temaOscuro: 'noche', acento: '#4C8DFF', tallaNumeros: 'M', resaltarFinde: true, iconoNotas: true,
  ocultarOtrosMeses: false,
  notasEnCeldas: true, tallaNotas: 'M', notasTransparencia: 50, notasColorFondo: '#FFFFFF', notasColorTexto: '#000000',
}

export const ACENTOS = ['#4C8DFF', '#8B7CFF', '#E5484D', '#3ECF8E', '#F5A524', '#F76BA7']
const BARRA = { noche: '#0b1220', amoled: '#000000', claro: '#f4f6fb' }
const PX_NUM: Record<Talla, number> = { XS: 11, S: 13, M: 15, L: 18, XL: 21 }
const PX_NOTA: Record<Talla, number> = { XS: 7, S: 8, M: 9, L: 11, XL: 13 }
const TALLAS: Talla[] = ['XS', 'S', 'M', 'L', 'XL']
const HEX = /^#[0-9a-fA-F]{6}$/

export function leerAjustes(): AjustesVisuales {
  try {
    const bruto = localStorage.getItem(CLAVE)
    if (!bruto) return POR_DEFECTO
    const v = JSON.parse(bruto) as Record<string, unknown>
    const a: AjustesVisuales = { ...POR_DEFECTO }
    // Migración de la versión anterior (campo «tema»)
    if (v.tema === 'claro') a.modoOscuro = 'off'
    if (v.tema === 'amoled') a.temaOscuro = 'amoled'
    for (const k of Object.keys(POR_DEFECTO) as Array<keyof AjustesVisuales>) {
      if (typeof v[k] === typeof POR_DEFECTO[k]) (a as unknown as Record<string, unknown>)[k] = v[k]
    }
    for (const k of ['acento', 'notasColorFondo', 'notasColorTexto'] as const) if (!HEX.test(a[k])) a[k] = POR_DEFECTO[k]
    return a
  } catch {
    return POR_DEFECTO
  }
}

function hexARgba(hex: string, opacidad: number): string {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${opacidad})`
}

export function aplicarAjustes(a: AjustesVisuales) {
  const raiz = document.documentElement
  const oscuroSistema = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true
  const tema = a.modoOscuro === 'off' ? 'claro' : a.modoOscuro === 'on' || oscuroSistema ? a.temaOscuro : 'claro'
  raiz.dataset.tema = tema
  raiz.dataset.finde = a.resaltarFinde ? '1' : '0'
  const s = raiz.style
  s.setProperty('--acento', a.acento)
  s.setProperty('--num-size', `${PX_NUM[a.tallaNumeros]}px`)
  s.setProperty('--nota-size', `${PX_NOTA[a.tallaNotas]}px`)
  s.setProperty('--nota-fondo', hexARgba(a.notasColorFondo, 1 - a.notasTransparencia / 100))
  s.setProperty('--nota-texto', a.notasColorTexto)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BARRA[tema])
  definirFormatos(a.formatoHora, a.formatoFecha)
  try { localStorage.setItem(CLAVE, JSON.stringify(a)) } catch { /* sin almacenamiento: se ignora */ }
}

/* ---------- Piezas de la pantalla ---------- */

function Segmentado<T extends string | number>({ valor, opciones, onCambio, etiqueta, largo }: {
  valor: T; opciones: Array<{ v: T; t: string }>; onCambio: (v: T) => void; etiqueta: string; largo?: boolean
}) {
  return (
    <div className={'segmentado' + (largo ? ' largo' : '')} role="group" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button key={String(o.v)} className={valor === o.v ? 'marcada' : ''} aria-pressed={valor === o.v} onClick={() => onCambio(o.v)}>{o.t}</button>
      ))}
    </div>
  )
}

function Interruptor({ titulo, ayuda, valor, onCambio }: { titulo: string; ayuda?: string; valor: boolean; onCambio: (v: boolean) => void }) {
  return (
    <button className="fila-ajuste interruptor" role="switch" aria-checked={valor} onClick={() => onCambio(!valor)}>
      <span className="fila-texto"><span>{titulo}</span>{ayuda && <span className="suave">{ayuda}</span>}</span>
      <span className={'palanca' + (valor ? ' on' : '')}><span /></span>
    </button>
  )
}

function Bloque({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return <div className="bloque-ajuste"><p className="ajuste-titulo">{titulo}</p>{children}</div>
}

const TALLA_OP = TALLAS.map((t) => ({ v: t, t }))

interface Props {
  valor: AjustesVisuales
  onCambio: (a: AjustesVisuales) => void
  onCerrar: () => void
  onRestablecer: () => void
  /** Abre una de las pantallas que antes estaban en la barra principal */
  onAbrir: (hoja: 'patrones' | 'shifter' | 'copia' | 'exportar') => void
}

export function Ajustes({ valor: a, onCambio, onCerrar, onRestablecer, onAbrir }: Props) {
  const c = <K extends keyof AjustesVisuales>(k: K, v: AjustesVisuales[K]) => onCambio({ ...a, [k]: v })
  return (
    <div className="velo" onClick={onCerrar}>
      <div className="hoja" role="dialog" aria-label="Ajustes" onClick={(e) => e.stopPropagation()}>
        <div className="hoja-cabecera">
          <span />
          <h2>Ajustes</h2>
          <button onClick={onCerrar} aria-label="Cerrar">✕</button>
        </div>
        <div className="hoja-cuerpo">
          <h3>General</h3>
          <div className="atajos">
            <button className="fila" onClick={() => onAbrir('patrones')}><span className="fila-texto"><span>Patrones</span></span><span className="suave">›</span></button>
            <button className="fila" onClick={() => onAbrir('shifter')}><span className="fila-texto"><span>Shifter</span></span><span className="suave">›</span></button>
            <button className="fila" onClick={() => onAbrir('exportar')}><span className="fila-texto"><span>Exportar (PDF / CSV)</span></span><span className="suave">›</span></button>
            <button className="fila" onClick={() => onAbrir('copia')}><span className="fila-texto"><span>Copia de seguridad</span></span><span className="suave">›</span></button>
          </div>
          <Bloque titulo="Primer día de la semana">
            <Segmentado etiqueta="Primer día de la semana" valor={a.primerDia} onCambio={(v) => c('primerDia', v)} opciones={[
              { v: 0, t: 'Auto' }, { v: 7, t: 'DOM' }, { v: 1, t: 'LUN' }, { v: 2, t: 'MAR' }, { v: 3, t: 'MIÉ' }, { v: 4, t: 'JUE' }, { v: 5, t: 'VIE' }, { v: 6, t: 'SÁB' },
            ]} />
          </Bloque>
          <Bloque titulo="Formato horario">
            <Segmentado etiqueta="Formato horario" valor={a.formatoHora} onCambio={(v) => c('formatoHora', v)} opciones={[
              { v: 'auto', t: 'Auto' }, { v: '24h', t: '24h' }, { v: 'ampm', t: 'AM PM' },
            ]} />
          </Bloque>
          <Bloque titulo="Formato de fechas">
            <Segmentado largo etiqueta="Formato de fechas" valor={a.formatoFecha} onCambio={(v) => c('formatoFecha', v)} opciones={[
              { v: 'auto', t: 'Auto' }, { v: 'dd/MM/aaaa', t: 'dd/MM/aaaa' }, { v: 'MM/dd/aaaa', t: 'MM/dd/aaaa' }, { v: 'aaaa/dd/MM', t: 'aaaa/dd/MM' }, { v: 'aaaa/MM/dd', t: 'aaaa/MM/dd' },
            ]} />
          </Bloque>
          <Interruptor titulo="Números de semana" valor={a.numerosSemana} onCambio={(v) => c('numerosSemana', v)} />
          <Interruptor titulo="Sobreescribir turnos existentes al pegar o repetir un patrón" valor={a.sobrescribirTurnos} onCambio={(v) => c('sobrescribirTurnos', v)}
            ayuda={a.sobrescribirTurnos ? 'Activado: los días que ya tienen turno se sustituyen.' : 'Desactivado: los días que ya tienen turno se dejan como están.'} />

          <h3>Visual</h3>
          <Bloque titulo="Modo oscuro">
            <Segmentado etiqueta="Modo oscuro" valor={a.modoOscuro} onCambio={(v) => c('modoOscuro', v)} opciones={[
              { v: 'auto', t: 'Auto' }, { v: 'on', t: 'ON' }, { v: 'off', t: 'OFF' },
            ]} />
          </Bloque>
          {a.modoOscuro !== 'off' && (
            <Bloque titulo="Estilo oscuro">
              <Segmentado etiqueta="Estilo oscuro" valor={a.temaOscuro} onCambio={(v) => c('temaOscuro', v)} opciones={[
                { v: 'noche', t: 'Azul noche' }, { v: 'amoled', t: 'Negro AMOLED' },
              ]} />
            </Bloque>
          )}
          <Bloque titulo="Color de acento">
            <div className="acentos">
              {ACENTOS.map((col) => (
                <button key={col} className={'acento' + (a.acento === col ? ' marcada' : '')} style={{ background: col }}
                  onClick={() => c('acento', col)} aria-label={`Color ${col}`} aria-pressed={a.acento === col} />
              ))}
            </div>
          </Bloque>
          <Bloque titulo="Tamaño de los números del día del mes">
            <Segmentado etiqueta="Tamaño de los números" valor={a.tallaNumeros} onCambio={(v) => c('tallaNumeros', v)} opciones={TALLA_OP} />
          </Bloque>
          <Interruptor titulo="Resaltar fines de semana" valor={a.resaltarFinde} onCambio={(v) => c('resaltarFinde', v)} />
          <Interruptor titulo="Icono de notas" ayuda="Muestra un icono en los días con notas cuando las notas no se ven dentro de la celda" valor={a.iconoNotas} onCambio={(v) => c('iconoNotas', v)} />
          <Interruptor titulo="Ocultar días del mes anterior y siguiente" valor={a.ocultarOtrosMeses} onCambio={(v) => c('ocultarOtrosMeses', v)} />

          <h3>Notas</h3>
          <Interruptor titulo="Mostrar notas en celdas de vista mensual" valor={a.notasEnCeldas} onCambio={(v) => c('notasEnCeldas', v)} />
          <Bloque titulo="Tamaño de texto de las notas">
            <Segmentado etiqueta="Tamaño de texto de las notas" valor={a.tallaNotas} onCambio={(v) => c('tallaNotas', v)} opciones={TALLA_OP} />
          </Bloque>
          <Bloque titulo="Transparencia del fondo">
            <Segmentado etiqueta="Transparencia del fondo de las notas" valor={a.notasTransparencia} onCambio={(v) => c('notasTransparencia', v)} opciones={[
              { v: 0, t: '0%' }, { v: 25, t: '25%' }, { v: 50, t: '50%' }, { v: 75, t: '75%' }, { v: 90, t: '90%' }, { v: 100, t: '100%' },
            ]} />
          </Bloque>
          <Bloque titulo="Color de las notas">
            <div className="dos-colores">
              <label>Fondo <input type="color" className="selector-color" value={a.notasColorFondo} onChange={(e) => c('notasColorFondo', e.target.value.toUpperCase())} /></label>
              <label>Texto <input type="color" className="selector-color" value={a.notasColorTexto} onChange={(e) => c('notasColorTexto', e.target.value.toUpperCase())} /></label>
            </div>
          </Bloque>

          <p className="nota-ajustes">Los colores de tus turnos no cambian con el tema. Estos ajustes se guardan solo en este dispositivo.</p>
          <button className="boton chico" onClick={onRestablecer}>Restablecer ajustes</button>
        </div>
      </div>
    </div>
  )
}
