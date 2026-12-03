import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Pencil, Plus, UserCog } from 'lucide-react'
import { ROLES, useApp } from '../lib/app.jsx'
import { CUENTAS, decimal } from '../lib/format.js'
import {
  Button,
  ErrorText,
  Field,
  Modal,
  MoneyInput,
  NumberInput,
  PageHeader,
  PercentInput,
  Switch,
  cardClass,
  inputClass,
  selectClass,
} from '../components/ui.jsx'
import { RolCard } from './Equipo.jsx'

export default function Ajustes() {
  const { dueno, usuario, inicio, logout } = useApp()
  return (
    <>
      <PageHeader title="Ajustes" />
      {dueno && <Negocio />}
      {dueno && <Locales />}
      {dueno && <Medios />}
      {dueno && (
        <Link to="/equipo" className={`${cardClass} mt-4 flex items-center gap-4 p-5 hover:border-ink/40`}>
          <UserCog size={28} strokeWidth={1.5} className="shrink-0 text-gold-deep" aria-hidden="true" />
          <span>
            <span className="block font-display text-[1.5rem]">Usuarios y permisos</span>
            <span className="text-sm text-mute-ink">
              Crear usuarios para los vendedores y ver qué ve y qué no ve cada uno. Está en Equipo.
            </span>
          </span>
        </Link>
      )}
      {!dueno && (
        <section aria-label="Tu usuario" className="mt-4">
          <p className="eyebrow mb-2 text-gold-deep">Tu usuario</p>
          <RolCard rol={usuario.rol} efectivos={inicio?.usuario?.puede} />
          <p className="mt-2 text-sm text-mute-ink">
            Si necesitás algo más, pedíselo al dueño: lo cambia desde Equipo.
          </p>
        </section>
      )}
      <Contrasena />
      <section className={`${cardClass} mt-4 p-5`}>
        <h2 className="font-display text-[1.5rem]">Sesión</h2>
        <p className="mt-1 text-mute-ink">
          {usuario.nombre} · {usuario.email} · {ROLES[usuario.rol]}
        </p>
        <Button variant="secondary" onClick={logout} className="mt-4">
          Cerrar sesión
        </Button>
      </section>
    </>
  )
}

function Negocio() {
  const { inicio, run } = useApp()
  const [v, setV] = useState(inicio.ajustes)
  const [busy, setBusy] = useState(false)
  return (
    <form
      noValidate
      className={`${cardClass} space-y-5 p-5`}
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        await run(
          'guardarAjustes',
          {
            ajustes: {
              ...v,
              iva_comision: Number(v.iva_comision) || 0,
              redondeo: Number(v.redondeo) || 0,
              sueldo_dueno: Number(v.sueldo_dueno) || 0,
            },
          },
          'Ajustes guardados',
        )
        setBusy(false)
      }}
    >
      <h2 className="font-display text-[1.5rem]">Negocio</h2>
      <Field id="negocio" label="Nombre">
        <input
          id="negocio"
          maxLength={80}
          value={v.negocio}
          onChange={(e) => setV({ ...v, negocio: e.target.value })}
          className={inputClass}
        />
      </Field>
      <div className="grid gap-5 sm:grid-cols-3">
        <Field id="sueldo" label="Tu sueldo por mes" hint="Se suma a los gastos fijos en el punto de equilibrio.">
          <MoneyInput id="sueldo" value={v.sueldo_dueno} onChange={(n) => setV({ ...v, sueldo_dueno: n })} />
        </Field>
        <Field id="iva" label="IVA sobre comisiones" hint="Hoy es 21 %.">
          <PercentInput id="iva" value={v.iva_comision} onChange={(n) => setV({ ...v, iva_comision: n })} />
        </Field>
        <Field id="redondeo" label="Redondear precios a" hint="La calculadora sube al múltiplo de este valor.">
          <NumberInput id="redondeo" value={v.redondeo} onChange={(n) => setV({ ...v, redondeo: n })} />
        </Field>
      </div>
      <Button type="submit" busy={busy}>
        Guardar
      </Button>
    </form>
  )
}

function Medios() {
  const { inicio } = useApp()
  const [editar, setEditar] = useState(null)
  return (
    <section className={`${cardClass} mt-4 p-5`} aria-labelledby="medios">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="medios" className="font-display text-[1.5rem]">
            Medios de pago
          </h2>
          <p className="text-sm text-mute-ink">La comisión se descuenta de cada venta y entra el neto a la cuenta.</p>
        </div>
        <Button
          variant="secondary"
          onClick={() =>
            setEditar({
              nombre: '',
              cuenta: 'banco',
              comision_pct: '',
              retencion_pct: '',
              aplica_iva: true,
              activo: true,
            })
          }
          className="min-h-11 px-4"
        >
          <Plus size={16} strokeWidth={2} aria-hidden="true" />
          Agregar
        </Button>
      </div>
      <ul className="mt-3 divide-y divide-line">
        {inicio.medios.map((m) => (
          <li key={m.id} className={`flex items-center gap-3 py-2.5 ${m.activo ? '' : 'apagado-fila'}`}>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{m.nombre}</span>
              <span className="text-sm text-mute-ink">
                Entra a {CUENTAS[m.cuenta]} ·{' '}
                {Number(m.comision_pct)
                  ? `${decimal(m.comision_pct)} %${m.aplica_iva ? ' + IVA' : ''}`
                  : 'sin comisión'}
                {Number(m.retencion_pct) > 0 && ` · retención ${decimal(m.retencion_pct)} %`}
                {!m.activo && ' · pausado'}
              </span>
            </span>
            <button
              type="button"
              onClick={() => setEditar(m)}
              aria-label={`Editar ${m.nombre}`}
              className="grid size-11 place-items-center rounded-full hover:bg-ink/5"
            >
              <Pencil size={16} strokeWidth={1.8} />
            </button>
          </li>
        ))}
      </ul>
      <MedioForm medio={editar} onClose={() => setEditar(null)} />
    </section>
  )
}

function MedioForm({ medio, onClose }) {
  const { run } = useApp()
  const [values, setValues] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const v = values ?? medio
  const set = (f) => (value) => setValues({ ...v, [f]: value })
  const close = () => {
    setValues(null)
    setError(null)
    onClose()
  }
  return (
    <Modal open={Boolean(medio)} title={medio?.id ? 'Editar medio de pago' : 'Nuevo medio de pago'} onClose={close}>
      {v && (
        <form
          noValidate
          className="space-y-5"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!String(v.nombre).trim()) return setError('Escribí el nombre.')
            setBusy(true)
            const { ok } = await run(
              'guardarMedio',
              {
                medio: { ...v, comision_pct: Number(v.comision_pct) || 0, retencion_pct: Number(v.retencion_pct) || 0 },
              },
              'Medio de pago guardado',
            )
            setBusy(false)
            if (ok) close()
          }}
        >
          <Field id="m-nombre" label="Nombre" hint="Por ejemplo: Crédito en 3 cuotas.">
            <input
              id="m-nombre"
              maxLength={60}
              value={v.nombre}
              onChange={(e) => set('nombre')(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field id="m-cuenta" label="La plata entra a">
            <select
              id="m-cuenta"
              value={v.cuenta}
              onChange={(e) => set('cuenta')(e.target.value)}
              className={selectClass}
            >
              {Object.entries(CUENTAS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="m-com" label="Comisión">
              <PercentInput id="m-com" value={v.comision_pct} onChange={set('comision_pct')} />
            </Field>
            <Field id="m-ret" label="Retenciones" optional>
              <PercentInput id="m-ret" value={v.retencion_pct} onChange={set('retencion_pct')} />
            </Field>
          </div>
          <Switch checked={v.aplica_iva} onChange={set('aplica_iva')} label="Cobra IVA sobre la comisión" />
          {v.id && <Switch checked={v.activo} onChange={set('activo')} label="Disponible para vender" />}
          <ErrorText>{error}</ErrorText>
          <Button type="submit" busy={busy} className="w-full">
            Guardar
          </Button>
        </form>
      )}
    </Modal>
  )
}

function Locales() {
  const { sucursales } = useApp()
  const [editar, setEditar] = useState(null)
  return (
    <section className={`${cardClass} mt-4 p-5`} aria-labelledby="locales">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="locales" className="font-display text-[1.5rem]">
            Locales
          </h2>
          <p className="text-sm text-mute-ink">Cada local tiene su stock, su caja y sus gastos fijos.</p>
        </div>
        <Button
          variant="secondary"
          onClick={() => setEditar({ nombre: '', direccion: '', activo: true })}
          className="min-h-11 px-4"
        >
          <Plus size={16} strokeWidth={2} aria-hidden="true" />
          Agregar
        </Button>
      </div>
      <ul className="mt-3 divide-y divide-line">
        {sucursales.map((l) => (
          <li key={l.id} className={`flex items-center gap-3 py-2.5 ${l.activo ? '' : 'apagado-fila'}`}>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{l.nombre}</span>
              <span className="text-sm text-mute-ink">
                {l.direccion || 'Sin dirección'}
                {!l.activo && ' · cerrado'}
              </span>
            </span>
            <button
              type="button"
              onClick={() => setEditar(l)}
              aria-label={`Editar ${l.nombre}`}
              className="grid size-11 place-items-center rounded-full hover:bg-ink/5"
            >
              <Pencil size={16} strokeWidth={1.8} />
            </button>
          </li>
        ))}
      </ul>
      <LocalForm local={editar} onClose={() => setEditar(null)} />
    </section>
  )
}

function LocalForm({ local, onClose }) {
  const { run } = useApp()
  const [values, setValues] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const v = values ?? local
  const set = (f) => (value) => setValues({ ...v, [f]: value })
  const close = () => {
    setValues(null)
    setError(null)
    onClose()
  }
  return (
    <Modal open={Boolean(local)} title={local?.id ? 'Editar local' : 'Nuevo local'} onClose={close}>
      {v && (
        <form
          noValidate
          className="space-y-5"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!String(v.nombre).trim()) return setError('Escribí el nombre del local.')
            setBusy(true)
            const { ok } = await run('guardarSucursal', { sucursal: v }, 'Local guardado')
            setBusy(false)
            if (ok) close()
          }}
        >
          <Field id="l-nombre" label="Nombre" hint="Corto: es lo que se ve en el selector de local.">
            <input
              id="l-nombre"
              maxLength={40}
              value={v.nombre}
              onChange={(e) => set('nombre')(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field id="l-direccion" label="Dirección" optional>
            <input
              id="l-direccion"
              maxLength={120}
              value={v.direccion}
              onChange={(e) => set('direccion')(e.target.value)}
              className={inputClass}
            />
          </Field>
          {v.id && (
            <Switch
              checked={v.activo}
              onChange={set('activo')}
              label="Abierto (si lo cerrás, no se puede vender ni mandar mercadería ahí; el historial queda)"
            />
          )}
          <ErrorText>{error}</ErrorText>
          <Button type="submit" busy={busy} className="w-full">
            Guardar
          </Button>
        </form>
      )}
    </Modal>
  )
}

function Contrasena() {
  const { notify, run } = useApp()
  const [v, setV] = useState({ actual: '', nueva: '', repetir: '' })
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const input = (f, label, autoComplete) => (
    <Field id={`pw-${f}`} label={label}>
      <input
        id={`pw-${f}`}
        type="password"
        autoComplete={autoComplete}
        value={v[f]}
        onChange={(e) => setV({ ...v, [f]: e.target.value })}
        className={inputClass}
      />
    </Field>
  )
  return (
    <form
      noValidate
      className={`${cardClass} mt-4 space-y-5 p-5`}
      onSubmit={async (e) => {
        e.preventDefault()
        setError(null)
        if (v.nueva.length < 8) return setError('La contraseña nueva tiene que tener al menos 8 caracteres.')
        if (v.nueva !== v.repetir) return setError('Las dos contraseñas nuevas no coinciden.')
        setBusy(true)
        const { ok, error: err } = await run('cambiarContrasena', { actual: v.actual, nueva: v.nueva })
        setBusy(false)
        if (ok) {
          setV({ actual: '', nueva: '', repetir: '' })
          notify('Contraseña cambiada')
        } else setError(err.message)
      }}
    >
      <h2 className="font-display text-[1.5rem]">Mi contraseña</h2>
      {input('actual', 'Contraseña actual', 'current-password')}
      <div className="grid gap-5 sm:grid-cols-2">
        {input('nueva', 'Nueva', 'new-password')}
        {input('repetir', 'Repetila', 'new-password')}
      </div>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" busy={busy} variant="secondary">
        Cambiar contraseña
      </Button>
    </form>
  )
}
