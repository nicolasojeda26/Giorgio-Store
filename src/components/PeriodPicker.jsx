import { ChevronLeft, ChevronRight } from 'lucide-react'
import { esActual, moverPeriodo, nombrePeriodo } from '../lib/format.js'
import { Chips } from './ui.jsx'

const OPCIONES = [
  { value: 'dia', label: 'Día' },
  { value: 'semana', label: 'Semana' },
  { value: 'mes', label: 'Mes' },
]

/**
 * Selector de período como el de Treinta: Día / Semana / Mes y ‹ Hoy ›.
 * value = { periodo, fecha }. No deja pasar del período actual.
 */
export default function PeriodPicker({ value, onChange, label = 'Período' }) {
  const button =
    'grid size-11 place-items-center rounded-full border border-ink/25 hover:border-ink disabled:opacity-30'
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <Chips
        label={label}
        value={value.periodo}
        // Al cambiar de día a semana o mes se queda en la misma fecha (la semana o el mes que la contienen).
        onChange={(periodo) => onChange({ periodo, fecha: value.fecha })}
        options={OPCIONES}
      />
      <div className="flex items-center gap-2">
        <button
          type="button"
          className={button}
          onClick={() => onChange(moverPeriodo(value, -1))}
          aria-label="Período anterior"
        >
          <ChevronLeft size={18} strokeWidth={2} />
        </button>
        <p className="min-w-[10rem] text-center font-semibold" aria-live="polite">
          {nombrePeriodo(value)}
        </p>
        <button
          type="button"
          className={button}
          onClick={() => onChange(moverPeriodo(value, 1))}
          disabled={esActual(value)}
          aria-label="Período siguiente"
        >
          <ChevronRight size={18} strokeWidth={2} />
        </button>
      </div>
    </div>
  )
}
