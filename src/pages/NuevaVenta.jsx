import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  MessageCircle,
  Minus,
  Plus,
  Search,
  ShoppingBasket,
  Trash2,
  TriangleAlert,
} from 'lucide-react'
import { descuentoMedio } from '../../shared/finanzas.js'
import { useApp, useData } from '../lib/app.jsx'
import { day, money, today } from '../lib/format.js'
import {
  Button,
  Chips,
  ErrorText,
  Field,
  MoneyInput,
  PageHeader,
  cardClass,
  inputClass,
  selectClass,
} from '../components/ui.jsx'
import Ayuda from '../components/Ayuda.jsx'
import { FIADOS_ACTIVOS } from '../lib/config.js'

/*
 * Nueva venta, con el mismo recorrido que Treinta (la app que ya usan en el local):
 *   1. Venta de productos (se tocan en la grilla y van a la canasta) o venta libre (solo valor y concepto).
 *   2. Detalle: pagada o fiada, medio de pago, cliente, fecha, descuento.
 *   3. Listo: comprobante por WhatsApp o nueva venta.
 */

const normalize = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

/** "3794 15-123456" -> "5493794123456" para abrir el chat de WhatsApp de un número argentino. */
const whatsappNumero = (telefono) => {
  let d = String(telefono ?? '').replace(/\D/g, '')
  if (!d) return ''
  if (d.startsWith('54')) return d
  d = d.replace(/^0/, '')
  return `549${d}`
}

const VACIA = { items: [], libre: { monto: '', concepto: '' } }

export default function NuevaVenta() {
  const { dueno, inicio, run, sucursal, activas, nombreLocal } = useApp()
  const [local, setLocal] = useState(sucursal || activas[0]?.id || '')
  const { data } = useData('productos', { sucursalId: local || null })
  const productos = useMemo(() => (data?.productos ?? []).filter((p) => p.activo), [data])
  const medios = inicio.medios.filter((m) => m.activo)

  const [tipo, setTipo] = useState('productos') // productos | libre
  const [paso, setPaso] = useState('elegir') // elegir | detalle | listo
  const [canasta, setCanasta] = useState(VACIA.items)
  const [libre, setLibre] = useState(VACIA.libre)
  const [detalle, setDetalle] = useState({
    estado: 'pagada',
    medioId: medios[0]?.id ?? '',
    // Pago mixto: dos medios (por ejemplo, parte en efectivo y parte con Mercado Pago).
    mixto: false,
    pagos: [
      { medioId: medios[0]?.id ?? '', monto: '' },
      { medioId: medios[1]?.id ?? medios[0]?.id ?? '', monto: '' },
    ],
    // Al fiar, lo que deja ahora (seña o entrega).
    entrega: '',
    entregaMedioId: medios[0]?.id ?? '',
    cliente: '',
    telefono: '',
    fecha: today(),
    descuento: '',
    nota: '',
  })
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const [hecha, setHecha] = useState(null)

  const items =
    tipo === 'libre'
      ? Number(libre.monto) > 0
        ? [{ nombre: libre.concepto.trim() || 'Venta libre', cantidad: 1, precio: Number(libre.monto) }]
        : []
      : canasta
  const unidades = items.reduce((s, i) => s + i.cantidad, 0)
  const subtotal = items.reduce((s, i) => s + i.cantidad * (Number(i.precio) || 0), 0)
  const total = Math.max(subtotal - (Number(detalle.descuento) || 0), 0)
  const fiada = detalle.estado === 'fiada'
  const medio = medios.find((m) => m.id === detalle.medioId)
  // Pagos que se mandan: los dos del pago mixto (el segundo completa el total si se deja vacío) o la entrega al fiar.
  const primerMonto = Number(detalle.pagos[0].monto) || 0
  const pagos = fiada
    ? Number(detalle.entrega) > 0
      ? [{ medioId: detalle.entregaMedioId, monto: Number(detalle.entrega) }]
      : []
    : detalle.mixto
      ? [
          { medioId: detalle.pagos[0].medioId, monto: primerMonto },
          {
            medioId: detalle.pagos[1].medioId,
            monto: detalle.pagos[1].monto === '' ? Math.max(total - primerMonto, 0) : Number(detalle.pagos[1].monto),
          },
        ].filter((x) => x.monto > 0)
      : []
  const pagado = pagos.reduce((s, x) => s + x.monto, 0)
  const { data: clientes } = useData('clientes')

  const cantidadDe = (id) => canasta.find((i) => i.productoId === id)?.cantidad ?? 0
  const cambiar = (p, delta) =>
    setCanasta((prev) => {
      const actual = prev.find((i) => i.productoId === p.id)
      if (!actual) {
        return delta > 0
          ? [...prev, { productoId: p.id, nombre: p.nombre, cantidad: 1, precio: p.precio, stock: p.stock }]
          : prev
      }
      const cantidad = actual.cantidad + delta
      return cantidad <= 0 ? prev.filter((i) => i !== actual) : prev.map((i) => (i === actual ? { ...i, cantidad } : i))
    })
  const setD = (campo) => (valor) => setDetalle((prev) => ({ ...prev, [campo]: valor }))

  function continuar() {
    setError(null)
    if (tipo === 'libre') {
      if (!(Number(libre.monto) > 0)) return setError('Escribí el valor de la venta.')
      if (!libre.concepto.trim()) return setError('Escribí qué se vendió.')
    }
    if (!items.length) return setError('Agregá al menos un producto.')
    setPaso('detalle')
    window.scrollTo({ top: 0 })
  }

  async function crear(event) {
    event.preventDefault()
    setError(null)
    if (fiada && !detalle.cliente.trim()) return setError('Para fiar, escribí a quién (el nombre del cliente).')
    if (!fiada && !detalle.mixto && !detalle.medioId) return setError('Elegí el medio de pago.')
    if (!fiada && detalle.mixto && pagado !== total)
      return setError(`Los dos pagos tienen que sumar ${money(total)} (suman ${money(pagado)}).`)
    if (fiada && pagado >= total) return setError('Si pagó todo, marcala como pagada.')
    if ((Number(detalle.descuento) || 0) > subtotal) return setError('El descuento no puede ser mayor que el total.')
    setSaving(true)
    const { ok, result } = await run('registrarVenta', {
      venta: {
        sucursalId: local,
        fiada,
        medioPagoId: fiada || pagos.length ? null : detalle.medioId,
        pagos: pagos.map((x) => ({ medioPagoId: x.medioId, monto: x.monto })),
        cliente: detalle.cliente,
        telefono: detalle.telefono,
        fecha: detalle.fecha,
        descuento: Number(detalle.descuento) || 0,
        nota: detalle.nota,
        items: items.map((i) =>
          i.productoId
            ? { productoId: i.productoId, cantidad: i.cantidad, precio: Number(i.precio) || 0 }
            : { nombre: i.nombre, cantidad: 1, precio: i.precio },
        ),
      },
    })
    setSaving(false)
    if (!ok) return
    const nombreMedio = (id) => medios.find((m) => m.id === id)?.nombre ?? ''
    setHecha({
      ...result,
      items,
      subtotal,
      total,
      detalle,
      local,
      pagado,
      medio: fiada
        ? null
        : pagos.length
          ? pagos.map((x) => `${nombreMedio(x.medioId)} ${money(x.monto)}`).join(' + ')
          : medio?.nombre,
      entregaMedio: fiada && pagos.length ? nombreMedio(pagos[0].medioId) : null,
    })
    setPaso('listo')
    window.scrollTo({ top: 0 })
  }

  function otraVenta() {
    setCanasta(VACIA.items)
    setLibre(VACIA.libre)
    setDetalle((prev) => ({
      ...prev,
      estado: 'pagada',
      mixto: false,
      pagos: prev.pagos.map((x) => ({ ...x, monto: '' })),
      entrega: '',
      cliente: '',
      telefono: '',
      descuento: '',
      nota: '',
      fecha: today(),
    }))
    setHecha(null)
    setPaso('elegir')
  }

  if (paso === 'listo' && hecha) return <Listo venta={hecha} onNueva={otraVenta} />

  return (
    <>
      <PageHeader
        title="Nueva venta"
        subtitle={dueno ? null : nombreLocal(local)}
        back={paso === 'detalle' ? undefined : '/ventas'}
      />

      {paso === 'elegir' && (
        <div className="pb-28 lg:pb-24">
          <Ayuda id="nueva-venta" guia="vender">
            Tocá los productos para sumarlos a la canasta (cada toque suma uno). Si no está en el stock, usá{' '}
            <strong>Venta libre</strong>. Después tocá <strong>Continuar</strong> para elegir cómo se pagó.
          </Ayuda>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <Chips
              label="Tipo de venta"
              value={tipo}
              onChange={(t) => {
                setTipo(t)
                setError(null)
              }}
              options={[
                { value: 'productos', label: 'Venta de productos' },
                { value: 'libre', label: 'Venta libre' },
              ]}
            />
            {dueno && (
              <div className="w-full sm:w-56">
                <label htmlFor="local-venta" className="sr-only">
                  Local donde se vendió
                </label>
                <select
                  id="local-venta"
                  value={local}
                  onChange={(e) => {
                    setLocal(e.target.value)
                    setCanasta([])
                  }}
                  className={selectClass}
                >
                  {activas.map((x) => (
                    <option key={x.id} value={x.id}>
                      Vendido en {x.nombre}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {tipo === 'productos' ? (
            <Grilla productos={productos} cargando={!data} cantidadDe={cantidadDe} cambiar={cambiar} />
          ) : (
            <section className={`${cardClass} mt-4 max-w-xl space-y-5 p-5`}>
              <p className="text-mute-ink">
                Para algo que no está en el stock o para cargar un total rápido. No descuenta stock.
              </p>
              <Field id="libre-monto" label="Valor de la venta">
                <MoneyInput id="libre-monto" value={libre.monto} onChange={(v) => setLibre({ ...libre, monto: v })} />
              </Field>
              <Field id="libre-concepto" label="Concepto" hint="Qué se vendió. Por ejemplo: envoltorio de regalo.">
                <input
                  id="libre-concepto"
                  maxLength={120}
                  value={libre.concepto}
                  onChange={(e) => setLibre({ ...libre, concepto: e.target.value })}
                  className={inputClass}
                />
              </Field>
            </section>
          )}

          {/* Barra de la canasta, fija abajo como en Treinta */}
          <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 border-t border-ink-3 bg-ink px-5 py-3 text-paper lg:bottom-0 lg:left-60">
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 lg:px-5">
              <p className="flex min-w-0 items-center gap-3" aria-live="polite">
                <ShoppingBasket size={22} strokeWidth={1.6} className="shrink-0 text-gold" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block text-sm text-mute">
                    {tipo === 'libre' ? 'Venta libre' : unidades === 1 ? '1 producto' : `${unidades} productos`}
                  </span>
                  <span className="price block text-[1.5rem] leading-tight text-gold">{money(subtotal)}</span>
                </span>
              </p>
              <Button variant="gold" onClick={continuar} disabled={!items.length && tipo === 'productos'}>
                Continuar
              </Button>
            </div>
            {error && (
              <p role="alert" className="mx-auto mt-2 max-w-5xl text-sm text-danger-bright lg:px-5">
                {error}
              </p>
            )}
          </div>
        </div>
      )}

      {paso === 'detalle' && (
        <form
          onSubmit={crear}
          noValidate
          className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start"
        >
          <div className="min-w-0 space-y-4">
            <button
              type="button"
              onClick={() => setPaso('elegir')}
              className="inline-flex min-h-11 items-center gap-2 text-[0.8125rem] font-semibold uppercase tracking-[0.12em] text-mute-ink hover:text-ink"
            >
              <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
              {tipo === 'libre' ? 'Cambiar valor' : 'Agregar más productos'}
            </button>

            <Canasta
              items={items}
              libre={tipo === 'libre'}
              local={nombreLocal(local)}
              onCantidad={(index, cantidad) =>
                setCanasta((prev) =>
                  cantidad <= 0
                    ? prev.filter((_, n) => n !== index)
                    : prev.map((i, n) => (n === index ? { ...i, cantidad } : i)),
                )
              }
              onPrecio={(index, precio) =>
                setCanasta((prev) => prev.map((i, n) => (n === index ? { ...i, precio } : i)))
              }
            />

            <section className={`${cardClass} space-y-5 p-5`}>
              {FIADOS_ACTIVOS && (
                <div>
                  <p className="text-[0.9375rem] font-semibold">¿Cómo se pagó?</p>
                  <div className="mt-2">
                    <Chips
                      label="Estado del pago"
                      value={detalle.estado}
                      onChange={setD('estado')}
                      options={[
                        { value: 'pagada', label: 'Pagada' },
                        { value: 'fiada', label: 'Fiada (queda debiendo)' },
                      ]}
                    />
                  </div>
                </div>
              )}
              {!fiada && !detalle.mixto && (
                <div>
                  <p className="text-[0.9375rem] font-semibold">Medio de pago</p>
                  <div className="mt-2">
                    <Chips
                      label="Medio de pago"
                      value={detalle.medioId}
                      onChange={setD('medioId')}
                      options={medios.map((m) => ({ value: m.id, label: m.nombre }))}
                    />
                  </div>
                </div>
              )}
              {!fiada && medios.length > 1 && (
                <PagoMixto detalle={detalle} setDetalle={setDetalle} medios={medios} total={total} pagado={pagado} />
              )}
              {fiada && (
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field id="entrega" label="¿Dejó algo ahora?" optional hint="Lo que paga hoy. El resto queda fiado.">
                    <MoneyInput id="entrega" value={detalle.entrega} onChange={setD('entrega')} />
                  </Field>
                  {Number(detalle.entrega) > 0 && (
                    <Field id="entrega-medio" label="Con qué pagó">
                      <select
                        id="entrega-medio"
                        value={detalle.entregaMedioId}
                        onChange={(e) => setD('entregaMedioId')(e.target.value)}
                        className={selectClass}
                      >
                        {medios.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.nombre}
                          </option>
                        ))}
                      </select>
                    </Field>
                  )}
                </div>
              )}
              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="cliente" label="Cliente" optional={!fiada} hint={fiada ? 'A quién le fiaste.' : undefined}>
                  <input
                    id="cliente"
                    maxLength={80}
                    autoComplete="off"
                    list="clientes-guardados"
                    value={detalle.cliente}
                    onChange={(e) => {
                      const nombre = e.target.value
                      // Si elige un cliente guardado, se completa su celular.
                      const c = (clientes ?? []).find((x) => x.nombre.toLowerCase() === nombre.trim().toLowerCase())
                      setDetalle((prev) => ({
                        ...prev,
                        cliente: nombre,
                        telefono: c?.telefono && !prev.telefono ? c.telefono : prev.telefono,
                      }))
                    }}
                    className={inputClass}
                  />
                  <datalist id="clientes-guardados">
                    {(clientes ?? []).map((c) => (
                      <option key={c.id} value={c.nombre} />
                    ))}
                  </datalist>
                </Field>
                <Field id="telefono" label="Celular del cliente" optional hint="Para mandarle el comprobante.">
                  <input
                    id="telefono"
                    type="tel"
                    inputMode="tel"
                    maxLength={30}
                    autoComplete="off"
                    value={detalle.telefono}
                    onChange={(e) => setD('telefono')(e.target.value)}
                    className={inputClass}
                  />
                </Field>
                <Field id="fecha" label="Fecha">
                  <input
                    id="fecha"
                    type="date"
                    max={today()}
                    value={detalle.fecha}
                    onChange={(e) => setD('fecha')(e.target.value)}
                    className={inputClass}
                  />
                </Field>
                <Field id="descuento" label="Descuento" optional>
                  <MoneyInput id="descuento" value={detalle.descuento} onChange={setD('descuento')} />
                </Field>
                <div className="sm:col-span-2">
                  <Field id="nota" label="Nota" optional>
                    <input
                      id="nota"
                      maxLength={200}
                      value={detalle.nota}
                      onChange={(e) => setD('nota')(e.target.value)}
                      className={inputClass}
                    />
                  </Field>
                </div>
              </div>
            </section>
          </div>

          <Resumen
            pagos={pagos}
            medios={medios}
            subtotal={subtotal}
            total={total}
            descuento={Number(detalle.descuento) || 0}
            fiada={fiada}
            medio={medio}
            items={items}
            productos={productos}
            error={error}
            saving={saving}
          />
        </form>
      )}
    </>
  )
}

/** Grilla de productos: se tocan para sumarlos a la canasta; con − y + se cambia la cantidad. */
function Grilla({ productos, cargando, cantidadDe, cambiar }) {
  const [query, setQuery] = useState('')
  const [categoria, setCategoria] = useState('')
  const categorias = [...new Set(productos.map((p) => p.categoria).filter(Boolean))].sort()
  const lista = productos.filter((p) => {
    const q = normalize(query.trim())
    return (
      (!categoria || p.categoria === categoria) &&
      (!q || normalize(p.nombre).includes(q) || normalize(p.codigo) === q || normalize(p.presentacion).includes(q))
    )
  })

  return (
    <>
      <div className="relative mt-4">
        <Search
          size={18}
          strokeWidth={1.8}
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mute-ink"
          aria-hidden="true"
        />
        <input
          type="search"
          aria-label="Buscar producto"
          placeholder="Buscar por nombre o código"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && lista[0]) {
              e.preventDefault()
              cambiar(lista[0], 1)
              setQuery('')
            }
          }}
          className={`${inputClass} pl-10`}
        />
      </div>
      {categorias.length > 1 && (
        <div className="mt-3">
          <Chips
            label="Categoría"
            value={categoria}
            onChange={setCategoria}
            options={[{ value: '', label: 'Todas' }, ...categorias.map((c) => ({ value: c, label: c }))]}
          />
        </div>
      )}

      {cargando ? (
        <p className="mt-6 text-mute-ink">Cargando productos…</p>
      ) : lista.length === 0 ? (
        <p className="mt-6 text-mute-ink">
          {productos.length ? 'No hay productos con esa búsqueda.' : 'Todavía no hay productos cargados.'}
        </p>
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-label="Productos">
          {lista.map((p) => {
            const cant = cantidadDe(p.id)
            return (
              <li
                key={p.id}
                className={`relative flex flex-col rounded-md border bg-white/70 ${cant ? 'border-gold ring-2 ring-gold' : 'border-line'}`}
              >
                <button
                  type="button"
                  onClick={() => cambiar(p, 1)}
                  className="flex flex-1 flex-col items-stretch gap-2 p-3 text-left"
                >
                  <span className="sr-only">Agregar </span>
                  {p.foto ? (
                    <img
                      src={p.foto}
                      alt=""
                      loading="lazy"
                      className="aspect-[4/3] w-full rounded-[3px] bg-paper-2 object-cover"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="grid aspect-[4/3] place-items-center rounded-[3px] bg-ink font-display text-[2rem] uppercase text-gold"
                    >
                      {p.nombre.trim().charAt(0)}
                    </span>
                  )}
                  <span className="line-clamp-2 min-h-[2.5rem] text-[0.9375rem] font-semibold leading-tight">
                    {p.nombre}
                  </span>
                  {cant > 0 && <span className="sr-only">(en la canasta: {cant})</span>}
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold tabular-nums">{money(p.precio)}</span>
                    <span
                      className={`text-xs tabular-nums ${p.stock <= 0 ? 'font-semibold text-danger' : 'text-mute-ink'}`}
                    >
                      {p.stock <= 0 ? 'Sin stock' : `Stock ${p.stock}`}
                    </span>
                  </span>
                </button>
                {cant > 0 && (
                  <>
                    <span
                      aria-hidden="true"
                      className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-gold text-sm font-bold text-ink"
                    >
                      {cant}
                    </span>
                    <div
                      className="flex items-center justify-between border-t border-line px-1 py-1"
                      role="group"
                      aria-label={`Cantidad de ${p.nombre}`}
                    >
                      <button
                        type="button"
                        aria-label="Uno menos"
                        onClick={() => cambiar(p, -1)}
                        className="grid size-11 place-items-center rounded-full hover:bg-ink/5"
                      >
                        <Minus size={16} strokeWidth={2} />
                      </button>
                      <span className="font-semibold tabular-nums">{cant}</span>
                      <button
                        type="button"
                        aria-label="Uno más"
                        onClick={() => cambiar(p, 1)}
                        className="grid size-11 place-items-center rounded-full hover:bg-ink/5"
                      >
                        <Plus size={16} strokeWidth={2} />
                      </button>
                    </div>
                  </>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

/** Lo que se está vendiendo, con cantidad y precio editables (por si se hizo un precio especial). */
function Canasta({ items, libre, local, onCantidad, onPrecio }) {
  const sinStock = items.filter((i) => i.productoId && i.cantidad > (i.stock ?? 0))
  return (
    <section className={`${cardClass} p-5`} aria-labelledby="canasta">
      <h2 id="canasta" className="font-display text-[1.5rem]">
        {libre ? 'Venta libre' : 'Canasta'}
      </h2>
      <ul className="mt-2 divide-y divide-line">
        {items.map((item, index) => (
          <li key={item.productoId ?? index} className="flex flex-wrap items-center gap-3 py-3">
            <span className="min-w-0 flex-1 font-semibold">{item.nombre}</span>
            {libre ? (
              <span className="font-semibold tabular-nums">{money(item.precio)}</span>
            ) : (
              <>
                <span className="flex items-center gap-1" role="group" aria-label={`Cantidad de ${item.nombre}`}>
                  <button
                    type="button"
                    aria-label="Uno menos"
                    onClick={() => onCantidad(index, item.cantidad - 1)}
                    className="grid size-11 place-items-center rounded-full border border-ink/25"
                  >
                    {item.cantidad === 1 ? <Trash2 size={15} strokeWidth={1.8} /> : <Minus size={16} strokeWidth={2} />}
                  </button>
                  <span className="w-8 text-center font-semibold tabular-nums">{item.cantidad}</span>
                  <button
                    type="button"
                    aria-label="Uno más"
                    onClick={() => onCantidad(index, item.cantidad + 1)}
                    className="grid size-11 place-items-center rounded-full border border-ink/25"
                  >
                    <Plus size={16} strokeWidth={2} />
                  </button>
                </span>
                <span className="w-32">
                  <label htmlFor={`precio-${index}`} className="sr-only">
                    Precio de {item.nombre}
                  </label>
                  <MoneyInput id={`precio-${index}`} value={item.precio} onChange={(v) => onPrecio(index, v)} />
                </span>
              </>
            )}
          </li>
        ))}
      </ul>
      {sinStock.length > 0 && (
        <p className="mt-2 flex gap-2 text-sm text-danger">
          <TriangleAlert size={16} strokeWidth={2} className="mt-0.5 shrink-0" aria-hidden="true" />
          No alcanza el stock de {sinStock.map((i) => i.nombre).join(', ')} en {local}. La venta se guarda igual y el
          stock queda en negativo hasta que se corrija.
        </p>
      )}
    </section>
  )
}

/** Pagar con dos medios: el segundo completa lo que falta. */
function PagoMixto({ detalle, setDetalle, medios, total, pagado }) {
  const setPago = (index, campo, valor) =>
    setDetalle((prev) => ({
      ...prev,
      pagos: prev.pagos.map((x, n) => (n === index ? { ...x, [campo]: valor } : x)),
    }))
  const falta = total - pagado
  return (
    <div>
      <button
        type="button"
        aria-pressed={detalle.mixto}
        onClick={() => setDetalle((prev) => ({ ...prev, mixto: !prev.mixto }))}
        className="min-h-11 text-sm font-semibold underline underline-offset-4"
      >
        {detalle.mixto ? 'Pagar con un solo medio' : 'Pagó con dos medios (pago mixto)'}
      </button>
      {detalle.mixto && (
        <div className="mt-3 space-y-3">
          {detalle.pagos.map((x, n) => (
            <div key={n} className="grid grid-cols-[minmax(0,1fr)_9rem] gap-3">
              <div>
                <label htmlFor={`pago-medio-${n}`} className="sr-only">
                  Medio del pago {n + 1}
                </label>
                <select
                  id={`pago-medio-${n}`}
                  value={x.medioId}
                  onChange={(e) => setPago(n, 'medioId', e.target.value)}
                  className={selectClass}
                >
                  {medios.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor={`pago-monto-${n}`} className="sr-only">
                  Monto del pago {n + 1}
                </label>
                <MoneyInput id={`pago-monto-${n}`} value={x.monto} onChange={(v) => setPago(n, 'monto', v)} />
              </div>
            </div>
          ))}
          <p className={`text-sm ${falta === 0 ? 'text-ok' : 'text-danger'}`} aria-live="polite">
            {falta === 0
              ? 'Los pagos cubren el total.'
              : falta > 0
                ? `Falta ${money(falta)}.`
                : `Se pasa por ${money(-falta)}.`}{' '}
            {detalle.pagos[1].monto === '' && falta === 0 && 'El segundo pago se completa solo.'}
          </p>
        </div>
      )}
    </div>
  )
}

function Resumen({ pagos, medios, subtotal, total, descuento, fiada, medio, items, productos, error, saving }) {
  const { puede, inicio } = useApp()
  const costos = puede('ver_costos')
  const iva = inicio.ajustes.iva_comision
  const comision = !costos
    ? 0
    : pagos.length
      ? pagos.reduce(
          (s, x) =>
            s +
            descuentoMedio(
              x.monto,
              medios.find((m) => m.id === x.medioId),
              iva,
            ).total,
          0,
        )
      : fiada
        ? 0
        : descuentoMedio(total, medio, iva).total
  const costo = items.reduce(
    (s, i) => s + (productos.find((p) => p.id === i.productoId)?.costo ?? 0) * (Number(i.cantidad) || 0),
    0,
  )
  return (
    <aside className="rounded-md bg-ink p-5 text-paper lg:sticky lg:top-10" aria-label="Total de la venta">
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between">
          <dt className="text-mute">Subtotal</dt>
          <dd className="tabular-nums">{money(subtotal)}</dd>
        </div>
        {descuento > 0 && (
          <div className="flex justify-between">
            <dt className="text-mute">Descuento</dt>
            <dd className="tabular-nums">−{money(descuento)}</dd>
          </div>
        )}
        <div className="flex items-baseline justify-between border-t border-ink-3 pt-3">
          <dt className="font-semibold">Total</dt>
          <dd className="price text-[2.25rem] text-gold">{money(total)}</dd>
        </div>
        {fiada && (
          <p className="text-sm text-mute">
            {pagos.length
              ? `Deja ${money(pagos[0].monto)} y quedan fiados ${money(total - pagos[0].monto)}.`
              : 'Queda como fiado: se cobra después desde Fiados.'}
          </p>
        )}
        {costos && total > 0 && (
          <>
            {comision > 0 && (
              <div className="flex justify-between">
                <dt className="text-mute">Comisión {pagos.length ? 'de los medios' : medio?.nombre}</dt>
                <dd className="tabular-nums">−{money(comision)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-mute">Costo de la mercadería</dt>
              <dd className="tabular-nums">−{money(costo)}</dd>
            </div>
            <div className="flex justify-between font-semibold">
              <dt>Te queda</dt>
              <dd className={`tabular-nums ${total - comision - costo < 0 ? 'text-danger-bright' : ''}`}>
                {money(total - comision - costo)}
              </dd>
            </div>
          </>
        )}
      </dl>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" variant="gold" busy={saving} className="mt-5 w-full">
        Crear venta
      </Button>
    </aside>
  )
}

/** Venta guardada: comprobante por WhatsApp, como en Treinta. */
function Listo({ venta, onNueva }) {
  const { inicio, nombreLocal } = useApp()
  const d = venta.detalle
  const fiada = d.estado === 'fiada'
  const lineas = [
    `*${inicio.ajustes.negocio}* · ${nombreLocal(venta.local)}`,
    `Comprobante de venta N° ${venta.numero} · ${day(d.fecha)}`,
    d.cliente ? `Cliente: ${d.cliente}` : null,
    '',
    ...venta.items.map((i) => `${i.cantidad} × ${i.nombre}  ${money(i.cantidad * Number(i.precio))}`),
    Number(d.descuento) > 0 ? `Descuento  −${money(d.descuento)}` : null,
    `*Total: ${money(venta.total)}*`,
    fiada
      ? venta.pagado > 0
        ? `Entregó ${money(venta.pagado)} (${venta.entregaMedio}). Queda pendiente: ${money(venta.total - venta.pagado)}`
        : `Queda pendiente de pago: ${money(venta.total)}`
      : `Pagado con ${venta.medio}`,
    '',
    '¡Gracias por tu compra!',
  ].filter((l) => l !== null)
  const numero = whatsappNumero(d.telefono)
  const href = `https://wa.me/${numero}?text=${encodeURIComponent(lineas.join('\n'))}`

  return (
    <div className="mx-auto max-w-md pt-4 text-center">
      <span className="mx-auto grid size-20 place-items-center rounded-full bg-ok text-paper" aria-hidden="true">
        <Check size={40} strokeWidth={2.2} />
      </span>
      <h1 className="mt-5 text-[2.25rem]">¡Venta registrada!</h1>
      <p className="mt-2 text-mute-ink">
        Venta {venta.numero} · {fiada ? `fiada a ${d.cliente}` : `pagada con ${venta.medio}`}
      </p>
      <p className="price mt-3 text-[3rem] text-ink">{money(venta.total)}</p>
      <div className="mt-6 grid gap-3">
        <a href={href} target="_blank" rel="noreferrer" className="btn btn-gold w-full">
          <MessageCircle size={18} strokeWidth={2} aria-hidden="true" />
          {numero ? 'Mandar comprobante por WhatsApp' : 'Compartir comprobante por WhatsApp'}
        </a>
        <Button onClick={onNueva} className="w-full">
          <Plus size={18} strokeWidth={2} aria-hidden="true" />
          Nueva venta
        </Button>
        <Link to="/ventas" className="btn w-full border border-ink/30 text-ink hover:border-ink">
          Ver ventas
        </Link>
      </div>
    </div>
  )
}
