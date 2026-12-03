import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CircleHelp, Lightbulb, X } from 'lucide-react'

const clave = (id) => `giorgio:ayuda:${id}`
const leer = (id) => {
  try {
    return localStorage.getItem(clave(id)) === 'oculta'
  } catch {
    return false
  }
}
const guardar = (id, oculta) => {
  try {
    if (oculta) localStorage.setItem(clave(id), 'oculta')
    else localStorage.removeItem(clave(id))
  } catch {
    // Sin almacenamiento: la ayuda vuelve a aparecer la próxima vez.
  }
}

/**
 * Indicación corta arriba de cada pantalla: qué se hace acá y un link a la guía. Se puede cerrar ("Entendido") y
 * queda un botón chico para volver a verla. Se recuerda en este navegador.
 */
export default function Ayuda({ id, guia, children }) {
  const [oculta, setOculta] = useState(() => leer(id))
  if (oculta) {
    return (
      <button
        type="button"
        onClick={() => {
          guardar(id, false)
          setOculta(false)
        }}
        className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm text-mute-ink underline-offset-4 hover:text-ink hover:underline"
      >
        <CircleHelp size={16} strokeWidth={1.8} aria-hidden="true" />
        ¿Cómo funciona esta pantalla?
      </button>
    )
  }
  return (
    <aside
      aria-label="Ayuda de esta pantalla"
      className="relative mb-5 flex gap-3 rounded-md border border-gold/60 bg-gold/10 p-4 pr-12 text-[0.9375rem]"
    >
      <Lightbulb size={18} strokeWidth={1.8} className="mt-0.5 shrink-0 text-gold-deep" aria-hidden="true" />
      <div className="min-w-0">
        <p>{children}</p>
        <p className="mt-2 flex flex-wrap gap-x-4 text-sm">
          {guia && (
            <Link to={`/guia#${guia}`} className="font-semibold underline underline-offset-4">
              Ver en la guía
            </Link>
          )}
          <button
            type="button"
            onClick={() => {
              guardar(id, true)
              setOculta(true)
            }}
            className="font-semibold text-mute-ink underline underline-offset-4 hover:text-ink"
          >
            Entendido
          </button>
        </p>
      </div>
      <button
        type="button"
        aria-label="Cerrar ayuda"
        onClick={() => {
          guardar(id, true)
          setOculta(true)
        }}
        className="absolute right-1 top-1 grid size-11 place-items-center rounded-full text-mute-ink hover:text-ink"
      >
        <X size={16} strokeWidth={2} />
      </button>
    </aside>
  )
}
