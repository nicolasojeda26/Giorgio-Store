import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CircleAlert, Minus, Plus, TriangleAlert } from 'lucide-react'
import { useApp, useData } from '../lib/app.jsx'
import { day, delPeriodo, money, percent, periodoHoy, today } from '../lib/format.js'
import { Chips, Stat, cardClass } from '../components/ui.jsx'
import CajaDelDia from '../components/CajaDelDia.jsx'
import Ayuda from '../components/Ayuda.jsx'

const PERIODOS = [
  { value: 'dia', label: 'Hoy' },
  { value: 'semana', label: 'Semana' },
  { value: 'mes', label: 'Mes' },
]

export default function Inicio() {
  const { usuario, dueno, puede, inicio, sucursal, nombreLocal } = useApp()
  const nombre = usuario.nombre.split(' ')[0]
  // Balance de hoy, la semana o el mes (como el inicio de Treinta). El dueño ve además el resultado y el punto de
  // equilibrio de ese mismo período.
  const [periodo, setPeriodo] = useState('dia')
  const per = periodoHoy(periodo)
  const { data: bal } = useData(dueno ? 'balance' : null, per)
  const { data: fin } = useData(dueno ? 'finanzas' : null, per)
  const todos = dueno && !sucursal

  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow text-gold-deep">
            {inicio.ajustes.negocio} · {todos ? 'Todos los locales' : nombreLocal(sucursal)}
          </p>
          <h1 className="mt-1 text-[2.25rem] md:text-[2.75rem]">Hola, {nombre}</h1>
          <Link
            to="/guia"
            className="mt-1 inline-flex min-h-11 items-center text-sm text-mute-ink underline underline-offset-4"
          >
            ¿Dudas? Mirá la guía de uso
          </Link>
        </div>
      </header>

      {dueno ? (
        <PrimerosPasos />
      ) : (
        <Ayuda id="inicio-empleado" guia="vender">
          Cargá cada venta apenas la hacés con <strong>Nueva venta</strong>. Acá ves cuántas se cargaron hoy, para
          controlar que no falte ninguna. Al abrir y al cerrar el local, contá el efectivo en el cuadro de la caja.
        </Ayuda>
      )}

      {dueno ? (
        <section aria-labelledby="balance" className="rounded-md bg-ink p-5 text-paper">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="balance" className="font-display text-[1.75rem]">
              Balance
            </h2>
            <div className="[&_button[aria-pressed=false]]:border-paper/30 [&_button[aria-pressed=false]]:text-paper [&_button[aria-pressed=true]]:border-gold [&_button[aria-pressed=true]]:bg-gold [&_button[aria-pressed=true]]:text-ink">
              <Chips label="Período del balance" value={periodo} onChange={setPeriodo} options={PERIODOS} />
            </div>
          </div>
          <dl className={`mt-4 grid grid-cols-2 gap-4 ${usuario.rol === 'vendedor' ? '' : 'sm:grid-cols-3'}`}>
            <div>
              <dt className="text-sm text-mute">{usuario.rol === 'vendedor' ? 'Vendiste' : 'Ventas'}</dt>
              <dd className="price text-[1.625rem] text-gold sm:text-[2rem]">{bal ? money(bal.ventas) : '…'}</dd>
              {bal && (
                <dd className="text-xs text-mute">{bal.cantidad === 1 ? '1 venta' : `${bal.cantidad} ventas`}</dd>
              )}
            </div>
            {usuario.rol === 'vendedor' ? (
              <div>
                <dt className="text-sm text-mute">Fiado</dt>
                <dd className="price text-[1.5rem] sm:text-[2rem]">{bal ? money(bal.fiado) : '…'}</dd>
              </div>
            ) : (
              <>
                <div>
                  <dt className="text-sm text-mute">Gastos</dt>
                  <dd className="price text-[1.625rem] text-danger-bright sm:text-[2rem]">
                    {bal ? money(bal.gastos) : '…'}
                  </dd>
                </div>
                <div className="col-span-2 border-t border-ink-3 pt-3 sm:col-span-1 sm:border-0 sm:pt-0">
                  <dt className="text-sm text-mute">Balance</dt>
                  <dd
                    className={`price text-[1.5rem] sm:text-[2rem] ${bal && bal.balance < 0 ? 'text-danger-bright' : ''}`}
                  >
                    {bal ? money(bal.balance) : '…'}
                  </dd>
                </div>
              </>
            )}
          </dl>
          <div className={`mt-5 grid gap-3 ${puede('gastos') ? 'grid-cols-2' : ''}`}>
            <Link to="/ventas/nueva" className="btn btn-gold w-full whitespace-nowrap px-3">
              <Plus size={18} strokeWidth={2} aria-hidden="true" />
              Nueva venta
            </Link>
            {puede('gastos') && (
              <Link
                to="/caja?nuevo=gasto"
                className="btn w-full whitespace-nowrap border border-paper/40 px-3 text-paper hover:border-paper"
              >
                <Minus size={18} strokeWidth={2} aria-hidden="true" />
                Nuevo gasto
              </Link>
            )}
          </div>
        </section>
      ) : (
        <Hoy />
      )}

      <CajaDelDia />

      {dueno ? (
        <section aria-label="Resultado" className="mt-4 grid gap-3 sm:grid-cols-2">
          <Mes fin={fin} local={!todos} periodo={periodo} />
          <Stat label="Productos con stock bajo" value={inicio.stockBajo.length} />
        </section>
      ) : (
        <section aria-label="Stock" className="mt-4 grid gap-3 sm:grid-cols-2">
          <Stat label="Productos con stock bajo" value={inicio.stockBajo.length} />
        </section>
      )}

      {todos && fin && fin.porLocal.length > 1 && <PorLocal locales={fin.porLocal} periodo={periodo} />}
      {dueno && fin && <Equilibrio fin={fin} local={!todos} />}

      <section aria-labelledby="bajo" className={`${cardClass} mt-4 p-5`}>
        <div className="flex items-center justify-between gap-4">
          <h2 id="bajo" className="font-display text-[1.5rem]">
            Stock bajo
          </h2>
          <Link to="/productos?filtro=bajo" className="text-sm font-semibold underline underline-offset-4">
            Ver todo
          </Link>
        </div>
        {inicio.stockBajo.length === 0 ? (
          <p className="mt-2 text-mute-ink">Todos los productos están por encima de su stock mínimo.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {inicio.stockBajo.slice(0, 8).map((p) => (
              <li key={`${p.id}-${p.sucursal_id}`} className="flex items-center justify-between gap-4 py-2.5">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{p.nombre}</span>
                  <span className="text-sm text-mute-ink">
                    {[p.presentacion, todos && nombreLocal(p.sucursal_id)].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <span className={`shrink-0 tabular-nums ${p.stock <= 0 ? 'font-bold text-danger' : ''}`}>
                  {p.stock} <span className="text-sm text-mute-ink">/ mín. {p.stock_minimo}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {dueno && fin && <Deudas deudas={fin.deudas} todos={todos} />}
    </>
  )
}

function Mes({ fin, local, periodo }) {
  const r = fin?.resumen
  return (
    <Stat
      label={`Resultado ${local ? 'del local ' : ''}${periodo === 'dia' ? 'de hoy' : delPeriodo(periodo)}`}
      value={r ? money(r.resultado) : '…'}
      tone={r ? (r.resultado >= 0 ? 'ok' : 'danger') : 'default'}
      hint={r ? `Vendido ${money(r.ventas)} · margen ${percent(r.margenContribucion)}` : 'Calculando…'}
    />
  )
}

/** Con "Todos los locales": cómo viene cada uno en el mes. */
function PorLocal({ locales, periodo }) {
  return (
    <section aria-labelledby="por-local" className={`${cardClass} mt-4 p-5`}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="por-local" className="font-display text-[1.5rem]">
          Locales {periodo === 'dia' ? 'hoy' : periodo === 'semana' ? 'esta semana' : 'este mes'}
        </h2>
        <Link to="/finanzas" className="text-sm font-semibold underline underline-offset-4">
          Comparar
        </Link>
      </div>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {locales.map((l) => (
          <li key={l.id} className="rounded-md border border-line p-4">
            <p className="font-semibold">{l.nombre}</p>
            <p className="mt-1 text-[1.375rem] font-semibold tabular-nums">{money(l.ventas)}</p>
            <p className="text-sm text-mute-ink">
              {l.cantidad === 1 ? '1 venta' : `${l.cantidad} ventas`} · resultado del local{' '}
              <strong className={l.resultado >= 0 ? 'text-ok' : 'text-danger'}>{money(l.resultado)}</strong>
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Equilibrio({ fin, local }) {
  const pe = fin.resumen.equilibrio
  const cuando = { dia: 'hoy', semana: 'esta semana', mes: 'este mes' }[fin.periodo]
  return (
    <section aria-labelledby="pe" className={`${cardClass} mt-4 p-5`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="pe" className="font-display text-[1.5rem]">
          Punto de equilibrio
        </h2>
        <Link to="/finanzas" className="text-sm font-semibold underline underline-offset-4">
          Ver finanzas
        </Link>
      </div>
      {!pe.posible ? (
        <p className="mt-2 flex gap-2 text-mute-ink">
          <CircleAlert size={18} strokeWidth={2} className="mt-0.5 shrink-0" />
          Todavía no hay ventas {cuando} para calcularlo. También podés estimarlo en Calculadoras.
        </p>
      ) : (
        <>
          <p className="mt-2 text-mute-ink">
            {local
              ? `Para cubrir los gastos fijos del local (${money(pe.fijos)}) ${cuando} hay que vender `
              : `Para cubrir los gastos fijos y tu sueldo (${money(pe.fijos)}) ${cuando} hay que vender `}
            <strong className="text-ink">{money(pe.ventas)}</strong>
            {pe.unidades ? ` (unas ${pe.unidades} unidades)` : ''}.
          </p>
          <div
            className="mt-4 h-3 overflow-hidden rounded-full bg-ink/10"
            role="progressbar"
            aria-label="Avance hacia el punto de equilibrio"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(Math.min(pe.avance, 1) * 100)}
          >
            <div
              className={`h-full rounded-full ${pe.avance >= 1 ? 'bg-ok' : 'bg-gold'}`}
              style={{ width: `${Math.min(pe.avance, 1) * 100}%` }}
            />
          </div>
          <p className="mt-2 text-sm text-mute-ink">
            {pe.avance >= 1
              ? `Ya se cubrieron los gastos ${delPeriodo(fin.periodo)}: de acá en adelante es ganancia.`
              : `Vas ${percent(pe.avance)}. Faltan ${money(pe.falta)} en ventas.`}
          </p>
        </>
      )}
    </section>
  )
}

function Deudas({ deudas, todos }) {
  if (!deudas.length) return null
  const hoy = today()
  return (
    <section aria-labelledby="deudas" className={`${cardClass} mt-4 p-5`}>
      <div className="flex items-center justify-between gap-4">
        <h2 id="deudas" className="font-display text-[1.5rem]">
          Deudas con proveedores
        </h2>
        <Link to="/compras?vista=deudas" className="text-sm font-semibold underline underline-offset-4">
          Pagar
        </Link>
      </div>
      <ul className="mt-3 divide-y divide-line">
        {deudas.slice(0, 5).map((d) => {
          const vencida = d.vencimiento && String(d.vencimiento).slice(0, 10) < hoy
          return (
            <li key={d.id} className="flex items-center justify-between gap-4 py-2.5">
              <span className="min-w-0">
                <span className="block truncate font-semibold">
                  {d.proveedor ?? `Compra ${d.numero}`}
                  {todos && <span className="font-normal text-mute-ink"> · {d.sucursal}</span>}
                </span>
                <span
                  className={`flex items-center gap-1 text-sm ${vencida ? 'font-semibold text-danger' : 'text-mute-ink'}`}
                >
                  {vencida && <TriangleAlert size={14} strokeWidth={2} aria-hidden="true" />}
                  {d.vencimiento ? `${vencida ? 'Venció' : 'Vence'} el ${day(d.vencimiento)}` : 'Sin vencimiento'}
                </span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums">{money(d.saldo)}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/**
 * Inicio de encargados y vendedores: cuántas ventas se cargaron hoy (para controlar que no falte ninguna) y los
 * botones para cargar. El monto vendido aparece solo si el dueño le dio el permiso "ver_totales".
 */
function Hoy() {
  const { usuario, puede, inicio, nombreLocal } = useApp()
  const n = inicio.hoy.ventas
  const total = inicio.hoy.total ?? null
  return (
    <section aria-labelledby="hoy" className="rounded-md bg-ink p-5 text-paper">
      <h2 id="hoy" className="font-display text-[1.75rem]">
        Hoy
      </h2>
      <p className="mt-2 text-mute">
        {puede('ventas_local') ? `En ${nombreLocal(usuario.sucursal_id)} se cargaron` : 'Cargaste'}
      </p>
      <p className="price text-[2.5rem] leading-tight text-gold">{n === 1 ? '1 venta' : `${n} ventas`}</p>
      {total !== null && <p className="text-mute">Total vendido: {money(total)}</p>}
      <Link
        to="/ventas"
        className="mt-1 inline-flex min-h-11 items-center text-sm text-paper underline underline-offset-4"
      >
        Ver las ventas de hoy
      </Link>
      <div className={`mt-4 grid gap-3 ${puede('gastos') ? 'grid-cols-2' : ''}`}>
        <Link to="/ventas/nueva" className="btn btn-gold w-full whitespace-nowrap px-3">
          <Plus size={18} strokeWidth={2} aria-hidden="true" />
          Nueva venta
        </Link>
        {puede('gastos') && (
          <Link
            to="/caja?nuevo=gasto"
            className="btn w-full whitespace-nowrap border border-paper/40 px-3 text-paper hover:border-paper"
          >
            <Minus size={18} strokeWidth={2} aria-hidden="true" />
            Nuevo gasto
          </Link>
        )}
      </div>
    </section>
  )
}

/**
 * Primeros pasos del dueño: lo que falta configurar para que los números den bien. Se va solo cuando está todo
 * (o con "Ocultar").
 */
function PrimerosPasos() {
  const { inicio } = useApp()
  const c = inicio.configuracion
  const [oculto, setOculto] = useState(() => {
    try {
      return localStorage.getItem('giorgio:primeros-pasos') === 'oculto'
    } catch {
      return false
    }
  })
  if (!c || oculto) return null
  const pasos = [
    { hecho: c.sin_nombre === 0, texto: 'Ponerle nombre y dirección a cada local', to: '/ajustes' },
    {
      hecho: inicio.ajustes.sueldo_dueno > 0,
      texto: 'Cargar tu sueldo (lo que querés llevarte por mes)',
      to: '/ajustes',
    },
    { hecho: c.gastos > 0, texto: 'Completar los gastos fijos (alquiler, luz, sueldos)', to: '/finanzas' },
    { hecho: c.productos > 0, texto: 'Cargar los productos con costo, precio y stock', to: '/productos/nuevo' },
    { hecho: c.empleados > 0, texto: 'Crear los usuarios de los vendedores', to: '/equipo' },
    { hecho: c.ventas > 0, texto: 'Registrar la primera venta', to: '/ventas/nueva' },
  ]
  const hechos = pasos.filter((p) => p.hecho).length
  if (hechos === pasos.length) return null
  return (
    <section aria-labelledby="primeros" className={`${cardClass} mb-4 p-5`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="primeros" className="font-display text-[1.5rem]">
          Primeros pasos
        </h2>
        <p className="text-sm text-mute-ink">
          {hechos} de {pasos.length} listos
        </p>
      </div>
      <div
        className="mt-2 h-2 overflow-hidden rounded-full bg-ink/10"
        role="progressbar"
        aria-label="Configuración del sistema"
        aria-valuemin={0}
        aria-valuemax={pasos.length}
        aria-valuenow={hechos}
      >
        <div className="h-full rounded-full bg-gold" style={{ width: `${(hechos / pasos.length) * 100}%` }} />
      </div>
      <ul className="mt-3 space-y-1">
        {pasos.map((p) => (
          <li key={p.texto}>
            {p.hecho ? (
              <span className="flex min-h-11 items-center gap-3 text-mute-ink line-through">
                <span
                  className="grid size-6 place-items-center rounded-full bg-ok text-xs text-paper"
                  aria-hidden="true"
                >
                  ✓
                </span>
                <span>
                  {p.texto}
                  <span className="sr-only"> (listo)</span>
                </span>
              </span>
            ) : (
              <Link
                to={p.to}
                className="flex min-h-11 items-center gap-3 font-semibold underline-offset-4 hover:underline"
              >
                <span className="size-6 rounded-full border-2 border-ink/30" aria-hidden="true" />
                {p.texto}
              </Link>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-2 flex flex-wrap gap-x-4 text-sm">
        <Link to="/guia#empezar" className="font-semibold underline underline-offset-4">
          Ver la guía
        </Link>
        <button
          type="button"
          onClick={() => {
            try {
              localStorage.setItem('giorgio:primeros-pasos', 'oculto')
            } catch {
              // Sin almacenamiento: vuelve a aparecer la próxima vez.
            }
            setOculto(true)
          }}
          className="font-semibold text-mute-ink underline underline-offset-4"
        >
          Ocultar
        </button>
      </p>
    </section>
  )
}
