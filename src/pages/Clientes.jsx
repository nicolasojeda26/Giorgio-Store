import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MessageCircle, Pencil, Search } from 'lucide-react'
import { useApp, useData } from '../lib/app.jsx'
import { day, money } from '../lib/format.js'
import { Button, Empty, ErrorText, Field, Modal, PageHeader, cardClass, inputClass } from '../components/ui.jsx'
import Ayuda from '../components/Ayuda.jsx'

const normalize = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

const whatsappNumero = (telefono) => {
  const d = String(telefono ?? '').replace(/\D/g, '')
  if (!d) return ''
  return d.startsWith('54') ? d : `549${d.replace(/^0/, '')}`
}

/**
 * Clientes (como en Treinta): se guardan solos cuando una venta lleva nombre. Se ve cuánto compró cada uno, cuándo
 * fue la última vez, si debe algo y su historial.
 */
export default function Clientes() {
  const { puede } = useApp()
  const { data, error } = useData('clientes')
  const [query, setQuery] = useState('')
  const [abierto, setAbierto] = useState(null)
  const [editar, setEditar] = useState(null)
  const lista = useMemo(() => {
    const q = normalize(query.trim())
    return (data ?? []).filter((c) => !q || normalize(c.nombre).includes(q) || c.telefono.includes(q))
  }, [data, query])

  return (
    <>
      <PageHeader
        title="Clientes"
        action={
          puede('editar_clientes') && (
            <Button
              variant="secondary"
              onClick={() => setEditar({ nombre: '', telefono: '', notas: '' })}
              className="min-h-12 px-4"
            >
              Nuevo cliente
            </Button>
          )
        }
      >
        <p className="mt-2 max-w-prose text-mute-ink">
          Se guardan solos cuando cargás una venta con el nombre del cliente.
        </p>
      </PageHeader>
      <Ayuda id="clientes" guia="clientes">
        Los clientes se guardan solos cuando cargás una venta con su nombre. Tocá uno para ver qué compró y escribirle
        por WhatsApp.
      </Ayuda>

      <div className="relative">
        <Search
          size={18}
          strokeWidth={1.8}
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mute-ink"
          aria-hidden="true"
        />
        <input
          type="search"
          aria-label="Buscar cliente"
          placeholder="Buscar por nombre o celular"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className={`${inputClass} pl-10`}
        />
      </div>

      {error && <p className="mt-4 text-danger">{error}</p>}
      {data && lista.length === 0 && (
        <div className="mt-4">
          <Empty title={data.length ? 'Nadie con ese nombre' : 'Todavía no hay clientes'}>
            {data.length ? 'Probá con otra búsqueda.' : 'Aparecen cuando cargás una venta con el nombre del cliente.'}
          </Empty>
        </div>
      )}

      <ul className="mt-4 divide-y divide-line rounded-md border border-line bg-white/55">
        {lista.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => setAbierto(c.id)}
              className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left hover:bg-paper-2"
            >
              <span
                aria-hidden="true"
                className="grid size-10 shrink-0 place-items-center rounded-full bg-ink font-display text-lg uppercase text-gold"
              >
                {c.nombre.trim().charAt(0)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{c.nombre}</span>
                <span className="block truncate text-sm text-mute-ink">
                  {c.compras === 1 ? '1 compra' : `${c.compras} compras`}
                  {c.ultima && ` · última ${day(c.ultima)}`}
                  {c.telefono && ` · ${c.telefono}`}
                </span>
              </span>
              <span className="shrink-0 text-right">
                {c.total !== null && <span className="block font-semibold tabular-nums">{money(c.total)}</span>}
                {c.debe > 0 && <span className="block text-sm font-semibold text-danger">Debe {money(c.debe)}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>

      <Ficha id={abierto} onClose={() => setAbierto(null)} onEditar={(c) => setEditar(c)} />
      <ClienteForm cliente={editar} onClose={() => setEditar(null)} />
    </>
  )
}

function Ficha({ id, onClose, onEditar }) {
  const { puede } = useApp()
  const totales = puede('ver_totales')
  const { data } = useData(id ? 'cliente' : null, { id })
  const c = data?.id === id ? data : null
  const validas = c?.compras.filter((v) => v.estado === 'ok') ?? []
  const debe = validas.filter((v) => v.estado_pago === 'fiada').reduce((s, v) => s + v.total - v.cobrado, 0)
  const numero = whatsappNumero(c?.telefono)
  return (
    <Modal open={Boolean(id)} title={c?.nombre ?? 'Cliente'} onClose={onClose} wide>
      {!c ? (
        <p className="text-mute-ink">Cargando…</p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {numero && (
              <a
                href={`https://wa.me/${numero}`}
                target="_blank"
                rel="noreferrer"
                className="btn min-h-11 border border-ink/30 px-4 text-ink hover:border-ink"
              >
                <MessageCircle size={16} strokeWidth={1.8} aria-hidden="true" />
                WhatsApp
              </a>
            )}
            {puede('editar_clientes') && (
              <Button
                variant="secondary"
                onClick={() => onEditar({ id: c.id, nombre: c.nombre, telefono: c.telefono, notas: c.notas })}
                className="min-h-11 px-4"
              >
                <Pencil size={15} strokeWidth={1.8} aria-hidden="true" />
                Editar
              </Button>
            )}
            {debe > 0 && (
              <Link to="/fiados" className="text-sm font-semibold text-danger underline underline-offset-4">
                Debe {money(debe)} · cobrar
              </Link>
            )}
          </div>
          {c.notas && <p className="text-mute-ink">{c.notas}</p>}
          <dl className={`grid gap-3 text-sm ${totales ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {totales && (
              <div className="rounded-md bg-paper-2 p-3">
                <dt className="text-mute-ink">Compró</dt>
                <dd className="text-[1.25rem] font-semibold tabular-nums">
                  {money(validas.reduce((s, v) => s + v.total, 0))}
                </dd>
              </div>
            )}
            <div className="rounded-md bg-paper-2 p-3">
              <dt className="text-mute-ink">Compras</dt>
              <dd className="text-[1.25rem] font-semibold tabular-nums">{validas.length}</dd>
            </div>
          </dl>
          <h3 className="font-display text-[1.25rem]">Historial</h3>
          <ul className="divide-y divide-line">
            {c.compras.map((v) => (
              <li key={v.id} className={`py-2.5 text-sm ${v.estado === 'anulada' ? 'apagado-fila' : ''}`}>
                <div className="flex justify-between gap-3">
                  <span className="font-semibold">
                    Venta {v.numero} · {day(v.fecha)}
                    {v.estado === 'anulada' && ' · anulada'}
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">{money(v.total)}</span>
                </div>
                <p className="text-mute-ink">
                  {(v.items ?? []).map((i) => `${i.cantidad} × ${i.nombre}`).join(', ')} · {v.medio_nombre}
                  {v.estado === 'ok' && v.estado_pago === 'fiada' && ` · debe ${money(v.total - v.cobrado)}`}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Modal>
  )
}

function ClienteForm({ cliente, onClose }) {
  const { run } = useApp()
  const [values, setValues] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const v = values ?? cliente
  const set = (f) => (e) => setValues({ ...v, [f]: e.target.value })
  const close = () => {
    setValues(null)
    setError(null)
    onClose()
  }
  return (
    <Modal open={Boolean(cliente)} title={cliente?.id ? 'Editar cliente' : 'Nuevo cliente'} onClose={close}>
      {v && (
        <form
          noValidate
          className="space-y-5"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!v.nombre.trim()) return setError('Escribí el nombre.')
            setBusy(true)
            const { ok } = await run('guardarCliente', { cliente: v }, 'Cliente guardado')
            setBusy(false)
            if (ok) close()
          }}
        >
          <Field id="c-nombre" label="Nombre">
            <input id="c-nombre" maxLength={80} value={v.nombre} onChange={set('nombre')} className={inputClass} />
          </Field>
          <Field id="c-telefono" label="Celular" optional>
            <input
              id="c-telefono"
              type="tel"
              inputMode="tel"
              maxLength={30}
              value={v.telefono}
              onChange={set('telefono')}
              className={inputClass}
            />
          </Field>
          <Field id="c-notas" label="Notas" optional hint="Por ejemplo: perfumes que le gustan, talle de regalo.">
            <input id="c-notas" maxLength={300} value={v.notas} onChange={set('notas')} className={inputClass} />
          </Field>
          <ErrorText>{error}</ErrorText>
          <Button type="submit" busy={busy} className="w-full">
            Guardar
          </Button>
        </form>
      )}
    </Modal>
  )
}
