// Permisos que el dueño puede prender o apagar a cada usuario (Equipo > editar usuario).
// Los usa el servidor para decidir qué deja hacer y las pantallas para mostrar u ocultar cosas.
// El rol (vendedor o encargado) define los valores con los que arranca cada usuario; el dueño los puede cambiar.
// El dueño siempre puede todo.

export const PERMISOS_EDITABLES = [
  // Ventas
  {
    key: 'ventas_local',
    grupo: 'Ventas',
    nombre: 'Ver las ventas de todo el local',
    detalle: 'Si está apagado, solo ve las que cargó él.',
  },
  {
    key: 'ventas_historial',
    grupo: 'Ventas',
    nombre: 'Ver ventas de días anteriores',
    detalle: 'Si está apagado, solo ve las de hoy.',
  },
  {
    key: 'anular_ventas',
    grupo: 'Ventas',
    nombre: 'Anular ventas',
    detalle: 'De su local (de hoy, salvo que también vea días anteriores).',
  },
  {
    key: 'ver_totales',
    grupo: 'Ventas',
    nombre: 'Ver totales vendidos y el balance',
    detalle: 'Montos totales del día, la semana o el mes, y el balance del Inicio.',
  },
  // Stock
  {
    key: 'ingresar_stock',
    grupo: 'Stock',
    nombre: 'Ingresar mercadería',
    detalle: 'Sumar al stock lo que llega al local.',
  },
  {
    key: 'contar_stock',
    grupo: 'Stock',
    nombre: 'Contar stock y ver su historial',
    detalle: 'Corregir el stock con lo contado.',
  },
  {
    key: 'traspasos',
    grupo: 'Stock',
    nombre: 'Traspasos entre locales',
    detalle: 'Mandar mercadería desde su local al otro.',
  },
  {
    key: 'productos',
    grupo: 'Stock',
    nombre: 'Crear y editar productos',
    detalle: 'Nombre, precio, foto, stock mínimo.',
  },
  {
    key: 'ver_costos',
    grupo: 'Stock',
    nombre: 'Ver costos y ganancias',
    detalle: 'Costo de cada producto, comisiones y cuánto deja cada venta.',
  },
  // Caja
  {
    key: 'arqueo',
    grupo: 'Caja',
    nombre: 'Abrir y cerrar la caja',
    detalle: 'Contar el efectivo al abrir y al cerrar.',
  },
  {
    key: 'gastos',
    grupo: 'Caja',
    nombre: 'Cargar gastos del local',
    detalle: 'Gastos fijos y variables que se pagan desde el local.',
  },
  {
    key: 'ver_caja',
    grupo: 'Caja',
    nombre: 'Ver saldos de caja y diferencias',
    detalle: 'Cuánta plata hay en cada cuenta, cuánto debería haber al cerrar y las diferencias.',
  },
  // Otros
  { key: 'editar_clientes', grupo: 'Otros', nombre: 'Editar datos de clientes', detalle: 'Nombre, celular y notas.' },
  {
    key: 'compras',
    grupo: 'Otros',
    nombre: 'Compras a proveedores',
    detalle: 'Cargar compras, ver y pagar deudas con proveedores.',
  },
  {
    key: 'finanzas',
    grupo: 'Otros',
    nombre: 'Finanzas y calculadoras',
    detalle: 'Resultado, punto de equilibrio y calculadoras de precios de su local.',
  },
]

export const CLAVES = PERMISOS_EDITABLES.map((p) => p.key)

const todos = (valor) => Object.fromEntries(CLAVES.map((k) => [k, valor]))

/** Con qué permisos arranca cada rol. */
export const PERMISOS_POR_ROL = {
  dueno: todos(true),
  encargado: {
    ...todos(false),
    ventas_local: true,
    anular_ventas: true,
    ingresar_stock: true,
    contar_stock: true,
    traspasos: true,
    arqueo: true,
    gastos: true,
    editar_clientes: true,
  },
  vendedor: { ...todos(false), ingresar_stock: true, arqueo: true },
}

/** Permisos efectivos de un usuario: los de su rol con los cambios que hizo el dueño. */
export function permisosEfectivos(rol, propios) {
  if (rol === 'dueno') return todos(true)
  const base = PERMISOS_POR_ROL[rol] ?? PERMISOS_POR_ROL.vendedor
  const cambios = propios && typeof propios === 'object' ? propios : {}
  return Object.fromEntries(CLAVES.map((k) => [k, typeof cambios[k] === 'boolean' ? cambios[k] : base[k]]))
}

/** Solo los permisos que difieren de su rol (lo que se guarda en la base). */
export function cambiosSobreRol(rol, efectivos) {
  const base = PERMISOS_POR_ROL[rol] ?? PERMISOS_POR_ROL.vendedor
  return Object.fromEntries(
    CLAVES.filter((k) => typeof efectivos?.[k] === 'boolean' && efectivos[k] !== base[k]).map((k) => [k, efectivos[k]]),
  )
}
