import { useState } from 'react'
import { HandCoins, MessageCircle } from 'lucide-react'
import { useApp, useData } from '../lib/app.jsx'
import { day, money, today } from '../lib/format.js'
import {
  Button,
  Chips,
  Empty,
  ErrorText,
  Field,
  Modal,
  MoneyInput,
  PageHeader,
  Stat,
  cardClass,
  inputClass,
} from '../components/ui.jsx'
import Ayuda from '../components/Ayuda.jsx'

/** "3794 15-123456" -> "5493794123456" (número de WhatsApp argentino). */
const whatsappNumero = (telefono) => {
  let d = String(telefono ?? '').replace(/\D/g, '')
  if (!d) return ''
  if (d.startsWith('54')) return d
  return `549${d.replace(/^0/, '')}`
}

/**
 * Fiados: ventas que el cliente quedó debiendo (como las "deudas" de Treinta). Se cobran de a partes o todo junto,
 * y se le puede mandar un recordatorio por WhatsApp.
 */
export default function Fiados() {
  const { dueno, sucursal, nombreLocal, inicio } = useApp()
  const { data, error } = useData('fiados')
  const [cobrar, setCobrar] = useState(null)
  const lista = data ?? []
  const total = lista.reduce((s, f) => s + f.total - f.cobrado, 0)
  const clientes = new Set(lista.map((f) => f.cliente.trim().toLowerCase())).size

  const recordatorio = (f) => {
    const saldo = f.total - f.cobrado
    const texto = [
      `Hola ${f.cliente}! Te escribimos de ${inicio.ajustes.negocio}.`,
      `Te recordamos que quedó pendiente ${money(saldo)} de tu compra del ${day(f.fecha)} (venta N° ${f.numero}).`,
      '¡Gracias!',
    ].join('\n')
    return `https://wa.me/${whatsappNumero(f.telefono)}?text=${encodeURIComponent(texto)}`
  }

  return (
    <>
      <PageHeader title="Fiados" subtitle={dueno && !sucursal ? 'Todos los locales' : nombreLocal(sucursal)}>
        <p className="mt-2 max-w-prose text-mute-ink">
          Lo que te deben los clientes por ventas fiadas. Cuando pagan, tocá Cobrar: la plata entra en la caja.
        </p>
      </PageHeader>
      <Ayuda id="fiados" guia="fiados">
        Cuando un cliente paga, tocá <strong>Cobrar</strong> y poné cuánto y con qué medio (puede ser una parte).{' '}
        <strong>Recordar</strong> le manda un WhatsApp con lo que debe.
      </Ayuda>

      {dueno && (
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <Stat
            tone={total > 0 ? 'dark' : 'default'}
            label="Te deben"
            value={money(total)}
            hint={clientes === 1 ? '1 cliente' : `${clientes} clientes`}
          />
        </div>
      )}

      {error && <p className="mt-4 text-danger">{error}</p>}
      {data && lista.length === 0 && (
        <div className="mt-4">
          <Empty title="Nadie te debe nada">Las ventas que cargues como fiadas aparecen acá hasta que se cobren.</Empty>
        </div>
      )}

      <ul className="mt-4 space-y-3">
        {lista.map((f) => {
          const saldo = f.total - f.cobrado
          return (
            <li key={f.id} className={`${cardClass} p-4`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">{f.cliente}</p>
                  <p className="text-sm text-mute-ink">
                    Venta {f.numero} · {day(f.fecha)}
                    {dueno && !sucursal && ` · ${f.sucursal}`}
                    {f.usuario && ` · cargó ${f.usuario}`}
                  </p>
                </div>
                <div className="ml-auto text-right">
                  <p className="text-[1.25rem] font-semibold tabular-nums text-danger">{money(saldo)}</p>
                  {f.cobrado > 0 && (
                    <p className="text-sm text-mute-ink">
                      de {money(f.total)} · pagó {money(f.cobrado)}
                    </p>
                  )}
                </div>
              </div>
              <ul className="mt-2 text-sm">
                {(f.items ?? []).map((i, n) => (
                  <li key={n}>
                    {i.cantidad} × {i.nombre}
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-line pt-3">
                <a
                  href={recordatorio(f)}
                  target="_blank"
                  rel="noreferrer"
                  className="btn min-h-11 border border-ink/30 px-4 text-ink hover:border-ink"
                >
                  <MessageCircle size={16} strokeWidth={1.8} aria-hidden="true" />
                  Recordar
                </a>
                <Button onClick={() => setCobrar(f)} className="min-h-11 px-4">
                  <HandCoins size={16} strokeWidth={1.8} aria-hidden="true" />
                  Cobrar
                </Button>
              </div>
            </li>
          )
        })}
      </ul>

      <Cobro fiado={cobrar} onClose={() => setCobrar(null)} />
    </>
  )
}

function Cobro({ fiado, onClose }) {
  const { inicio, run } = useApp()
  const medios = inicio.medios.filter((m) => m.activo)
  const saldo = fiado ? fiado.total - fiado.cobrado : 0
  const [monto, setMonto] = useState('')
  const [medioId, setMedioId] = useState(medios[0]?.id ?? '')
  const [fecha, setFecha] = useState(today())
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const close = () => {
    setMonto('')
    setError(null)
    onClose()
  }
  return (
    <Modal open={Boolean(fiado)} title="Cobrar fiado" onClose={close}>
      {fiado && (
        <form
          noValidate
          className="space-y-5"
          onSubmit={async (e) => {
            e.preventDefault()
            const value = monto === '' ? saldo : Number(monto)
            if (!(value > 0) || value > saldo) return setError(`El cobro tiene que ser entre $1 y ${money(saldo)}.`)
            setBusy(true)
            const { ok, result } = await run(
              'cobrarFiado',
              { cobro: { ventaId: fiado.id, monto: value, medioPagoId: medioId, fecha } },
              value === saldo ? `${fiado.cliente} pagó todo` : `Cobrado ${money(value)}`,
            )
            setBusy(false)
            if (ok && result) close()
          }}
        >
          <p className="text-mute-ink">
            {fiado.cliente} debe <strong className="text-ink">{money(saldo)}</strong>.
          </p>
          <Field id="cobro-monto" label="Cuánto paga" hint="Si lo dejás vacío, paga todo.">
            <MoneyInput id="cobro-monto" value={monto} onChange={setMonto} />
          </Field>
          <div>
            <p className="text-[0.9375rem] font-semibold">Medio de pago</p>
            <div className="mt-2">
              <Chips
                label="Medio de pago"
                value={medioId}
                onChange={setMedioId}
                options={medios.map((m) => ({ value: m.id, label: m.nombre }))}
              />
            </div>
          </div>
          <Field id="cobro-fecha" label="Fecha">
            <input
              id="cobro-fecha"
              type="date"
              max={today()}
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className={inputClass}
            />
          </Field>
          <ErrorText>{error}</ErrorText>
          <Button type="submit" busy={busy} className="w-full">
            Guardar cobro
          </Button>
        </form>
      )}
    </Modal>
  )
}
