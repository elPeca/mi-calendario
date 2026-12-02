import { useState } from 'react'
import type { Turno } from '../domain/types'
import { borrarTurno, diasConTurno, duplicarTurno, guardarTurno } from '../storage/repositorio'
import { Hoja } from './Hoja'

interface Props {
  calendarioId: number
  turnos: Turno[]
  onCambio: () => Promise<void>
  onCerrar: () => void
}

const PALETA = ['#E5484D', '#F5A524', '#FFF699', '#3ECF8E', '#7ACDC8', '#4C8DFF', '#8B7CFF', '#E1BAEC', '#F49AC2', '#C7E9CE', '#9BDCF8', '#9AA6BD']

function textoLegible(fondo: string): string {
  const n = parseInt(fondo.slice(1), 16)
  const luz = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)
  return luz > 150 ? '#1A1A1A' : '#FFFFFF'
}

function turnoNuevo(calendarioId: number): Turno {
  return { calendarioId, nombre: '', abreviatura: '', fondo: '#4C8DFF', texto: '#FFFFFF' }
}

export function HojaTurnos({ calendarioId, turnos, onCambio, onCerrar }: Props) {
  const [editando, setEditando] = useState<Turno | null>(null)

  if (editando) {
    return (
      <EditorTurno
        turno={editando}
        onCancelar={() => setEditando(null)}
        onGuardar={async (t) => { await guardarTurno(t); await onCambio(); setEditando(null) }}
        onDuplicar={async () => { if (editando.id !== undefined) { await duplicarTurno(editando); await onCambio(); setEditando(null) } }}
        onBorrar={async () => {
          if (editando.id === undefined) return
          const usos = await diasConTurno(calendarioId, editando.id)
          const aviso = usos > 0
            ? `«${editando.nombre}» está en ${usos} ${usos === 1 ? 'día' : 'días'}. Si lo borras, desaparece de todos ellos. Antes se hace una copia de seguridad interna. ¿Borrar el turno?`
            : `¿Borrar el turno «${editando.nombre}»?`
          if (!confirm(aviso)) return
          await borrarTurno(calendarioId, editando.id)
          await onCambio()
          setEditando(null)
        }}
      />
    )
  }

  return (
    <Hoja titulo="Mis turnos" onCerrar={onCerrar}>
      <p className="ayuda">Crea todos los turnos que quieras. El horario es opcional: sin horario, el día se pinta igual.</p>
      <div className="lista">
        {turnos.map((t) => (
          <button key={t.id} className="fila" onClick={() => setEditando(t)}>
            <span className="insignia" style={{ background: t.fondo, color: t.texto }}>{t.abreviatura}</span>
            <span className="fila-texto">
              <span>{t.nombre}</span>
              <span className="suave">{resumenHorario(t)}</span>
            </span>
            <span className="suave">›</span>
          </button>
        ))}
      </div>
      <button className="boton principal" onClick={() => setEditando(turnoNuevo(calendarioId))}>+ Nuevo turno</button>
    </Hoja>
  )
}

import { formatoHora } from './formatos'

function resumenHorario(t: Turno): string {
  if (!t.inicio || !t.fin) return 'Sin horario'
  const base = `${formatoHora(t.inicio)}–${formatoHora(t.fin)}`
  return t.inicio2 && t.fin2 ? `${base} y ${formatoHora(t.inicio2)}–${formatoHora(t.fin2)}` : base
}

interface EditorProps {
  turno: Turno
  onCancelar: () => void
  onGuardar: (t: Turno) => Promise<void>
  onDuplicar: () => Promise<void>
  onBorrar: () => Promise<void>
}

function EditorTurno({ turno, onCancelar, onGuardar, onDuplicar, onBorrar }: EditorProps) {
  const [t, setT] = useState<Turno>(turno)
  const [error, setError] = useState('')
  const conHorario = t.inicio !== undefined && t.fin !== undefined
  const partido = t.inicio2 !== undefined && t.fin2 !== undefined
  const nuevo = turno.id === undefined
  const cambiar = (c: Partial<Turno>) => setT((a) => ({ ...a, ...c }))
  const numero = (v: string): number | undefined => (v.trim() === '' || Number.isNaN(Number(v)) ? undefined : Number(v))

  const guardar = async () => {
    const nombre = t.nombre.trim()
    if (!nombre) { setError('Escribe un nombre para el turno.'); return }
    const abreviatura = t.abreviatura.trim().slice(0, 6) // vacía = la celda solo lleva el color
    await onGuardar({ ...t, nombre, abreviatura })
  }

  return (
    <Hoja titulo={nuevo ? 'Nuevo turno' : 'Editar turno'} onCerrar={onCancelar} atras={{ texto: 'Turnos', onClick: onCancelar }}>
      <div className="vista-previa" style={{ background: t.fondo, color: t.texto }}>
        <strong>{t.abreviatura || '(solo color)'}</strong>
        <span>{t.nombre || 'Nombre del turno'}</span>
      </div>

      <label className="campo">Nombre
        <input value={t.nombre} maxLength={40} onChange={(e) => { cambiar({ nombre: e.target.value }); setError('') }} placeholder="Por ejemplo: Guardia" />
      </label>
      <label className="campo">Abreviatura (máximo 6 letras)
        <input value={t.abreviatura} maxLength={6} onChange={(e) => cambiar({ abreviatura: e.target.value })} placeholder="Vacío = solo el color" />
      </label>

      <div className="campo">Color de fondo
        <div className="paleta">
          {PALETA.map((c) => (
            <button key={c} className={'color' + (t.fondo.toUpperCase() === c ? ' marcada' : '')} style={{ background: c }}
              aria-label={`Fondo ${c}`} onClick={() => cambiar({ fondo: c, texto: textoLegible(c) })} />
          ))}
          <input type="color" value={t.fondo} aria-label="Elegir otro color de fondo"
            onChange={(e) => cambiar({ fondo: e.target.value.toUpperCase(), texto: textoLegible(e.target.value) })} />
        </div>
      </div>
      <div className="campo">Color del texto
        <div className="paleta">
          <button className={'color' + (t.texto.toUpperCase() === '#FFFFFF' ? ' marcada' : '')} style={{ background: '#FFFFFF' }} aria-label="Texto blanco" onClick={() => cambiar({ texto: '#FFFFFF' })} />
          <button className={'color' + (t.texto.toUpperCase() === '#1A1A1A' ? ' marcada' : '')} style={{ background: '#1A1A1A' }} aria-label="Texto negro" onClick={() => cambiar({ texto: '#1A1A1A' })} />
          <input type="color" value={t.texto} aria-label="Elegir otro color de texto" onChange={(e) => cambiar({ texto: e.target.value.toUpperCase() })} />
        </div>
      </div>

      <label className="interruptor">
        <input type="checkbox" checked={conHorario}
          onChange={(e) => e.target.checked
            ? cambiar({ inicio: '08:00', fin: '15:00' })
            : cambiar({ inicio: undefined, fin: undefined, inicio2: undefined, fin2: undefined })} />
        Añadir horario (opcional)
      </label>
      {conHorario && (
        <div className="horas">
          <label>Entrada <input type="time" value={t.inicio} onChange={(e) => cambiar({ inicio: e.target.value })} /></label>
          <label>Salida <input type="time" value={t.fin} onChange={(e) => cambiar({ fin: e.target.value })} /></label>
        </div>
      )}
      {conHorario && (
        <label className="interruptor">
          <input type="checkbox" checked={partido}
            onChange={(e) => e.target.checked ? cambiar({ inicio2: '16:00', fin2: '20:00' }) : cambiar({ inicio2: undefined, fin2: undefined })} />
          Turno partido (segunda franja)
        </label>
      )}
      {conHorario && partido && (
        <div className="horas">
          <label>Entrada 2 <input type="time" value={t.inicio2} onChange={(e) => cambiar({ inicio2: e.target.value })} /></label>
          <label>Salida 2 <input type="time" value={t.fin2} onChange={(e) => cambiar({ fin2: e.target.value })} /></label>
        </div>
      )}

      <details className="avanzado">
        <summary>Opciones avanzadas</summary>
        <label className="campo">Ingreso por hora (€)
          <input inputMode="decimal" value={t.ingresoHora ?? ''} onChange={(e) => cambiar({ ingresoHora: numero(e.target.value) })} />
        </label>
        <label className="campo">Ingreso por hora extra (€)
          <input inputMode="decimal" value={t.ingresoHoraExtra ?? ''} onChange={(e) => cambiar({ ingresoHoraExtra: numero(e.target.value) })} />
        </label>
        <label className="campo">Descanso (minutos)
          <input inputMode="numeric" value={t.descansoMin ?? ''} onChange={(e) => cambiar({ descansoMin: numero(e.target.value) })} />
        </label>
      </details>

      {error && <p className="error" role="alert">{error}</p>}
      <button className="boton principal" onClick={guardar}>Guardar turno</button>
      {!nuevo && (
        <div className="fila-botones">
          <button className="boton" onClick={onDuplicar}>Duplicar</button>
          <button className="boton peligro" onClick={onBorrar}>Borrar</button>
        </div>
      )}
    </Hoja>
  )
}
