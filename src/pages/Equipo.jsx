import { useState } from 'react'
import { Check, Copy, MessageCircle, Minus, Pencil, RotateCcw, SlidersHorizontal, UserPlus } from 'lucide-react'
import { useApp, useData } from '../lib/app.jsx'
import { day } from '../lib/format.js'
import { PERMISOS, ROLES_INFO, permisosDe } from '../lib/permisos.js'
import { PERMISOS_EDITABLES, PERMISOS_POR_ROL } from '../../shared/permisos.js'
import {
  Button,
  Chips,
  ErrorText,
  Field,
  Modal,
  PageHeader,
  Switch,
  cardClass,
  inputClass,
  selectClass,
} from '../components/ui.jsx'
import Ayuda from '../components/Ayuda.jsx'

/**
 * Equipo: los usuarios del sistema y qué ve cada uno. Responde "¿cómo le creo un usuario al vendedor y qué le
 * queda oculto?": alta paso a paso, tarjetas por rol y la tabla completa de permisos. Además, el dueño puede
 * prender o apagar cada permiso a cada persona (editar usuario > Permisos).
 */
export default function Equipo() {
  const { usuario, sucursales } = useApp()
  const { data } = useData('usuarios')
  const [editar, setEditar] = useState(null)
  const [alta, setAlta] = useState(false)
  const usuarios = data ?? []
  const grupos = [
    { id: 'dueno', titulo: 'Dueños', lista: usuarios.filter((u) => u.rol === 'dueno') },
    ...sucursales.map((s) => ({
      id: s.id,
      titulo: s.nombre + (s.activo ? '' : ' (cerrado)'),
      lista: usuarios.filter((u) => u.rol !== 'dueno' && u.sucursal_id === s.id),
    })),
  ].filter((g) => g.lista.length)

  return (
    <>
      <PageHeader
        title="Equipo"
        action={
          <Button variant="gold" onClick={() => setAlta(true)} className="min-h-12 px-5">
            <UserPlus size={18} strokeWidth={1.8} aria-hidden="true" />
            <span className="hidden sm:inline">Agregar usuario</span>
            <span className="sm:hidden">Agregar</span>
          </Button>
        }
      >
        <p className="mt-2 max-w-prose text-mute-ink">
          Cada persona entra con su email y su contraseña. Lo que ve depende de su rol y del local donde trabaja, y
          podés ajustar los permisos de cada uno tocando el lápiz.
        </p>
      </PageHeader>

      <Ayuda id="equipo" guia="locales">
        Para que un vendedor empiece: tocá <strong>Agregar usuario</strong>, elegí <strong>Vendedor</strong> y su local,
        y al final mandale por WhatsApp el mensaje con la dirección, su email y su contraseña inicial. Para darle o
        quitarle algo a una persona (ver totales, contar stock, anular ventas…), tocá el lápiz y entrá en{' '}
        <strong>Permisos</strong>.
      </Ayuda>

      <section aria-labelledby="usuarios-t" className="space-y-4">
        <h2 id="usuarios-t" className="sr-only">
          Usuarios
        </h2>
        {grupos.map((g) => (
          <div key={g.id} className={`${cardClass} p-5`}>
            <h3 className="eyebrow text-gold-deep">{g.titulo}</h3>
            <ul className="mt-2 divide-y divide-line">
              {g.lista.map((u) => (
                <li key={u.id} className={`flex items-center gap-3 py-3 ${u.activo ? '' : 'apagado-fila'}`}>
                  <span
                    aria-hidden="true"
                    className="grid size-10 shrink-0 place-items-center rounded-full bg-ink font-display text-lg uppercase text-gold"
                  >
                    {u.nombre.trim().charAt(0)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">
                      {u.nombre}
                      {u.id === usuario.id && ' (vos)'}
                    </span>
                    <span className="block truncate text-sm text-mute-ink">
                      {ROLES_INFO[u.rol].nombre} · {u.email}
                      {!u.activo && ' · no puede ingresar'}
                    </span>
                    {u.personalizado && (
                      <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-gold/30 px-2 py-0.5 text-xs font-bold text-ink">
                        <SlidersHorizontal size={12} strokeWidth={2.2} aria-hidden="true" />
                        Permisos a medida
                      </span>
                    )}
                    <span className="block text-xs text-mute-ink">
                      {u.ultimo_ingreso ? `Último ingreso: ${day(u.ultimo_ingreso)}` : 'Todavía no ingresó'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditar({ ...u, password: '' })}
                    aria-label={`Editar ${u.nombre}`}
                    className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-ink/5"
                  >
                    <Pencil size={16} strokeWidth={1.8} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <Roles />
      <TablaPermisos />

      <AltaUsuario open={alta} onClose={() => setAlta(false)} />
      <EditarUsuario user={editar} onClose={() => setEditar(null)} />
    </>
  )
}

/** Una tarjeta por rol: qué puede y qué le queda oculto. */
function Roles() {
  return (
    <section aria-labelledby="roles-t" className="mt-8">
      <h2 id="roles-t" className="font-display text-[1.75rem]">
        Qué ve cada rol
      </h2>
      <p className="mt-1 max-w-prose text-sm text-mute-ink">
        Es lo que tiene cada persona al crearla. Después le podés cambiar cualquier permiso a alguien en particular.
      </p>
      <div className="mt-3 grid gap-4 lg:grid-cols-3">
        {['vendedor', 'encargado', 'dueno'].map((rol) => (
          <RolCard key={rol} rol={rol} />
        ))}
      </div>
    </section>
  )
}

/** Tarjeta de un rol. Con `efectivos` (los permisos reales de una persona) lista esos en vez de los del rol. */
export function RolCard({ rol, compacta = false, efectivos = null }) {
  const { puede, no } =
    efectivos && rol !== 'dueno'
      ? {
          puede: PERMISOS_EDITABLES.filter((p) => efectivos[p.key]).map((p) => p.nombre),
          no: PERMISOS_EDITABLES.filter((p) => !efectivos[p.key]).map((p) => p.nombre),
        }
      : permisosDe(rol)
  return (
    <article className={`${cardClass} p-5`} aria-labelledby={`rol-${rol}`}>
      <h3 id={`rol-${rol}`} className="font-display text-[1.5rem]">
        {ROLES_INFO[rol].nombre}
      </h3>
      <p className="mt-1 text-sm text-mute-ink">{ROLES_INFO[rol].resumen}</p>
      {!compacta && (
        <>
          <p className="mt-4 text-sm font-semibold">Puede</p>
          <ul className="mt-1 space-y-1 text-sm">
            {puede.map((p) => (
              <li key={p} className="flex gap-2">
                <Check size={16} strokeWidth={2.2} className="mt-0.5 shrink-0 text-ok" aria-hidden="true" />
                {p}
              </li>
            ))}
          </ul>
        </>
      )}
      {no.length > 0 && (
        <>
          <p className="mt-4 text-sm font-semibold">No ve ni puede</p>
          <ul className="mt-1 space-y-1 text-sm text-mute-ink">
            {no.map((p) => (
              <li key={p} className="flex gap-2">
                <Minus size={16} strokeWidth={2.2} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
                {p}
              </li>
            ))}
          </ul>
        </>
      )}
    </article>
  )
}

/** La tabla completa, para comparar los tres roles de un vistazo. */
function TablaPermisos() {
  const celda = (v) =>
    v === true ? (
      <span className="inline-flex items-center gap-1 text-ok">
        <Check size={16} strokeWidth={2.2} aria-hidden="true" />
        <span className="sr-only">Sí</span>
      </span>
    ) : v === false ? (
      <span className="inline-flex items-center gap-1 text-mute-ink">
        <Minus size={16} strokeWidth={2.2} aria-hidden="true" />
        <span className="sr-only">No</span>
      </span>
    ) : (
      <span className="text-xs">{v}</span>
    )
  return (
    <section aria-labelledby="tabla-t" className={`${cardClass} mt-6 p-5`}>
      <h2 id="tabla-t" className="font-display text-[1.5rem]">
        Todos los permisos (por defecto)
      </h2>
      <div
        className="mt-3 overflow-x-auto"
        tabIndex={0}
        role="region"
        aria-label="Tabla de permisos, se puede desplazar"
      >
        <table className="w-full min-w-[34rem] text-left text-sm">
          <thead className="text-mute-ink">
            <tr>
              <th scope="col" className="py-2 font-semibold">
                Qué
              </th>
              <th scope="col" className="w-28 font-semibold">
                Vendedor
              </th>
              <th scope="col" className="w-28 font-semibold">
                Encargado
              </th>
              <th scope="col" className="w-28 font-semibold">
                Dueño
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {PERMISOS.map(([que, dueno, encargado, vendedor]) => (
              <tr key={que}>
                <th scope="row" className="py-2 pr-3 font-normal">
                  {que}
                </th>
                <td>{celda(vendedor)}</td>
                <td>{celda(encargado)}</td>
                <td>{celda(dueno)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/** Contraseña inicial fácil de dictar: palabra + número. */
const PALABRAS = ['perfume', 'aroma', 'esencia', 'ambar', 'vainilla', 'cedro', 'jazmin', 'citrico', 'almizcle', 'rosa']
const generarClave = () => {
  const n = new Uint32Array(2)
  crypto.getRandomValues(n)
  return `${PALABRAS[n[0] % PALABRAS.length]}-${1000 + (n[1] % 9000)}`
}

/** Alta paso a paso: datos → rol → local → contraseña → mensaje para pasarle los datos. */
function AltaUsuario({ open, onClose }) {
  const { run, activas, inicio } = useApp()
  const vacio = { nombre: '', email: '', rol: 'vendedor', sucursal_id: activas[0]?.id ?? '', password: '' }
  const [v, setV] = useState(vacio)
  const [paso, setPaso] = useState(1)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const set = (f) => (value) => setV((prev) => ({ ...prev, [f]: value }))
  const close = () => {
    setV(vacio)
    setPaso(1)
    setError(null)
    setCopiado(false)
    onClose()
  }
  const local = activas.find((s) => s.id === v.sucursal_id)?.nombre
  const mensaje = [
    `Hola ${v.nombre.split(' ')[0]}! Ya tenés usuario en el sistema de ${inicio.ajustes.negocio}.`,
    `Entrá desde: ${window.location.origin}`,
    `Email: ${v.email.trim().toLowerCase()}`,
    `Contraseña: ${v.password}`,
    'Al entrar, cambiala en Ajustes > Mi contraseña.',
  ].join('\n')

  async function siguiente(event) {
    event.preventDefault()
    setError(null)
    if (paso === 1) {
      if (!v.nombre.trim()) return setError('Escribí el nombre.')
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) return setError('Revisá el email.')
      return setPaso(2)
    }
    if (paso === 2) {
      if (v.rol !== 'dueno' && !v.sucursal_id) return setError('Elegí el local donde trabaja.')
      if (!v.password) set('password')(generarClave())
      return setPaso(3)
    }
    if (paso === 3) {
      if (v.password.length < 8) return setError('La contraseña tiene que tener al menos 8 caracteres.')
      setBusy(true)
      const { ok } = await run('guardarUsuario', { usuario: { ...v, activo: true } }, 'Usuario creado')
      setBusy(false)
      if (ok) setPaso(4)
    }
  }

  const titulos = { 1: 'Nuevo usuario', 2: '¿Qué va a hacer?', 3: 'Contraseña inicial', 4: '¡Listo!' }
  return (
    <Modal open={open} title={titulos[paso]} onClose={close} wide>
      {paso < 4 && (
        <p className="-mt-2 mb-4 text-sm text-mute-ink" aria-live="polite">
          Paso {paso} de 3
        </p>
      )}
      {paso === 4 ? (
        <div className="space-y-4">
          <p>
            <strong>{v.nombre}</strong> ya puede entrar como {ROLES_INFO[v.rol].nombre.toLowerCase()}
            {v.rol !== 'dueno' && ` en ${local}`}. Pasale estos datos:
          </p>
          {v.rol !== 'dueno' && (
            <p className="text-sm text-mute-ink">
              Si querés darle o quitarle algo, tocá el lápiz al lado de su nombre y entrá en Permisos.
            </p>
          )}
          <pre className="whitespace-pre-wrap rounded-md bg-paper-2 p-4 font-sans text-sm">{mensaje}</pre>
          <div className="grid gap-3 sm:grid-cols-2">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`}
              target="_blank"
              rel="noreferrer"
              className="btn btn-gold w-full"
            >
              <MessageCircle size={18} strokeWidth={2} aria-hidden="true" />
              Mandar por WhatsApp
            </a>
            <Button
              variant="secondary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(mensaje)
                  setCopiado(true)
                } catch {
                  setCopiado(false)
                }
              }}
            >
              <Copy size={16} strokeWidth={1.8} aria-hidden="true" />
              {copiado ? 'Copiado' : 'Copiar'}
            </Button>
          </div>
          <Button onClick={close} className="w-full">
            Terminar
          </Button>
        </div>
      ) : (
        <form noValidate onSubmit={siguiente} className="space-y-5">
          {paso === 1 && (
            <>
              <Field id="alta-nombre" label="Nombre">
                <input
                  id="alta-nombre"
                  maxLength={60}
                  autoComplete="off"
                  value={v.nombre}
                  onChange={(e) => set('nombre')(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field id="alta-email" label="Email" hint="Con este email va a entrar. Puede ser su Gmail.">
                <input
                  id="alta-email"
                  type="email"
                  inputMode="email"
                  autoCapitalize="none"
                  autoComplete="off"
                  value={v.email}
                  onChange={(e) => set('email')(e.target.value)}
                  className={inputClass}
                />
              </Field>
            </>
          )}
          {paso === 2 && (
            <>
              <div role="radiogroup" aria-label="Rol" className="grid gap-3 lg:grid-cols-3">
                {['vendedor', 'encargado', 'dueno'].map((rol) => (
                  <button
                    key={rol}
                    type="button"
                    role="radio"
                    aria-checked={v.rol === rol}
                    onClick={() => set('rol')(rol)}
                    className={`rounded-md border p-4 text-left ${v.rol === rol ? 'border-ink ring-2 ring-ink' : 'border-line hover:border-ink/50'}`}
                  >
                    <span className="block font-semibold">{ROLES_INFO[rol].nombre}</span>
                    <span className="mt-1 block text-sm text-mute-ink">{ROLES_INFO[rol].resumen}</span>
                  </button>
                ))}
              </div>
              {v.rol !== 'dueno' && (
                <Field id="alta-local" label="Trabaja en">
                  <select
                    id="alta-local"
                    value={v.sucursal_id}
                    onChange={(e) => set('sucursal_id')(e.target.value)}
                    className={selectClass}
                  >
                    {activas.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nombre}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              <RolCard rol={v.rol} compacta={v.rol !== 'dueno'} />
            </>
          )}
          {paso === 3 && (
            <>
              <Field
                id="alta-pass"
                label="Contraseña inicial"
                hint="Te proponemos una fácil de dictar. La puede cambiar después en Ajustes."
              >
                <input
                  id="alta-pass"
                  type="text"
                  autoComplete="new-password"
                  spellCheck={false}
                  value={v.password}
                  onChange={(e) => set('password')(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <button
                type="button"
                onClick={() => set('password')(generarClave())}
                className="min-h-11 text-sm font-semibold underline underline-offset-4"
              >
                Proponer otra
              </button>
            </>
          )}
          <ErrorText>{error}</ErrorText>
          <div className="flex gap-3">
            {paso > 1 && (
              <Button variant="secondary" onClick={() => setPaso(paso - 1)} className="flex-1">
                Atrás
              </Button>
            )}
            <Button type="submit" busy={busy} className="flex-1">
              {paso === 3 ? 'Crear usuario' : 'Siguiente'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}

function EditarUsuario({ user, onClose }) {
  const { run, usuario, activas } = useApp()
  const [values, setValues] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const v = values ?? user
  const set = (f) => (value) => setValues({ ...v, [f]: value })
  // Al cambiar el rol, los permisos vuelven a los de ese rol (después se pueden ajustar).
  const setRol = (rol) => setValues({ ...v, rol, puede: { ...PERMISOS_POR_ROL[rol] } })
  const yo = v?.id === usuario.id
  const close = () => {
    setValues(null)
    setError(null)
    onClose()
  }
  return (
    <Modal open={Boolean(user)} title="Editar usuario" onClose={close} wide>
      {v && (
        <form
          noValidate
          className="space-y-5"
          onSubmit={async (e) => {
            e.preventDefault()
            if (v.rol !== 'dueno' && !v.sucursal_id) return setError('Elegí el local donde trabaja.')
            if (v.password && v.password.length < 8)
              return setError('La contraseña nueva tiene que tener al menos 8 caracteres.')
            setBusy(true)
            const { ok } = await run(
              'guardarUsuario',
              { usuario: { ...v, password: v.password || undefined } },
              'Usuario guardado',
            )
            setBusy(false)
            if (ok) close()
          }}
        >
          <Field id="u-nombre" label="Nombre">
            <input
              id="u-nombre"
              maxLength={60}
              value={v.nombre}
              onChange={(e) => set('nombre')(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field id="u-email" label="Email">
            <input
              id="u-email"
              type="email"
              autoCapitalize="none"
              value={v.email}
              onChange={(e) => set('email')(e.target.value)}
              className={inputClass}
            />
          </Field>
          {!yo && (
            <div>
              <p className="text-[0.9375rem] font-semibold">Rol</p>
              <div className="mt-2">
                <Chips
                  label="Rol"
                  value={v.rol}
                  onChange={setRol}
                  options={[
                    { value: 'vendedor', label: 'Vendedor' },
                    { value: 'encargado', label: 'Encargado' },
                    { value: 'dueno', label: 'Dueño' },
                  ]}
                />
              </div>
              <p className="mt-2 text-sm text-mute-ink">{ROLES_INFO[v.rol].resumen}</p>
            </div>
          )}
          {v.rol !== 'dueno' && (
            <Field id="u-local" label="Trabaja en">
              <select
                id="u-local"
                value={v.sucursal_id ?? ''}
                onChange={(e) => set('sucursal_id')(e.target.value)}
                className={selectClass}
              >
                <option value="">Elegí el local</option>
                {activas.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nombre}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field
            id="u-pass"
            label="Contraseña nueva"
            optional
            hint="Solo si se la olvidó. Al cambiarla (o el rol o el local) se le cierra la sesión."
          >
            <input
              id="u-pass"
              type="text"
              autoComplete="new-password"
              value={v.password}
              onChange={(e) => set('password')(e.target.value)}
              className={inputClass}
            />
          </Field>
          {v.rol !== 'dueno' && (
            <PermisosEditor
              rol={v.rol}
              puede={v.puede ?? PERMISOS_POR_ROL[v.rol]}
              onChange={(puede) => setValues({ ...v, puede })}
            />
          )}
          {!yo && (
            <Switch
              checked={v.activo}
              onChange={set('activo')}
              label="Puede ingresar (apagalo si deja de trabajar; sus ventas quedan)"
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

/**
 * Permisos de una persona: arrancan como los de su rol y el dueño prende o apaga cada uno. Se guardan solo las
 * diferencias con el rol (ver shared/permisos.js); el servidor los aplica en cuanto se guarda.
 */
function PermisosEditor({ rol, puede, onChange }) {
  const base = PERMISOS_POR_ROL[rol]
  const cambiados = PERMISOS_EDITABLES.filter((p) => Boolean(puede[p.key]) !== base[p.key]).length
  const grupos = [...new Set(PERMISOS_EDITABLES.map((p) => p.grupo))]
  return (
    <fieldset className="rounded-md border border-line p-4">
      <legend className="px-1 text-[0.9375rem] font-semibold">Permisos</legend>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-mute-ink" aria-live="polite">
          {cambiados === 0
            ? `Tiene los de ${ROLES_INFO[rol].nombre.toLowerCase()}.`
            : `${cambiados === 1 ? '1 cambio' : `${cambiados} cambios`} sobre los de ${ROLES_INFO[rol].nombre.toLowerCase()}.`}
        </p>
        {cambiados > 0 && (
          <button
            type="button"
            onClick={() => onChange({ ...base })}
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold underline underline-offset-4"
          >
            <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
            Volver a los del rol
          </button>
        )}
      </div>
      {grupos.map((grupo) => (
        <div key={grupo} className="mt-3">
          <p className="eyebrow text-gold-deep">{grupo}</p>
          <ul className="mt-1 divide-y divide-line">
            {PERMISOS_EDITABLES.filter((p) => p.grupo === grupo).map((p) => {
              const on = Boolean(puede[p.key])
              return (
                <li key={p.key} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <span className="block text-[0.9375rem] font-semibold">
                      {p.nombre}
                      {on !== base[p.key] && (
                        <span className="ml-2 rounded-full bg-gold/30 px-2 py-0.5 text-xs font-bold">cambiado</span>
                      )}
                    </span>
                    <span className="block text-sm text-mute-ink">{p.detalle}</span>
                  </span>
                  <Switch
                    compact
                    checked={on}
                    onChange={(valor) => onChange({ ...puede, [p.key]: valor })}
                    label={p.nombre}
                  />
                </li>
              )
            })}
          </ul>
        </div>
      ))}
      <p className="mt-3 text-sm text-mute-ink">
        Siempre trabaja solo en su local. Crear usuarios, locales, medios de pago y gastos fijos queda para el dueño.
      </p>
    </fieldset>
  )
}
