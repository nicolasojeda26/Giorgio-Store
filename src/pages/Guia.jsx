import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Lightbulb } from 'lucide-react'
import { useApp } from '../lib/app.jsx'
import { money, percent } from '../lib/format.js'
import { calcularPrecio, descuentoMedio, puntoEquilibrio, simularMes } from '../../shared/finanzas.js'
import { PageHeader, cardClass } from '../components/ui.jsx'
import { RolCard } from './Equipo.jsx'
import { FIADOS_ACTIVOS } from '../lib/config.js'

/*
 * Guía de uso. Cada rol ve solo lo que puede hacer. Los ejemplos con números se calculan con las mismas
 * funciones que usa el sistema, así que siempre coinciden con lo que muestran las pantallas.
 */

// Ejemplos (los números salen de shared/finanzas.js).
const MP = { comision_pct: 6.29, retencion_pct: 0, aplica_iva: true }
const ejMedio = descuentoMedio(30000, MP)
const ejPrecio = calcularPrecio({
  costos: [
    { nombre: 'Perfume', monto: 14000 },
    { nombre: 'Bolsa y moño', monto: 500 },
  ],
  medioPago: 6.29,
  ivaComision: 21,
  ganancia: { modo: 'porcentaje', valor: 100 },
  redondeo: 500,
})
const ejEquilibrio = puntoEquilibrio({ fijos: 900000, margenContribucion: 0.45, gananciaPorUnidad: 13500 })
const ejMes = simularMes({
  productos: [
    { nombre: 'Perfume 100 ml', ganancia: 13500, ventas: 40 },
    { nombre: 'Árabe 50 ml', ganancia: 8000, ventas: 30 },
  ],
  gastosFijos: 600000,
  sueldo: 500000,
})

// Quién ve cada sección: rol 'dueno' (solo el dueño) o permiso (alcanza con uno). Sin nada, todos.
const SECCIONES = [
  { id: 'empezar', titulo: 'Para empezar', rol: 'dueno', Contenido: Empezar },
  { id: 'locales', titulo: 'Locales, usuarios y permisos', Contenido: Locales },
  { id: 'balance', titulo: 'El Inicio y el balance', Contenido: Balance },
  { id: 'vender', titulo: 'Registrar una venta', Contenido: Vender },
  { id: 'fiados', titulo: 'Ventas fiadas', Contenido: Fiados },
  { id: 'clientes', titulo: 'Clientes', Contenido: Clientes },
  { id: 'turno', titulo: 'Abrir y cerrar la caja', permiso: ['arqueo', 'ver_caja'], Contenido: Turno },
  { id: 'stock', titulo: 'Stock', Contenido: Stock },
  { id: 'traspasos', titulo: 'Traspasos entre locales', permiso: ['traspasos'], Contenido: Traspasos },
  { id: 'compras', titulo: 'Compras y deudas', permiso: ['compras'], Contenido: Compras },
  { id: 'caja', titulo: 'Caja', permiso: ['gastos', 'ver_caja'], Contenido: Caja },
  { id: 'finanzas', titulo: 'Finanzas', permiso: ['finanzas'], Contenido: Finanzas },
  { id: 'calculadoras', titulo: 'Calculadoras', permiso: ['finanzas'], Contenido: Calculadoras },
  { id: 'ajustes', titulo: 'Medios de pago y ajustes', rol: 'dueno', Contenido: Ajustes },
  { id: 'preguntas', titulo: 'Preguntas frecuentes', Contenido: Preguntas },
]

export default function Guia() {
  const { dueno, puede } = useApp()
  const visibles = SECCIONES.filter(
    (s) => (FIADOS_ACTIVOS || s.id !== 'fiados') && (s.rol === 'dueno' ? dueno : !s.permiso || puede(...s.permiso)),
  )
  // Los links "Ver en la guía" de cada pantalla llegan con #tema: se baja hasta ese tema.
  const { hash } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [hash])

  return (
    <>
      <PageHeader title="Guía">
        <p className="mt-2 max-w-prose text-mute-ink">
          Cómo se usa el sistema, paso a paso.{' '}
          {dueno ? 'Como dueño ves todo.' : 'Acá está lo que podés hacer con tu usuario.'}
        </p>
      </PageHeader>

      <nav aria-label="Temas de la guía" className={`${cardClass} p-5`}>
        <p className="eyebrow text-gold-deep">Temas</p>
        <ol className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-2">
          {visibles.map((s, n) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className="flex min-h-11 items-center gap-3 font-semibold underline-offset-4 hover:underline"
              >
                <span className="w-6 text-right tabular-nums text-mute-ink">{n + 1}.</span>
                {s.titulo}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      {visibles.map(({ id, titulo, Contenido }, n) => (
        <section
          key={id}
          id={id}
          aria-labelledby={`${id}-t`}
          className={`${cardClass} guia mt-4 scroll-mt-20 p-5 md:p-7 lg:scroll-mt-8`}
        >
          <h2 id={`${id}-t`} className="font-display text-[1.75rem] leading-tight">
            <span className="mr-2 text-gold-deep">{n + 1}.</span>
            {titulo}
          </h2>
          <div className="mt-3 max-w-prose space-y-3 text-[1rem] leading-relaxed">
            <Contenido />
          </div>
          <p className="mt-5">
            <a href="#contenido" className="text-sm font-semibold text-mute-ink underline underline-offset-4">
              Volver arriba
            </a>
          </p>
        </section>
      ))}
    </>
  )
}

// ---------- Piezas ----------

function Pasos({ children }) {
  return <ol className="list-decimal space-y-2 pl-6 marker:font-semibold marker:text-gold-deep">{children}</ol>
}

function Tip({ children }) {
  return (
    <p className="flex gap-3 rounded-md bg-paper-2 p-4 text-[0.9375rem]">
      <Lightbulb size={18} strokeWidth={1.8} className="mt-0.5 shrink-0 text-gold-deep" aria-hidden="true" />
      <span>{children}</span>
    </p>
  )
}

/** Cuenta de ejemplo: filas con etiqueta y monto, y una fila final destacada. */
function Cuenta({ filas, total, label }) {
  return (
    <dl className="rounded-md border border-line p-4 text-[0.9375rem]" aria-label={label}>
      {filas.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 py-1">
          <dt className="text-mute-ink">{k}</dt>
          <dd className="tabular-nums">{v}</dd>
        </div>
      ))}
      <div className="mt-1 flex justify-between gap-4 border-t border-line pt-2 font-semibold">
        <dt>{total[0]}</dt>
        <dd className="tabular-nums">{total[1]}</dd>
      </div>
    </dl>
  )
}

const Ir = ({ to, children }) => (
  <Link to={to} className="font-semibold underline underline-offset-4">
    {children}
  </Link>
)

// ---------- Secciones ----------

function Empezar() {
  return (
    <>
      <p>Antes de cargar ventas, dejá el sistema configurado. Se hace una sola vez:</p>
      <Pasos>
        <li>
          En <Ir to="/ajustes">Ajustes</Ir>, poné el nombre y la dirección de cada local, y tu sueldo por mes (lo que
          querés llevarte: cuenta como un gasto más para el punto de equilibrio).
        </li>
        <li>
          En Ajustes &gt; Medios de pago, revisá la comisión de cada uno (Mercado Pago, débito, crédito). Mirá la
          liquidación del banco o de Mercado Pago para tener el porcentaje real.
        </li>
        <li>
          En <Ir to="/finanzas">Finanzas</Ir> &gt; Gastos fijos, completá los montos: alquiler, servicios y sueldos de
          cada local, y los generales (monotributo, contador). Los que quedan en $0 no cuentan.
        </li>
        <li>
          Cargá los productos en <Ir to="/productos">Stock</Ir> con su costo, su precio y cuántos hay en cada local.
        </li>
        <li>Creá los usuarios de los empleados en Ajustes &gt; Usuarios, cada uno con su local.</li>
      </Pasos>
      <Tip>
        Si los saldos de caja no arrancan en cero (ya tenés plata en el cajón o en el banco), cargá un &quot;Aporte del
        dueño&quot; en Caja por ese monto, en cada cuenta.
      </Tip>
    </>
  )
}

function Locales() {
  const { dueno } = useApp()
  return (
    <>
      <p>
        Los dos locales comparten los mismos productos y precios. Cada uno tiene su propio stock, su caja y sus gastos
        fijos.
      </p>
      {dueno ? (
        <p>
          Arriba (en la barra de la izquierda o, en el celular, arriba a la derecha) elegís con qué local trabajar o
          &quot;Todos los locales&quot; para ver los dos juntos. Todo el sistema se adapta a esa elección y el navegador
          la recuerda.
        </p>
      ) : (
        <p>Tu usuario trabaja siempre en tu local: lo que cargás queda ahí. Su nombre aparece arriba.</p>
      )}
      <p>
        Hay tres tipos de usuario. El rol define con qué permisos arranca cada uno; el dueño los puede cambiar persona
        por persona. Por defecto, los números del negocio (totales, balance, saldos y ganancias) los ve solo el dueño.
      </p>
      <div className="grid gap-3">
        {['vendedor', 'encargado', 'dueno'].map((rol) => (
          <RolCard key={rol} rol={rol} />
        ))}
      </div>
      {dueno && (
        <>
          <p>
            <strong>Para crearle el usuario a un vendedor:</strong>
          </p>
          <Pasos>
            <li>
              Entrá a <Ir to="/equipo">Equipo</Ir> y tocá <strong>Agregar usuario</strong>.
            </li>
            <li>Poné su nombre y su email (puede ser su Gmail).</li>
            <li>
              Elegí <strong>Vendedor</strong> (o Encargado) y el local donde trabaja.
            </li>
            <li>El sistema te propone una contraseña fácil de dictar; podés cambiarla.</li>
            <li>
              Al final, tocá <strong>Mandar por WhatsApp</strong>: le llega la dirección, su email y su contraseña.
              Después la puede cambiar en Ajustes.
            </li>
          </Pasos>
          <p>
            <strong>Para cambiar lo que puede hacer alguien:</strong> en <Ir to="/equipo">Equipo</Ir> tocá su nombre y,
            en <strong>Permisos</strong>, prendé o apagá cada cosa (por ejemplo, que un vendedor de confianza vea el
            total vendido o pueda contar stock). Se aplica en el momento. Con <strong>Volver a los del rol</strong>{' '}
            queda como cualquier vendedor o encargado.
          </p>
          <Tip>
            Si cambiás el local o el rol de alguien, o le ponés una contraseña nueva, se le cierra la sesión y tiene que
            volver a entrar. Para que alguien deje de entrar, editalo en Equipo y apagá &quot;Puede ingresar&quot;: sus
            ventas quedan.
          </Tip>
        </>
      )}
    </>
  )
}

function Balance() {
  const { dueno, puede } = useApp()
  if (!dueno) {
    return (
      <>
        <p>
          En el <Ir to="/">Inicio</Ir> ves cuántas ventas se cargaron hoy. Sirve para controlar que no te haya quedado
          ninguna sin anotar: tocá <strong>Ver las ventas de hoy</strong> para revisarlas una por una.
        </p>
        <p>
          Abajo están los botones <strong>Nueva venta</strong>
          {puede('gastos') && (
            <>
              {' '}
              y <strong>Nuevo gasto</strong>
            </>
          )}
          , para cargar todo rápido.
          {puede('ver_totales') ? ' También ves el total vendido hoy.' : ' Los totales del negocio los ve el dueño.'}
        </p>
      </>
    )
  }
  return (
    <>
      <p>
        Arriba del <Ir to="/">Inicio</Ir> está el <strong>Balance</strong>, como en Treinta. Elegís Hoy, Semana o Mes y
        ves:
      </p>
      <ul className="list-disc space-y-1 pl-6">
        <li>
          <strong>Ventas:</strong> todo lo vendido.
        </li>
        <li>
          <strong>Gastos:</strong> lo que salió de la caja (gastos fijos, variables y pagos a proveedores; sin tus
          retiros).
        </li>
        <li>
          <strong>Balance:</strong> ventas menos gastos.
        </li>
      </ul>
      <p>
        Debajo están los botones <strong>Nueva venta</strong> y <strong>Nuevo gasto</strong>. Estos números los ves solo
        vos: los empleados ven cuántas ventas se cargaron hoy, sin montos totales.
      </p>
    </>
  )
}

function Vender() {
  const { dueno } = useApp()
  return (
    <>
      <p>
        Funciona igual que en Treinta. Las ventas se cargan a mano: el sistema no cobra ni hace facturas, solo lleva la
        cuenta.
      </p>
      <Pasos>
        <li>
          Tocá <Ir to="/ventas/nueva">Nueva venta</Ir> (está en el Inicio y en Ventas).
          {dueno && ' Arriba elegí en qué local se vendió.'}
        </li>
        <li>
          <strong>Venta de productos:</strong> tocá cada producto en la grilla para sumarlo a la canasta (cada toque
          suma uno; con − y + cambiás la cantidad). Podés buscar por nombre o código o filtrar por categoría. Abajo ves
          cuántos productos llevás y el total.
          <br />
          <strong>Venta libre:</strong> para algo que no está en el stock o para cargar un total rápido. Solo ponés el
          valor y qué se vendió. No descuenta stock.
        </li>
        <li>
          Tocá <strong>Continuar</strong>. Ahí podés cambiar cantidades o hacer un precio especial, y elegís con qué
          medio de pago se cobró. Si pagó con dos medios (por ejemplo, una parte en efectivo y otra con Mercado Pago),
          tocá <strong>&quot;Pagó con dos medios&quot;</strong> y poné cuánto con cada uno.
        </li>
        <li>
          Si querés, poné el cliente y su celular, un descuento o una nota, y tocá <strong>Crear venta</strong>.
        </li>
        <li>
          Listo: podés mandarle el comprobante por WhatsApp al cliente o arrancar otra venta. El stock baja solo y, si
          fue pagada, la plata entra en la caja del local.
        </li>
      </Pasos>
      <p>
        Si no alcanza el stock, el sistema avisa pero deja guardar: el stock queda en negativo hasta que alguien cuente
        o ingrese mercadería. Así nunca se pierde una venta.
      </p>
      {dueno && (
        <>
          <p>
            Mientras cargás la venta ves cuánto te queda: el total menos la comisión del medio de pago y el costo de la
            mercadería. Por ejemplo, una venta de {money(30000)} con Mercado Pago (6,29 % + IVA):
          </p>
          <Cuenta
            label="Ejemplo de comisión"
            filas={[
              ['Comisión 6,29 %', `−${money(ejMedio.comision)}`],
              ['IVA sobre la comisión (21 %)', `−${money(ejMedio.iva)}`],
            ]}
            total={['Entra a la caja', money(30000 - ejMedio.total)]}
          />
        </>
      )}
      <Tip>
        Para corregir una venta mal cargada, anulala en Ventas (quien tenga permiso de anular) y cargala de nuevo: los
        productos vuelven al stock y el cobro sale de la caja.
      </Tip>
    </>
  )
}

function Fiados() {
  return (
    <>
      <p>
        Cuando un cliente se lleva algo y paga después, cargá la venta como <strong>fiada</strong>. Queda en{' '}
        <Ir to="/fiados">Fiados</Ir> con lo que debe, hasta que pague todo.
      </p>
      <ul className="list-disc space-y-1 pl-6">
        <li>
          <strong>Cobrar:</strong> cuando paga, tocá Cobrar, poné cuánto (puede ser una parte) y con qué medio. La plata
          entra en la caja del local. Cuando paga todo, sale de la lista.
        </li>
        <li>
          <strong>Recordar:</strong> abre WhatsApp con un mensaje listo que le recuerda cuánto debe. Si cargaste su
          celular en la venta, va directo a su chat.
        </li>
      </ul>
      <Tip>
        Una venta fiada cuenta como vendida el día que se hizo (en Finanzas y en el punto de equilibrio), aunque la
        plata entre después. En Finanzas ves el total que te deben.
      </Tip>
    </>
  )
}

function Clientes() {
  return (
    <>
      <p>
        Cada vez que cargás una venta con el nombre del cliente, queda guardado en <Ir to="/clientes">Clientes</Ir> (no
        se duplica aunque lo escribas con otras mayúsculas). La próxima vez, al empezar a escribir el nombre, el sistema
        te lo sugiere y completa su celular.
      </p>
      <p>
        Tocando un cliente ves cuánto compró, cuántas veces y el historial de compras, con un botón para escribirle por
        WhatsApp.
      </p>
    </>
  )
}

function Turno() {
  const { dueno } = useApp()
  return (
    <>
      <p>Es el arqueo del efectivo, como en Treinta. Se hace desde el Inicio, en el cuadro de la caja.</p>
      <Pasos>
        <li>
          <strong>Al abrir el local:</strong> tocá Abrir caja, contá la plata del cajón y escribila.
        </li>
        <li>Durante el día se vende y se cargan gastos como siempre.</li>
        <li>
          <strong>Al cerrar:</strong> tocá Cerrar caja, contá el cajón y escribí el total.
          {dueno &&
            ' Vos ves además el resumen del turno (ventas por medio de pago y gastos) y cuánto efectivo tendría que haber.'}
        </li>
      </Pasos>
      {dueno ? (
        <p>
          Los empleados cuentan <strong>a ciegas</strong>: no ven cuánto debería haber, así el conteo es real. Si sobra
          o falta plata, el sistema lo anota como &quot;Diferencia de caja&quot; y en Caja ves el historial de aperturas
          y cierres con cada diferencia.
        </p>
      ) : (
        <p>Contá con cuidado: el sistema guarda lo que escribís y el dueño ve el resumen del día.</p>
      )}
    </>
  )
}

function Stock() {
  const { puede, dueno } = useApp()
  return (
    <>
      <p>
        En <Ir to="/productos">Stock</Ir> ves cuánto hay de cada producto en tu local y, abajo, cuánto hay en el otro.
        Los que están en el mínimo o por debajo aparecen como &quot;Reponer&quot; y en el Inicio.
      </p>
      <ul className="list-disc space-y-1 pl-6">
        {puede('ingresar_stock') && (
          <li>
            <strong>Ingresar:</strong> cuando llega mercadería sin factura (o la trae el dueño). Escribís cuántas
            unidades entraron y se suman.
          </li>
        )}
        {puede('contar_stock') && (
          <li>
            <strong>Contar:</strong> cuando hacés un conteo. Escribís cuántas hay de verdad y el sistema corrige la
            diferencia (rotura, regalo, error). Queda anotado quién y por qué.
          </li>
        )}
        {puede('productos') && (
          <li>
            <strong>Nuevo producto:</strong> con foto (sacala con el celular o elegila de la galería; aparece en la
            grilla de Nueva venta), costo, precio, stock inicial de cada local y stock mínimo (el mismo para los dos
            locales). Tocando el nombre de un producto lo editás, lo pausás y ves su historial de movimientos.
          </li>
        )}
      </ul>
      {dueno && (
        <Tip>
          Si compraste con factura y precio, cargalo en Compras en vez de &quot;Ingresar&quot;: así se actualiza el
          costo y queda la deuda con el proveedor.
        </Tip>
      )}
    </>
  )
}

function Traspasos() {
  const { dueno } = useApp()
  return (
    <>
      <p>Sirven para mandar mercadería de un local al otro. Sale del stock de uno y entra en el otro en el momento.</p>
      <Pasos>
        <li>
          En <Ir to="/traspasos">Traspasos</Ir>, tocá Nuevo traspaso.
        </li>
        <li>
          {dueno
            ? 'Elegí de qué local sale y a cuál llega.'
            : 'Sale de tu local; elegí a cuál llega (si hay más de uno).'}
        </li>
        <li>Agregá los productos y la cantidad. No deja mandar más de lo que hay.</li>
        <li>Guardá. Queda la lista con fecha y quién lo cargó.</li>
      </Pasos>
      {dueno && <p>Si un traspaso se cargó mal, anulalo: la mercadería vuelve al local de origen.</p>}
    </>
  )
}

function Compras() {
  return (
    <>
      <p>
        Las compras a proveedores suman stock, actualizan el costo de los productos y llevan la cuenta de lo que debés.
      </p>
      <Pasos>
        <li>
          En <Ir to="/compras/nueva">Compras &gt; Nueva compra</Ir>, elegí a qué local llega y el proveedor (los
          proveedores se crean en la pestaña Proveedores).
        </li>
        <li>Agregá los productos con la cantidad y el costo por unidad que dice la factura.</li>
        <li>
          Si pagaste algo en el momento, ponelo en &quot;Pagado ahora&quot; y de qué cuenta salió. Lo que falta queda
          como deuda, con fecha de vencimiento.
        </li>
      </Pasos>
      <p>
        En la pestaña Deudas ves lo que debés y lo que está vencido. &quot;Registrar pago&quot; descuenta de la deuda y
        saca la plata de la caja del local que elijas. Se puede pagar en partes.
      </p>
      <Tip>
        Comprar mercadería no es un gasto en Finanzas: se vuelve costo recién cuando vendés ese producto. Por eso una
        compra grande no te hace &quot;perder&quot; el mes.
      </Tip>
    </>
  )
}

function Caja() {
  const { dueno } = useApp()
  if (!dueno) {
    return (
      <>
        <p>
          En <Ir to="/caja">Gastos</Ir> cargás lo que se paga desde el local: el alquiler, la luz, bolsas, limpieza.
          Arriba aparecen los gastos fijos del mes que faltan pagar, con un botón Pagar. Abajo ves lo que se cargó hoy.
        </p>
        <p>Los saldos de la caja y los totales los ve el dueño.</p>
      </>
    )
  }
  return (
    <>
      <p>
        <Ir to="/caja">Caja</Ir> es la plata real: cuánto hay en efectivo, en el banco y en Mercado Pago, en cada local.
        Las ventas y los pagos a proveedores se anotan solos.
      </p>
      <p>A mano se cargan los otros movimientos:</p>
      <ul className="list-disc space-y-1 pl-6">
        <li>
          <strong>Gasto fijo:</strong> cuando pagás el alquiler, la luz o un sueldo. Arriba aparecen los gastos fijos
          que todavía no se pagaron este mes, con un botón Pagar.
        </li>
        <li>
          <strong>Gasto variable:</strong> lo que cambia según el mes (bolsas, limpieza, un arreglo).
        </li>
        {dueno && (
          <li>
            <strong>Aporte y retiro:</strong> plata que ponés o sacás vos. No son ganancia ni gasto.
          </li>
        )}
        <li>
          <strong>Otro ingreso u otro egreso:</strong> lo que no entra en nada de lo anterior.
        </li>
      </ul>
      <p>
        Los movimientos cargados a mano se pueden borrar. Los de ventas y compras se deshacen anulando la venta o la
        compra.
      </p>
      {dueno && (
        <Tip>
          Caja y Finanzas no tienen que dar lo mismo: Caja es la plata que se movió y Finanzas es lo que se ganó. Si
          pagás el alquiler el día 5, la caja baja ese día, pero en Finanzas el alquiler cuenta para todo el mes.
        </Tip>
      )}
    </>
  )
}

function Finanzas() {
  return (
    <>
      <p>
        <Ir to="/finanzas">Finanzas</Ir> muestra si el negocio deja ganancia. Arriba elegís{' '}
        <strong>Día, Semana o Mes</strong> y con las flechas vas para atrás. Con &quot;Todos los locales&quot; ves el
        negocio completo y la comparación entre locales; eligiendo un local, solo lo de ese local.
      </p>
      <p>
        Los gastos fijos y tu sueldo son mensuales, así que en un día o una semana se cuenta la parte que corresponde:
        si el alquiler es {money(300000)} y el mes tiene 30 días, un día carga {money(10000)} y una semana{' '}
        {money(70000)}. Así ves si hoy o esta semana ya cubriste lo que te cuesta abrir.
      </p>
      <p>Cómo se calcula el resultado:</p>
      <Cuenta
        label="Cómo se calcula el resultado"
        filas={[
          ['Ventas', '+'],
          ['Costo de la mercadería vendida', '−'],
          ['Comisiones de los medios de pago', '−'],
          ['= Margen de contribución', ''],
          ['Gastos fijos (y en el total, los generales)', '−'],
          ['Tu sueldo (solo en el total)', '−'],
          ['Gastos variables y otros egresos', '−'],
        ]}
        total={['Ganancia o pérdida', '=']}
      />
      <p>
        <strong>Margen de contribución:</strong> de cada $100 que vendés, cuánto te queda para pagar los gastos fijos
        después de pagar la mercadería y las comisiones. Si es 45 %, de cada {money(100)} quedan {money(45)}.
      </p>
      <p>
        <strong>Punto de equilibrio:</strong> cuánto hay que vender en el mes para cubrir los gastos fijos y tu sueldo
        (ni ganar ni perder). Es gastos fijos ÷ margen de contribución. Por ejemplo, con {money(900000)} de gastos y un
        margen de {percent(0.45)}:
      </p>
      <Cuenta
        label="Ejemplo de punto de equilibrio"
        filas={[
          ['Gastos fijos + sueldo', money(900000)],
          ['Margen de contribución', percent(0.45)],
          ['Si cada venta deja en promedio', money(13500)],
        ]}
        total={['Hay que vender', `${money(ejEquilibrio.ventas)} (unas ${ejEquilibrio.unidades} ventas)`]}
      />
      <p>
        La barra del Inicio muestra cuánto llevás de ese número. Pasado el equilibrio, todo lo que entra de margen es
        ganancia.
      </p>
      <p>
        <strong>Cada local:</strong> lo que deja cada uno después de su mercadería, comisiones, gastos fijos y
        variables. Sirve para ver si un local tira para arriba y el otro para abajo. Los gastos generales y tu sueldo se
        restan al final, en el resultado del negocio.
      </p>
      <p>
        <strong>Ventas por empleado:</strong> cuánto vendió cada uno en el período, cuántas ventas y el ticket promedio.
      </p>
      <p>
        <strong>Rentabilidad por producto:</strong> cuánto dejó cada producto en el mes, ya descontado su costo, la
        comisión y la parte de los descuentos. Ordenala por ganancia, unidades o margen para ver cuáles conviene empujar
        y cuáles revisar.
      </p>
      <Tip>
        Los gastos fijos se toman como están cargados hoy. Si cambia el alquiler, actualizalo en Finanzas &gt; Gastos
        fijos.
      </Tip>
    </>
  )
}

function Calculadoras() {
  const d = ejPrecio.desglose
  return (
    <>
      <p>
        Las <Ir to="/calculadoras">calculadoras</Ir> sirven para decidir con números. No guardan nada, salvo que toques
        &quot;Usar este precio&quot;.
      </p>

      <h3 className="pt-2 font-display text-[1.375rem]">Precio de venta</h3>
      <p>Te dice a cuánto vender para ganar lo que querés después de pagar todo lo que se lleva cada venta. Cargás:</p>
      <ul className="list-disc space-y-1 pl-6">
        <li>Lo que te cuesta: el producto y lo que le sumás (bolsa, moño, etiqueta).</li>
        <li>
          Lo que te descuentan al cobrar: el medio de pago (con el IVA de la comisión), recargo por cuotas, comisión de
          tienda online y retenciones de IIBB.
        </li>
        <li>El envío si lo pagás vos.</li>
        <li>Cuánto querés ganar: un % sobre el costo o un monto fijo por venta.</li>
      </ul>
      <p>
        Ejemplo: perfume de {money(14000)} + bolsa de {money(500)}, cobrado con Mercado Pago, queriendo ganar el 100 %
        del costo:
      </p>
      <Cuenta
        label="Ejemplo de precio de venta"
        filas={[
          ['Precio sugerido (redondeado a $500)', money(ejPrecio.precio)],
          ['Te cuesta', `−${money(ejPrecio.costo)}`],
          ['Comisión de Mercado Pago', `−${money(d.medioPago)}`],
          ['IVA de la comisión', `−${money(d.iva)}`],
        ]}
        total={['Ganás por venta', money(ejPrecio.ganancia)]}
      />
      <p>
        No alcanza con sumar el 6,29 % al costo: la comisión se cobra sobre el precio final, por eso el sistema calcula
        el precio &quot;de adentro hacia afuera&quot;. Si elegís un producto del stock, abajo te muestra también cuánto
        ganás con el precio que tiene hoy, y si estás perdiendo plata.
      </p>

      <h3 className="pt-2 font-display text-[1.375rem]">¿Me alcanza?</h3>
      <p>
        Estimás cuántas unidades vendés por mes de cada producto y el sistema te dice si eso cubre los gastos fijos y tu
        sueldo. Ejemplo: 40 perfumes que dejan {money(13500)} y 30 árabes que dejan {money(8000)}, con {money(600000)}{' '}
        de gastos y {money(500000)} de sueldo:
      </p>
      <Cuenta
        label="Ejemplo de ¿Me alcanza?"
        filas={[
          ['Ganancia de las ventas', money(ejMes.gananciaTotal)],
          ['Gastos fijos + sueldo', `−${money(ejMes.necesario)}`],
          ['Ventas mínimas para no perder', `${ejMes.ventasMinimas} unidades`],
        ]}
        total={['Resultado del mes', money(ejMes.resultado)]}
      />

      <h3 className="pt-2 font-display text-[1.375rem]">Punto de equilibrio rápido</h3>
      <p>
        Para probar escenarios sin esperar a fin de mes: ponés tus gastos fijos, un precio y un costo promedio, y te
        dice cuánto y cuántas unidades hay que vender para no perder. Es la misma cuenta que la de Finanzas, pero con
        los números que quieras (por ejemplo, &quot;¿y si subo el alquiler?&quot; o &quot;¿y si bajo el precio?&quot;).
      </p>
      <Tip>
        Las calculadoras usan los gastos fijos de todo el negocio y tu sueldo. Podés cambiar esos montos ahí mismo para
        probar.
      </Tip>
    </>
  )
}

function Ajustes() {
  return (
    <>
      <p>
        <strong>Medios de pago:</strong> para cada uno se carga a qué cuenta entra la plata, la comisión, si se cobra
        IVA sobre la comisión y las retenciones. Con eso el sistema calcula cuánto entra de verdad en cada venta. Si
        dejás de aceptar uno, pausalo.
      </p>
      <p>
        <strong>IVA sobre comisiones:</strong> 21 %. <strong>Redondeo:</strong> la calculadora de precios sube el precio
        al múltiplo que pongas (por ejemplo, de a $500).
      </p>
      <p>
        <strong>Locales:</strong> se pueden renombrar y cerrar. Un local cerrado deja de aparecer para vender y mandar
        mercadería, pero su historial queda.
      </p>
    </>
  )
}

function Preguntas() {
  const { dueno, puede } = useApp()
  const items = [
    ['Cargué mal una venta, ¿qué hago?', 'Se anula en Ventas y se vuelve a cargar bien.', true],
    ['El stock no coincide con lo que hay', 'Se usa "Contar" en Stock y se pone el número real.', true],
    [
      'No veo un botón o una sección',
      'Cada usuario ve lo que el dueño le habilitó. Si necesitás algo más (contar stock, ver totales, anular ventas), pedíselo: lo cambia en un minuto desde Equipo.',
      !dueno,
    ],
    ['Me olvidé la contraseña', 'Pedile al dueño que te ponga una nueva desde Equipo.', !dueno],
    [
      '¿Por qué no veo el total vendido?',
      'Los números del negocio (totales, balance, ganancias) los ve el dueño y a quien él se los habilite. Vos ves cuántas ventas se cargaron y cada una, para controlar.',
      !dueno && !puede('ver_totales'),
    ],
    [
      '¿Cómo le creo un usuario a un vendedor?',
      'En Equipo > Agregar usuario. Elegís Vendedor y su local, y al final le mandás los datos por WhatsApp. En Equipo también ves qué le queda oculto a cada rol.',
      dueno,
    ],
    [
      '¿Puedo darle más (o menos) permisos a un vendedor?',
      'Sí. En Equipo tocá su nombre y, en Permisos, prendé o apagá cada cosa: ver totales, contar stock, anular ventas, cargar gastos, etc. Solo le cambia a esa persona.',
      dueno,
    ],
    [
      '¿Por qué el resultado da negativo si vendí bastante?',
      'Mirá en Finanzas si las ventas ya pasaron el punto de equilibrio. Hasta ahí, el margen se va en pagar los gastos fijos del mes.',
      dueno,
    ],
    [
      'Los saldos de caja no coinciden con la realidad',
      'Cargá un aporte (si falta plata en el sistema) u otro egreso (si sobra) para igualarlos.',
      dueno,
    ],
    [
      '¿Puedo usarlo desde el celular?',
      'Sí. Desde el navegador del celular; se puede agregar a la pantalla de inicio.',
      true,
    ],
  ].filter(([, , ver]) => ver)
  return (
    <dl className="space-y-4">
      {items.map(([q, a]) => (
        <div key={q}>
          <dt className="font-semibold">{q}</dt>
          <dd className="text-mute-ink">{a}</dd>
        </div>
      ))}
    </dl>
  )
}
