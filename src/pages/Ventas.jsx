import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useApp, useData } from '../lib/app.jsx'
import { day, delPeriodo, money, periodoHoy } from '../lib/format.js'
import PeriodPicker from '../components/PeriodPicker.jsx'
import { Button, Confirm, Empty, PageHeader, Stat, cardClass } from '../components/ui.jsx'
import Ayuda from '../components/Ayuda.jsx'

export default function Ventas() {
  const { usuario, dueno, encargado, sucursal, nombreLocal, run, notify } = useApp()
  const todos = dueno && !sucursal
  const { state } = useLocation()
  // Como en Treinta, arranca mostrando las ventas de hoy.
  const [per, setPer] = useState(periodoHoy('dia'))
  const { data, error } = useData('ventas', per)
  const [anular, setAnular] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (state?.nueva) notify(`Venta ${state.nueva} guardada`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const ventas = data ?? []
  const validas = ventas.filter((v) => v.estado === 'ok')
  const total = validas.reduce((s, v) => s + v.total, 0)

  async function confirmar() {
    setBusy(true)
    await run('anularVenta', { id: anular.id }, `Venta ${anular.numero} anulada`)
    setBusy(false)
    setAnular(null)
  }

  return (
    <>
      <PageHeader
        title="Ventas"
        subtitle={
          usuario.rol === 'vendedor'
            ? 'Las que cargaste hoy'
            : !dueno
              ? `Hoy en ${nombreLocal(sucursal)}`
              : todos
                ? 'Todos los locales'
                : nombreLocal(sucursal)
        }
        action={
          <Link to="/ventas/nueva" className="btn btn-gold hidden sm:inline-flex">
            <Plus size={18} strokeWidth={2} aria-hidden="true" />
            Registrar venta
          </Link>
        }
      >
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          {/* El historial y los totales son del dueño; los empleados ven las ventas de hoy para controlar. */}
          {dueno && <PeriodPicker value={per} onChange={setPer} />}
          <Link to="/ventas/nueva" className="btn btn-gold w-full sm:hidden">
            <Plus size={18} strokeWidth={2} aria-hidden="true" />
            Registrar venta
          </Link>
        </div>
      </PageHeader>
      <Ayuda id="ventas" guia="vender">
        {dueno
          ? 'Elegí Día, Semana o Mes para ver lo vendido. Una venta fiada lleva a Fiados para cobrarla. Para corregir una venta, anulala y cargala de nuevo.'
          : 'Acá están las ventas que se cargaron hoy. Revisá que estén todas: si falta alguna, cargala; si una quedó mal, la anula el encargado o el dueño y se vuelve a cargar.'}
      </Ayuda>

      <div className="grid gap-3 sm:grid-cols-2">
        {dueno ? (
          <Stat
            label={`Vendido ${per.periodo === 'dia' ? 'en el día' : delPeriodo(per.periodo).replace('del ', 'en el ').replace('de la ', 'en la ')}`}
            value={money(total)}
            hint={validas.length === 1 ? '1 venta' : `${validas.length} ventas`}
          />
        ) : (
          <Stat
            label={usuario.rol === 'vendedor' ? 'Cargaste hoy' : 'Cargadas hoy'}
            value={validas.length === 1 ? '1 venta' : `${validas.length} ventas`}
            hint="Revisá que estén todas las que hiciste"
          />
        )}
        {dueno && (
          <Stat
            label="Ganancia bruta de esas ventas"
            value={money(validas.reduce((s, v) => s + v.total - v.costo - v.comision, 0))}
            hint="Después del costo de la mercadería y las comisiones"
          />
        )}
      </div>

      {error && <p className="mt-4 text-danger">{error}</p>}
      {data && ventas.length === 0 && (
        <div className="mt-4">
          <Empty title="Sin ventas en este período">Las ventas que se registren aparecen acá.</Empty>
        </div>
      )}

      <ul className="mt-4 space-y-3">
        {ventas.map((v) => (
          <li key={v.id} className={`${cardClass} p-4 ${v.estado === 'anulada' ? 'apagado' : ''}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold">
                  Venta {v.numero}
                  {v.estado === 'anulada' && (
                    <span className="ml-2 text-sm font-bold uppercase text-danger">Anulada</span>
                  )}
                  {v.estado === 'ok' && v.estado_pago === 'fiada' && (
                    <Link
                      to="/fiados"
                      className="ml-2 rounded-full bg-gold/30 px-2 py-0.5 text-xs font-bold uppercase text-ink underline-offset-2 hover:underline"
                    >
                      Fiada · debe {money(v.total - v.cobrado)}
                    </Link>
                  )}
                </p>
                <p className="text-sm text-mute-ink">
                  {day(v.fecha)}
                  {todos && ` · ${v.sucursal}`} · {v.medio_nombre}
                  {v.cliente && ` · ${v.cliente}`}
                  {v.usuario && ` · cargó ${v.usuario}`}
                </p>
              </div>
              <p
                className={`text-[1.25rem] font-semibold tabular-nums ${v.estado === 'anulada' ? 'line-through' : ''}`}
              >
                {money(v.total)}
              </p>
            </div>
            <ul className="mt-2 text-sm">
              {(v.items ?? []).map((i, n) => (
                <li key={n} className="flex justify-between gap-3">
                  <span className="min-w-0 truncate">
                    {i.cantidad} × {i.nombre}
                  </span>
                  <span className="shrink-0 tabular-nums text-mute-ink">{money(i.precio * i.cantidad)}</span>
                </li>
              ))}
            </ul>
            {(v.descuento > 0 || v.nota) && (
              <p className="mt-1 text-sm text-mute-ink">
                {v.descuento > 0 && `Descuento ${money(v.descuento)}. `}
                {v.nota}
              </p>
            )}
            {encargado && v.estado === 'ok' && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 text-sm">
                {dueno ? (
                  <span className="text-mute-ink">
                    Costo {money(v.costo)} · comisión {money(v.comision)} · queda{' '}
                    <strong className="text-ink">{money(v.total - v.costo - v.comision)}</strong>
                  </span>
                ) : (
                  <span />
                )}
                <Button variant="secondary" onClick={() => setAnular(v)} className="min-h-11 px-4">
                  Anular
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>

      <Confirm
        open={Boolean(anular)}
        title={`¿Anular la venta ${anular?.numero}?`}
        confirmLabel="Sí, anular"
        busy={busy}
        onConfirm={confirmar}
        onCancel={() => setAnular(null)}
      >
        Los productos vuelven al stock y el cobro sale de la caja.
      </Confirm>
    </>
  )
}
