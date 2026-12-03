/*
 * Qué puede hacer cada rol, en palabras simples. Es la misma regla que aplica el servidor (api/_lib/acciones.js y
 * rpc.js): acá solo se explica. Lo usan la página Equipo, Ajustes ("Tu usuario") y la Guía.
 */

export const ROLES_INFO = {
  dueno: {
    nombre: 'Dueño',
    resumen: 'Ve y maneja todo, en todos los locales.',
  },
  encargado: {
    nombre: 'Encargado',
    resumen: 'Maneja su local: ventas, stock, gastos y traspasos. No ve totales, balances, saldos ni ganancias.',
  },
  vendedor: {
    nombre: 'Vendedor',
    resumen: 'Vende, cobra fiados e ingresa mercadería en su local. Ve las ventas que cargó hoy, sin totales.',
  },
}

// [qué, dueño, encargado, vendedor]. true = puede; false = no lo ve; texto = puede, con ese límite.
export const PERMISOS = [
  ['Cargar ventas (pagadas, fiadas, venta libre)', true, 'En su local', 'En su local'],
  ['Ver la lista de ventas', 'Todas, de cualquier día', 'Las de hoy de su local', 'Las suyas de hoy'],
  ['Cuántas ventas se cargaron hoy', true, true, true],
  ['Total vendido, balance y gráficos', true, false, false],
  ['Anular ventas', true, 'Las de hoy de su local', false],
  ['Cobrar fiados y mandar recordatorios', true, 'De su local', 'De su local'],
  ['Clientes (buscar, ver qué compraron y qué deben)', true, true, true],
  ['Cuánto gastó en total cada cliente', true, false, false],
  ['Editar datos de clientes', true, true, false],
  ['Ver stock y precios (de los dos locales)', true, true, true],
  ['Ingresar mercadería', true, 'En su local', 'En su local'],
  ['Contar stock (corregir diferencias)', true, 'En su local', false],
  ['Traspasos entre locales', 'De cualquiera a cualquiera', 'Desde su local', false],
  [
    'Abrir y cerrar caja contando el efectivo',
    'Ve cuánto debería haber',
    'A ciegas, en su local',
    'A ciegas, en su local',
  ],
  ['Cargar gastos', true, 'De su local', false],
  ['Saldos de caja (efectivo, banco, MP) y diferencias', true, false, false],
  ['Aportes y retiros del dueño', true, false, false],
  ['Costos, comisiones y ganancias', true, false, false],
  ['Finanzas y punto de equilibrio', true, false, false],
  ['Compras a proveedores y deudas', true, false, false],
  ['Calculadoras de precios', true, false, false],
  ['Crear y editar productos, fotos y precios', true, false, false],
  ['Gastos fijos, medios de pago y locales', true, false, false],
  ['Crear usuarios y cambiar contraseñas', true, false, false],
  ['Cambiar su propia contraseña', true, true, true],
]

const indice = { dueno: 1, encargado: 2, vendedor: 3 }

/** Lo que puede y lo que no puede un rol, para mostrar en dos listas. */
export function permisosDe(rol) {
  const i = indice[rol]
  const puede = []
  const no = []
  for (const fila of PERMISOS) {
    const v = fila[i]
    if (v === false) no.push(fila[0])
    else puede.push(v === true ? fila[0] : `${fila[0]} (${v.charAt(0).toLowerCase()}${v.slice(1)})`)
  }
  return { puede, no }
}
