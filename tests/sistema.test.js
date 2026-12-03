// Recorrido completo del sistema sobre Postgres real en memoria: dos locales, usuarios y permisos, stock por local,
// traspasos, ventas, compras y deudas, caja, gastos y el resumen financiero del mes (por local y total).
import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import { CONFIG, client, createSystem, readySystem } from './helpers.js'

let s, mpId, efectivoId, perfumeA, perfumeB, proveedor, centro, norte

before(async () => {
  s = await readySystem()
  const { medios } = await s.dueno.ok('inicio')
  mpId = medios.find((m) => m.nombre === 'Mercado Pago').id
  efectivoId = medios.find((m) => m.nombre === 'Efectivo').id
  ;({ centro, norte } = s)
})

test('primer usuario: solo con el código y una sola vez; después se ingresa con email', async () => {
  const nuevo = await createSystem()
  const c = client(nuevo.deps)
  assert.deepEqual(await c.session(), { usuario: null, primerUso: true })
  const mal = await c.call('primerUsuario', { codigo: 'otro', nombre: 'X', email: 'x@x.com', password: '12345678' })
  assert.equal(mal.status, 401)
  const ok = await c.call('primerUsuario', {
    codigo: CONFIG.setupCode,
    nombre: 'G',
    email: 'G@Mail.com',
    password: '12345678',
  })
  assert.deepEqual(ok.body.usuario.rol, 'dueno')
  const otra = await client(nuevo.deps).call('primerUsuario', {
    codigo: CONFIG.setupCode,
    nombre: 'Y',
    email: 'y@y.com',
    password: '12345678',
  })
  assert.equal(otra.body.error.code, 'ya_configurado')
  const mala = await client(nuevo.deps).call('ingresar', { email: 'g@mail.com', password: 'mal' })
  assert.equal(mala.status, 401)
})

test('el vendedor no ve costos ni finanzas, ni puede corregir stock; el encargado ve su caja pero no finanzas', async () => {
  for (const action of [
    'finanzas',
    'caja',
    'compras',
    'gastosFijos',
    'usuarios',
    'guardarProducto',
    'anularVenta',
    'traspasos',
  ]) {
    assert.equal((await s.empleado.call(action, {})).status, 403, action)
  }
  for (const action of ['finanzas', 'compras', 'usuarios', 'guardarProducto', 'guardarGastoFijo', 'guardarSucursal']) {
    assert.equal((await s.encargada.call(action, {})).status, 403, action)
  }
  assert.equal((await s.encargada.call('caja', {})).status, 200)
  const yo = (await s.encargada.ok('inicio')).usuario
  assert.deepEqual([yo.rol, yo.sucursal_id, yo.sucursal], ['encargado', centro, 'Irigoyen'])
  const { medios, ajustes } = await s.empleado.ok('inicio')
  assert.ok(!('comision_pct' in medios[0]))
  assert.ok(!('sueldo_dueno' in ajustes))
  const sinApp = await s.empleado.call('productos', {}, { 'x-giorgio-sistema': '' })
  assert.equal(sinApp.status, 403)
})

test('productos: alta con stock inicial; el empleado los ve sin costo', async () => {
  proveedor = (await s.dueno.ok('guardarProveedor', { proveedor: { nombre: 'Distribuidora Norte' } })).id
  perfumeA = (
    await s.dueno.ok('guardarProducto', {
      producto: {
        nombre: 'Perfume A 100 ml',
        costo: 10000,
        precio: 25000,
        stocks: { [centro]: 10, [norte]: 4 },
        stock_minimo: 3,
        proveedor_id: proveedor,
      },
    })
  ).id
  perfumeB = (
    await s.dueno.ok('guardarProducto', {
      producto: { nombre: 'Árabe B 50 ml', costo: 6000, precio: 17500, stocks: { [centro]: 2 }, stock_minimo: 2 },
    })
  ).id
  const repetido = await s.dueno.call('guardarProducto', { producto: { nombre: 'X', codigo: 'A1' } })
  assert.equal(repetido.status, 200)
  assert.equal(
    (await s.dueno.call('guardarProducto', { producto: { nombre: 'Y', codigo: 'A1' } })).body.error.code,
    'repetido',
  )

  // Cada uno ve el stock de su local y, aparte, el de los dos.
  const { productos } = await s.empleado.ok('productos')
  const a = productos.find((p) => p.id === perfumeA)
  assert.equal(a.stock, 10)
  assert.deepEqual(a.stocks, { [centro]: 10, [norte]: 4 })
  assert.ok(!('costo' in a))
  assert.equal((await s.vendedorNorte.ok('productos')).productos.find((p) => p.id === perfumeA).stock, 4)
  assert.equal((await s.dueno.ok('productos')).productos.find((p) => p.id === perfumeA).stock, 14)
  assert.equal((await s.dueno.ok('productos', { sucursalId: norte })).productos.find((p) => p.id === perfumeA).stock, 4)
  const movs = await s.dueno.ok('movimientos', { productoId: perfumeA, sucursalId: centro })
  assert.deepEqual(
    [movs[0].tipo, movs[0].cantidad, movs[0].motivo, movs[0].sucursal],
    ['ingreso', 10, 'Stock inicial', 'Irigoyen'],
  )
  // La encargada ve los movimientos de su local, sin costos.
  const suyos = await s.encargada.ok('movimientos', { productoId: perfumeA, sucursalId: norte })
  assert.ok(suyos.every((m) => m.sucursal === 'Irigoyen' && !('costo_unit' in m)))
})

test('venta cargada por un vendedor: descuenta stock de su local, guarda el costo y cobra neto de comisión', async () => {
  const venta = await s.empleado.ok('registrarVenta', {
    venta: {
      // Aunque mande otro local, la venta queda en el suyo.
      sucursalId: norte,
      medioPagoId: mpId,
      cliente: 'Juana',
      descuento: 2000,
      items: [
        { productoId: perfumeA, cantidad: 2, precio: 25000 },
        { productoId: perfumeB, cantidad: 1, precio: 17500 },
      ],
    },
  })
  assert.equal(venta.total, 65500)
  const [row] = await s.sql.query('select costo, comision, usuario_id from ventas where id = $1', [venta.id])
  // 65.500 x 6,29 % = 4.120 de comisión + 21 % de IVA = 865
  assert.deepEqual([row.costo, row.comision], [26000, 4120 + 865])
  const [caja] = await s.sql.query('select monto, cuenta, categoria, sucursal_id from caja where venta_id = $1', [
    venta.id,
  ])
  assert.deepEqual(caja, { monto: 65500 - 4985, cuenta: 'mercado_pago', categoria: 'venta', sucursal_id: centro })
  const { productos } = await s.dueno.ok('productos', { sucursalId: centro })
  assert.equal(productos.find((p) => p.id === perfumeA).stock, 8)
  assert.equal(productos.find((p) => p.id === perfumeB).stock, 1)
  assert.equal(productos.find((p) => p.id === perfumeA).stocks[norte], 4)
  // Queda en el inicio como stock bajo (B tiene 1 con mínimo 2 en Irigoyen).
  const bajo = (await s.dueno.ok('inicio')).stockBajo
  assert.ok(bajo.some((p) => p.id === perfumeB && p.sucursal_id === centro))
  assert.ok(!(await s.vendedorNorte.ok('inicio')).stockBajo.some((p) => p.id === perfumeA))

  // El vendedor ve solo sus ventas y sin costos; el otro local no las ve; el dueño filtra por local.
  const lista = await s.empleado.ok('ventas', {})
  assert.equal(lista.length, 1)
  assert.ok(!('costo' in lista[0]))
  assert.equal(lista[0].items.length, 2)
  assert.equal((await s.vendedorNorte.ok('ventas', {})).length, 0)
  assert.equal((await s.encargada.ok('ventas', {})).length, 1)
  assert.equal((await s.dueno.ok('ventas', { sucursalId: norte })).length, 0)
  assert.equal((await s.dueno.ok('ventas', {}))[0].sucursal, 'Irigoyen')
  // El dueño tiene que elegir el local para vender.
  const sinLocal = await s.dueno.call('registrarVenta', {
    venta: { medioPagoId: efectivoId, items: [{ productoId: perfumeA, cantidad: 1, precio: 1 }] },
  })
  assert.equal(sinLocal.status, 400)
})

test('validaciones de la venta', async () => {
  const vacia = await s.empleado.call('registrarVenta', { venta: { medioPagoId: efectivoId, items: [] } })
  assert.equal(vacia.body.error.code, 'venta_vacia')
  const desc = await s.empleado.call('registrarVenta', {
    venta: { medioPagoId: efectivoId, descuento: 999999, items: [{ productoId: perfumeA, cantidad: 1, precio: 1000 }] },
  })
  assert.equal(desc.body.error.code, 'descuento_invalido')
  const fantasma = await s.empleado.call('registrarVenta', {
    venta: {
      medioPagoId: efectivoId,
      items: [{ productoId: '00000000-0000-4000-8000-000000000000', cantidad: 1, precio: 1000 }],
    },
  })
  assert.equal(fantasma.body.error.code, 'producto_invalido')
  assert.equal(Number((await s.sql.query('select count(*) from ventas'))[0].count), 1)
})

test('anular una venta devuelve el stock y saca el cobro de la caja; la encargada solo anula en su local', async () => {
  const v = await s.vendedorNorte.ok('registrarVenta', {
    venta: { medioPagoId: efectivoId, items: [{ productoId: perfumeA, cantidad: 1, precio: 25000 }] },
  })
  assert.equal((await s.encargada.call('anularVenta', { id: v.id })).status, 403)
  await s.dueno.ok('anularVenta', { id: v.id })
  assert.equal((await s.dueno.call('anularVenta', { id: v.id })).status, 400)
  const { productos } = await s.dueno.ok('productos', { sucursalId: norte })
  assert.equal(productos.find((p) => p.id === perfumeA).stock, 4)
  assert.equal((await s.sql.query('select count(*)::int as n from caja where venta_id = $1', [v.id]))[0].n, 0)
})

test('stock: el vendedor ingresa mercadería; la encargada y el dueño ajustan por conteo', async () => {
  assert.equal((await s.empleado.ok('moverStock', { productoId: perfumeB, tipo: 'ingreso', cantidad: 4 })).stock, 5)
  assert.equal((await s.empleado.call('moverStock', { productoId: perfumeB, tipo: 'ajuste', cantidad: 1 })).status, 403)
  assert.equal(
    (await s.encargada.ok('moverStock', { productoId: perfumeB, tipo: 'ajuste', cantidad: 4, motivo: 'Conteo' })).stock,
    4,
  )
  const [m] = await s.dueno.ok('movimientos', { productoId: perfumeB })
  assert.deepEqual([m.tipo, m.cantidad, m.stock_final, m.motivo], ['ajuste', -1, 4, 'Conteo'])
  // Contar en el otro local (donde no había) arranca de cero.
  assert.equal(
    (await s.dueno.ok('moverStock', { productoId: perfumeB, sucursalId: norte, tipo: 'ajuste', cantidad: 1 })).stock,
    1,
  )
})

test('traspaso entre locales: sale de uno y entra en el otro; no deja mandar más de lo que hay; se anula', async () => {
  // La encargada manda desde su local (Irigoyen) a Sucursal 2.
  const t = await s.encargada.ok('registrarTraspaso', {
    traspaso: { destinoId: norte, items: [{ productoId: perfumeA, cantidad: 3 }] },
  })
  assert.equal(t.numero, 1)
  let a = (await s.dueno.ok('productos')).productos.find((p) => p.id === perfumeA)
  assert.deepEqual(a.stocks, { [centro]: 5, [norte]: 7 })
  const demasiado = await s.encargada.call('registrarTraspaso', {
    traspaso: { destinoId: norte, items: [{ productoId: perfumeA, cantidad: 50 }] },
  })
  assert.equal(demasiado.body.error.code, 'stock_insuficiente')
  const mismo = await s.dueno.call('registrarTraspaso', {
    traspaso: { origenId: norte, destinoId: norte, items: [{ productoId: perfumeA, cantidad: 1 }] },
  })
  assert.equal(mismo.body.error.code, 'traspaso_invalido')
  assert.equal((await s.empleado.call('registrarTraspaso', { traspaso: {} })).status, 403)
  const lista = await s.encargada.ok('traspasos', {})
  assert.deepEqual([lista[0].origen, lista[0].destino, lista[0].items[0].cantidad], ['Irigoyen', 'Sucursal 2', 3])

  // El dueño manda 1 de vuelta y lo anula.
  const vuelta = await s.dueno.ok('registrarTraspaso', {
    traspaso: { origenId: norte, destinoId: centro, items: [{ productoId: perfumeA, cantidad: 1 }] },
  })
  await s.dueno.ok('anularTraspaso', { id: vuelta.id })
  a = (await s.dueno.ok('productos')).productos.find((p) => p.id === perfumeA)
  assert.deepEqual(a.stocks, { [centro]: 5, [norte]: 7 })
  assert.equal((await s.encargada.call('anularTraspaso', { id: t.id })).status, 403)
})

test('compra a proveedor: suma stock, actualiza el costo, deja la deuda y se paga en cuotas', async () => {
  const compra = await s.dueno.ok('registrarCompra', {
    compra: {
      proveedorId: proveedor,
      sucursalId: centro,
      vencimiento: '2099-01-10',
      pago: 50000,
      cuenta: 'efectivo',
      items: [{ productoId: perfumeA, cantidad: 12, costo: 11000 }],
    },
  })
  assert.equal(compra.total, 132000)
  const { productos } = await s.dueno.ok('productos', { sucursalId: centro })
  const a = productos.find((p) => p.id === perfumeA)
  assert.deepEqual([a.stock, a.costo], [17, 11000])

  let lista = await s.dueno.ok('compras')
  assert.equal(lista[0].pagado, 50000)
  assert.equal((await s.dueno.call('pagarCompra', { compraId: compra.id, monto: 90000, cuenta: 'banco' })).status, 400)
  await s.dueno.ok('pagarCompra', { compraId: compra.id, monto: 32000, cuenta: 'banco' })
  const fin = await s.dueno.ok('finanzas', {})
  assert.deepEqual(
    fin.deudas.map((d) => d.saldo),
    [50000],
  )

  // Anular la compra saca el stock y los pagos.
  const otra = await s.dueno.ok('registrarCompra', {
    compra: {
      sucursalId: norte,
      items: [{ productoId: perfumeB, cantidad: 3, costo: 6000 }],
      pago: 18000,
      cuenta: 'efectivo',
    },
  })
  await s.dueno.ok('anularCompra', { id: otra.id })
  lista = await s.dueno.ok('compras')
  assert.equal(lista.find((c) => c.id === otra.id).estado, 'anulada')
  assert.equal(lista.find((c) => c.id === otra.id).sucursal, 'Sucursal 2')
  assert.equal((await s.dueno.ok('productos', { sucursalId: norte })).productos.find((p) => p.id === perfumeB).stock, 1)
})

test('caja por local: gastos del local y generales, saldos, y lo que puede hacer la encargada', async () => {
  const gastos = await s.dueno.ok('gastosFijos')
  const alquilerCentro = gastos.find((g) => g.nombre === 'Alquiler' && g.sucursal_id === centro)
  const alquilerNorte = gastos.find((g) => g.nombre === 'Alquiler' && g.sucursal_id === norte)
  const monotributo = gastos.find((g) => g.nombre === 'Monotributo')
  assert.equal(monotributo.sucursal_id, null)
  await s.dueno.ok('guardarGastoFijo', { gasto: { ...alquilerCentro, monto: 300000, dia_pago: 10 } })
  await s.dueno.ok('guardarGastoFijo', { gasto: { ...alquilerNorte, monto: 200000 } })
  await s.dueno.ok('guardarGastoFijo', { gasto: { ...monotributo, monto: 100000 } })

  // La encargada ve solo los gastos de su local y paga el alquiler desde su caja.
  const suyos = await s.encargada.ok('gastosFijos')
  assert.ok(suyos.every((g) => g.sucursal_id === centro))
  await s.encargada.ok('registrarMovimiento', {
    movimiento: {
      tipo: 'egreso',
      categoria: 'gasto_fijo',
      gastoFijoId: alquilerCentro.id,
      cuenta: 'banco',
      monto: 300000,
    },
  })
  assert.equal((await s.encargada.ok('gastosFijos')).find((g) => g.id === alquilerCentro.id).pagado_mes, 300000)
  const ajeno = await s.encargada.call('registrarMovimiento', {
    movimiento: { tipo: 'egreso', categoria: 'gasto_fijo', gastoFijoId: alquilerNorte.id, cuenta: 'banco', monto: 1 },
  })
  assert.equal(ajeno.status, 403)
  const retiro = await s.encargada.call('registrarMovimiento', {
    movimiento: { tipo: 'egreso', categoria: 'retiro', cuenta: 'efectivo', monto: 1 },
  })
  assert.equal(retiro.status, 403)
  await s.encargada.ok('registrarMovimiento', {
    movimiento: {
      tipo: 'egreso',
      categoria: 'gasto_variable',
      cuenta: 'efectivo',
      monto: 15000,
      descripcion: 'Bolsas y moños',
    },
  })
  // Gasto variable en el otro local, cargado por el dueño.
  await s.dueno.ok('registrarMovimiento', {
    movimiento: { sucursalId: norte, tipo: 'egreso', categoria: 'gasto_variable', cuenta: 'efectivo', monto: 5000 },
  })
  const aporte = await s.dueno.ok('registrarMovimiento', {
    movimiento: { sucursalId: centro, tipo: 'ingreso', categoria: 'aporte', cuenta: 'efectivo', monto: 100000 },
  })
  const proveedorManual = await s.dueno.call('registrarMovimiento', {
    movimiento: { sucursalId: centro, tipo: 'egreso', categoria: 'pago_proveedor', cuenta: 'efectivo', monto: 1 },
  })
  assert.equal(proveedorManual.status, 400)

  // La encargada ve los gastos que se cargaron hoy en su local, sin saldos ni ventas (los números son del dueño).
  const suCaja = await s.encargada.ok('caja', {})
  assert.equal(suCaja.saldos, null)
  assert.ok(suCaja.movimientos.length > 0)
  assert.ok(suCaja.movimientos.every((m) => m.sucursal_id === centro && !m.venta_id && !m.compra_id))
  const { movimientos, saldos } = await s.dueno.ok('caja', { sucursalId: centro })
  const venta = movimientos.find((m) => m.categoria === 'venta')
  assert.equal((await s.encargada.call('borrarMovimiento', { id: venta.id })).body.error.code, 'no_se_puede')
  assert.equal((await s.encargada.call('borrarMovimiento', { id: aporte.id })).body.error.code, 'no_se_puede')
  // Irigoyen: efectivo +100.000 aporte −50.000 compra −15.000 bolsas · banco −32.000 −300.000 · MP +60.515
  assert.deepEqual(saldos, { efectivo: 35000, banco: -332000, mercado_pago: 60515 })
  await s.dueno.ok('borrarMovimiento', { id: aporte.id })
  assert.equal((await s.dueno.ok('caja', { sucursalId: centro })).saldos.efectivo, -65000)
  assert.equal((await s.dueno.ok('caja', { sucursalId: norte })).saldos.efectivo, -5000)
  assert.equal((await s.dueno.ok('caja', {})).saldos.efectivo, -70000)
})

test('finanzas: total con gastos generales y sueldo; por local, solo lo del local; comparación entre locales', async () => {
  await s.dueno.ok('guardarAjustes', {
    ajustes: { negocio: 'Giorgio', sueldo_dueno: 500000, iva_comision: 21, redondeo: 100 },
  })
  const f = await s.dueno.ok('finanzas', {})
  const r = f.resumen
  assert.equal(r.ventas, 65500)
  assert.equal(r.costoMercaderia, 26000)
  assert.equal(r.comisiones, 4985)
  assert.equal(r.contribucion, 65500 - 26000 - 4985)
  assert.equal(f.gastosFijos, 600000) // 300.000 + 200.000 alquileres + 100.000 monotributo
  assert.equal(f.gastosGenerales, 100000)
  assert.equal(r.fijos, 1100000)
  assert.equal(r.otrosEgresos, 20000)
  assert.equal(r.resultado, r.contribucion - 1100000 - 20000)
  assert.equal(r.equilibrio.ventas, Math.ceil(1100000 / (r.contribucion / 65500)))
  assert.equal(f.unidades, 3)
  const a = f.productos.find((p) => p.nombre === 'Perfume A 100 ml')
  assert.deepEqual([a.unidades, a.costo], [2, 20000])
  assert.equal(
    f.productos.reduce((s2, p) => s2 + p.ventas, 0),
    65500,
  )
  assert.deepEqual(
    f.dias.map((d) => d.total),
    [65500],
  )
  assert.ok(f.stock.costo > 0)

  // Irigoyen: su alquiler y sus gastos variables, sin monotributo ni sueldo.
  const c = await s.dueno.ok('finanzas', { sucursalId: centro })
  assert.deepEqual(
    [c.resumen.ventas, c.resumen.fijos, c.resumen.otrosEgresos, c.sueldoDueno],
    [65500, 300000, 15000, 0],
  )
  assert.equal(c.resumen.resultado, c.resumen.contribucion - 300000 - 15000)
  assert.equal(c.deudas.length, 1)
  const n = await s.dueno.ok('finanzas', { sucursalId: norte })
  assert.deepEqual([n.resumen.ventas, n.resumen.fijos, n.resumen.equilibrio.posible], [0, 200000, false])
  assert.equal(n.deudas.length, 0)

  const [lc, ln] = f.porLocal
  assert.deepEqual([lc.nombre, lc.ventas, lc.fijos, lc.variables], ['Irigoyen', 65500, 300000, 15000])
  assert.equal(lc.resultado, c.resumen.resultado)
  assert.deepEqual([ln.nombre, ln.resultado], ['Sucursal 2', -205000])
  // La suma de los locales menos generales y sueldo da el total.
  assert.equal(lc.resultado + ln.resultado - 100000 - 500000, r.resultado)
})

test('locales: el dueño los renombra y no puede quedarse sin ninguno activo', async () => {
  await s.dueno.ok('guardarSucursal', { sucursal: { id: norte, nombre: 'Junín', direccion: 'Junín 1200' } })
  assert.equal((await s.dueno.ok('inicio')).sucursales.find((x) => x.id === norte).nombre, 'Junín')
  await s.dueno.ok('guardarSucursal', { sucursal: { id: norte, nombre: 'Junín', activo: false } })
  const ultimo = await s.dueno.call('guardarSucursal', { sucursal: { id: centro, nombre: 'Irigoyen', activo: false } })
  assert.equal(ultimo.status, 400)
  await s.dueno.ok('guardarSucursal', { sucursal: { id: norte, nombre: 'Junín', activo: true } })
})

test('usuarios: el dueño cambia la contraseña de un empleado y lo desactiva', async () => {
  const lista = await s.dueno.ok('usuarios')
  const ana = lista.find((u) => u.email === 'ana@mail.com')
  await s.dueno.ok('guardarUsuario', { usuario: { ...ana, password: 'nueva-clave-ana' } })
  assert.equal((await s.empleado.call('inicio')).status, 401)
  const ana2 = client(s.deps, { ip: '3.3.3.3' })
  await ana2.ok('ingresar', { email: 'ana@mail.com', password: 'nueva-clave-ana' })
  await s.dueno.ok('guardarUsuario', { usuario: { ...ana, activo: false } })
  assert.equal((await ana2.call('inicio')).status, 401)
  const yo = lista.find((u) => u.rol === 'dueno')
  assert.equal((await s.dueno.call('guardarUsuario', { usuario: { ...yo, rol: 'vendedor' } })).status, 400)
  // Vendedor sin local: no se puede.
  const sinLocal = await s.dueno.call('guardarUsuario', {
    usuario: { nombre: 'Z', email: 'z@mail.com', rol: 'vendedor', password: '12345678' },
  })
  assert.equal(sinLocal.body.error.code, 'sucursal')
  // Pasar a Beto al otro local le cierra la sesión.
  const beto = lista.find((u) => u.email === 'beto@mail.com')
  assert.equal(beto.sucursal, 'Junín')
  await s.dueno.ok('guardarUsuario', { usuario: { ...beto, sucursal_id: centro } })
  assert.equal((await s.vendedorNorte.call('inicio')).status, 401)
})

let vendedora
test('QA: alta de una vendedora nueva para las pruebas siguientes', async () => {
  await s.dueno.ok('guardarUsuario', {
    usuario: {
      nombre: 'Carla',
      email: 'carla@mail.com',
      rol: 'vendedor',
      sucursal_id: centro,
      password: 'clave-carla-1',
    },
  })
  vendedora = client(s.deps, { ip: '6.6.6.6' })
  await vendedora.ok('ingresar', { email: 'carla@mail.com', password: 'clave-carla-1' })
})

test('QA: no se vende un producto pausado ni con un medio pausado, ni con fecha futura', async () => {
  const p = (await s.dueno.ok('guardarProducto', { producto: { nombre: 'Pausado', precio: 100, activo: true } })).id
  await s.dueno.ok('guardarProducto', { producto: { id: p, nombre: 'Pausado', precio: 100, activo: false } })
  const venta = (extra) =>
    vendedora.call('registrarVenta', {
      venta: { medioPagoId: efectivoId, items: [{ productoId: perfumeA, cantidad: 1, precio: 100 }], ...extra },
    })
  const pausado = await vendedora.call('registrarVenta', {
    venta: { medioPagoId: efectivoId, items: [{ productoId: p, cantidad: 1, precio: 100 }] },
  })
  assert.equal(pausado.body.error.code, 'producto_pausado')
  assert.equal((await venta({ fecha: '2099-01-01' })).body.error.message, 'La fecha no puede ser posterior a hoy.')
  assert.equal((await venta({ fecha: '2026-02-31' })).body.error.message, 'Revisá la fecha.')
  const { medios } = await s.dueno.ok('inicio')
  const ef = medios.find((m) => m.id === efectivoId)
  await s.dueno.ok('guardarMedio', { medio: { ...ef, activo: false } })
  assert.equal((await venta({})).body.error.code, 'medio_invalido')
  await s.dueno.ok('guardarMedio', { medio: { ...ef, activo: true } })
  const traspaso = await s.dueno.call('registrarTraspaso', {
    traspaso: {
      origenId: centro,
      destinoId: norte,
      fecha: '2099-01-01',
      items: [{ productoId: perfumeA, cantidad: 1 }],
    },
  })
  assert.equal(traspaso.status, 400)
})

test('QA: si el local del vendedor se cierra, recibe un aviso claro', async () => {
  await s.dueno.ok('guardarSucursal', { sucursal: { id: centro, nombre: 'Irigoyen', activo: false } })
  const r = await vendedora.call('registrarVenta', {
    venta: { medioPagoId: efectivoId, items: [{ productoId: perfumeA, cantidad: 1, precio: 100 }] },
  })
  assert.equal(r.body.error.code, 'local_cerrado')
  await s.dueno.ok('guardarSucursal', { sucursal: { id: centro, nombre: 'Irigoyen', activo: true } })
})

test('recuperar contraseña: solo el dueño, con el código de configuración; cierra sus otras sesiones', async () => {
  const c = client(s.deps, { ip: '7.7.7.7' })
  const mal = await c.call('recuperar', { email: 'giorgio@mail.com', codigo: 'otro', password: 'nueva-clave-1' })
  assert.deepEqual([mal.status, mal.body.error.code], [401, 'recuperar'])
  // Un encargado no puede usarlo aunque tenga el código: mismo mensaje.
  const enc = await c.call('recuperar', {
    email: 'laura@mail.com',
    codigo: CONFIG.setupCode,
    password: 'nueva-clave-1',
  })
  assert.equal(enc.body.error.code, 'recuperar')
  const corta = await c.call('recuperar', { email: 'giorgio@mail.com', codigo: CONFIG.setupCode, password: '123' })
  assert.equal(corta.body.error.code, 'contrasena')
  const ok = await c.ok('recuperar', { email: 'Giorgio@Mail.com', codigo: CONFIG.setupCode, password: 'nueva-clave-1' })
  assert.equal(ok.usuario.rol, 'dueno')
  assert.equal((await c.call('inicio')).status, 200)
  assert.equal((await s.dueno.call('inicio')).status, 401)
  const viejo = await client(s.deps, { ip: '8.8.8.8' }).call('ingresar', {
    email: 'giorgio@mail.com',
    password: 'clave-dueno-1',
  })
  assert.equal(viejo.status, 401)
  await client(s.deps, { ip: '8.8.8.9' }).ok('ingresar', { email: 'giorgio@mail.com', password: 'nueva-clave-1' })
})

test('recuperar contraseña: límite de intentos', async () => {
  const c = client(s.deps, { ip: '9.9.9.9' })
  for (let i = 0; i < 10; i++)
    await c.call('recuperar', { email: 'giorgio@mail.com', codigo: 'x', password: '12345678' })
  const r = await c.call('recuperar', { email: 'giorgio@mail.com', codigo: CONFIG.setupCode, password: '12345678' })
  assert.equal(r.status, 429)
})

test('venta libre (sin producto) y venta fiada con cobros parciales', async () => {
  const yo = client(s.deps, { ip: '10.0.0.1' })
  await yo.ok('ingresar', { email: 'giorgio@mail.com', password: 'nueva-clave-1' })
  const { medios } = await yo.ok('inicio')
  const mp = medios.find((m) => m.nombre === 'Mercado Pago').id
  const libre = await vendedora.ok('registrarVenta', {
    venta: { medioPagoId: efectivoId, items: [{ nombre: 'Envoltorio de regalo', precio: 1500 }] },
  })
  const [item] = await s.sql.query('select producto_id, nombre, costo_unit from venta_items where venta_id = $1', [
    libre.id,
  ])
  assert.deepEqual(item, { producto_id: null, nombre: 'Envoltorio de regalo', costo_unit: 0 })
  assert.equal(
    (
      await vendedora.call('registrarVenta', {
        venta: { medioPagoId: efectivoId, items: [{ nombre: ' ', precio: 1 }] },
      })
    ).body.error.code,
    'libre_sin_concepto',
  )

  const sinCliente = await vendedora.call('registrarVenta', {
    venta: { fiada: true, items: [{ productoId: perfumeA, cantidad: 1, precio: 30000 }] },
  })
  assert.equal(sinCliente.body.error.code, 'fiado_sin_cliente')
  const fiada = await vendedora.ok('registrarVenta', {
    venta: {
      fiada: true,
      cliente: 'Marta',
      telefono: '3794 11-22',
      items: [{ productoId: perfumeA, cantidad: 1, precio: 30000 }],
    },
  })
  assert.equal((await s.sql.query('select count(*)::int as n from caja where venta_id = $1', [fiada.id]))[0].n, 0)
  let fiados = await vendedora.ok('fiados', {})
  assert.deepEqual(
    fiados.map((f) => [f.cliente, f.total - f.cobrado, f.telefono]),
    [['Marta', 30000, '3794 1122']],
  )
  assert.equal(
    (await vendedora.call('cobrarFiado', { cobro: { ventaId: fiada.id, monto: 40000, medioPagoId: mp } })).status,
    400,
  )
  assert.equal(
    (await vendedora.ok('cobrarFiado', { cobro: { ventaId: fiada.id, monto: 10000, medioPagoId: efectivoId } })).saldo,
    20000,
  )
  assert.equal(
    (await vendedora.ok('cobrarFiado', { cobro: { ventaId: fiada.id, monto: 20000, medioPagoId: mp } })).saldo,
    0,
  )
  fiados = await vendedora.ok('fiados', {})
  assert.equal(fiados.length, 0)
  const [v] = await s.sql.query('select estado_pago, comision from ventas where id = $1', [fiada.id])
  // La comisión de MP corresponde solo a los 20.000 cobrados con MP: 1.258 + 264 de IVA.
  assert.deepEqual(v, { estado_pago: 'pagada', comision: 1258 + 264 })
  const caja = await s.sql.query('select monto, categoria from caja where venta_id = $1 order by monto', [fiada.id])
  assert.deepEqual(
    caja.map((c) => [c.monto, c.categoria]),
    [
      [10000, 'cobro_fiado'],
      [20000 - 1522, 'cobro_fiado'],
    ],
  )
  // Ya pagada: no se puede volver a cobrar. Anularla saca los cobros de la caja.
  assert.equal(
    (await vendedora.call('cobrarFiado', { cobro: { ventaId: fiada.id, monto: 1, medioPagoId: mp } })).body.error.code,
    'fiado_invalido',
  )
  await yo.ok('anularVenta', { id: fiada.id })
  assert.equal((await s.sql.query('select count(*)::int as n from caja where venta_id = $1', [fiada.id]))[0].n, 0)

  // Un vendedor de otro local no cobra fiados ajenos.
  const otra = await yo.ok('registrarVenta', {
    venta: { sucursalId: norte, fiada: true, cliente: 'Lucía', items: [{ nombre: 'Decant', precio: 5000 }] },
  })
  assert.equal(
    (await vendedora.call('cobrarFiado', { cobro: { ventaId: otra.id, monto: 1, medioPagoId: efectivoId } })).status,
    403,
  )
  const fin = await yo.ok('finanzas', {})
  assert.ok(fin.porCobrar >= 5000)
})

test('períodos: finanzas por día y semana reparten los gastos fijos; balance', async () => {
  const yo = client(s.deps, { ip: '10.0.0.3' })
  await yo.ok('ingresar', { email: 'giorgio@mail.com', password: 'nueva-clave-1' })
  const mesF = await yo.ok('finanzas', { periodo: 'mes', fecha: '2026-11-15' })
  const dia = await yo.ok('finanzas', { periodo: 'dia', fecha: '2026-11-15' })
  const semana = await yo.ok('finanzas', { periodo: 'semana', fecha: '2026-11-19' })
  assert.deepEqual([dia.desde, dia.hasta], ['2026-11-15', '2026-11-16'])
  assert.deepEqual([semana.desde, semana.hasta], ['2026-11-16', '2026-11-23']) // lunes a domingo
  assert.equal(dia.gastosFijos, Math.round(mesF.gastosFijos / 30))
  assert.equal(semana.gastosFijos, Math.round((mesF.gastosFijos * 7) / 30))
  assert.equal(dia.sueldoDueno, Math.round(mesF.sueldoDueno / 30))
  const hoy = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' })
  const b = await yo.ok('balance', { periodo: 'dia', fecha: hoy })
  assert.equal(b.balance, b.ventas - b.gastos)
  assert.ok(b.ventas > 0)
  // El balance es solo del dueño; el vendedor ve cuántas ventas se cargaron hoy, sin el total en pesos.
  assert.equal((await vendedora.call('balance', { periodo: 'dia', fecha: hoy })).status, 403)
  const iv = await vendedora.ok('inicio')
  assert.ok(iv.hoy.ventas > 0)
  assert.equal(iv.hoy.total, null)
  // Y solo las ventas de hoy, aunque pida otro período.
  assert.ok((await vendedora.ok('ventas', { periodo: 'mes', fecha: '2026-01-01' })).length > 0)
  const ventasDia = await yo.ok('ventas', { periodo: 'dia', fecha: hoy })
  assert.ok(
    ventasDia.every(
      (v) => String(v.fecha).slice(0, 10) === hoy || new Date(v.fecha).toISOString().slice(0, 10) === hoy,
    ),
  )
})

test('pagos mixtos: dos medios en una venta, cada uno a su cuenta con su comisión; seña al fiar', async () => {
  const { medios } = await vendedora.ok('inicio')
  const mp = medios.find((m) => m.nombre === 'Mercado Pago').id
  const mal = await vendedora.call('registrarVenta', {
    venta: {
      pagos: [{ medioPagoId: efectivoId, monto: 10000 }],
      items: [{ productoId: perfumeA, cantidad: 1, precio: 30000 }],
    },
  })
  assert.equal(mal.body.error.code, 'pagos_invalidos')
  const v = await vendedora.ok('registrarVenta', {
    venta: {
      cliente: 'Sofía',
      pagos: [
        { medioPagoId: efectivoId, monto: 10000 },
        { medioPagoId: mp, monto: 20000 },
      ],
      items: [{ productoId: perfumeA, cantidad: 1, precio: 30000 }],
    },
  })
  const [row] = await s.sql.query('select medio_nombre, comision, estado_pago from ventas where id = $1', [v.id])
  assert.deepEqual(row, { medio_nombre: 'Efectivo + Mercado Pago', comision: 1258 + 264, estado_pago: 'pagada' })
  const caja = await s.sql.query('select cuenta, monto from caja where venta_id = $1 order by cuenta', [v.id])
  assert.deepEqual(
    caja.map((c) => [c.cuenta, c.monto]),
    [
      ['efectivo', 10000],
      ['mercado_pago', 20000 - 1522],
    ],
  )
  assert.equal(
    (await vendedora.ok('fiados', {})).some((f) => f.id === v.id),
    false,
  )

  // Fiada con seña: paga 5.000 ahora y debe el resto.
  const f = await vendedora.ok('registrarVenta', {
    venta: {
      fiada: true,
      cliente: 'sofía',
      pagos: [{ medioPagoId: efectivoId, monto: 5000 }],
      items: [{ productoId: perfumeA, cantidad: 1, precio: 30000 }],
    },
  })
  const fiado = (await vendedora.ok('fiados', {})).find((x) => x.id === f.id)
  assert.equal(fiado.total - fiado.cobrado, 25000)
  const todoPagado = await vendedora.call('registrarVenta', {
    venta: {
      fiada: true,
      cliente: 'X',
      pagos: [{ medioPagoId: efectivoId, monto: 30000 }],
      items: [{ productoId: perfumeA, cantidad: 1, precio: 30000 }],
    },
  })
  assert.equal(todoPagado.body.error.code, 'pagos_invalidos')
})

test('clientes: se crean solos al vender, sin duplicar por mayúsculas, con historial y deuda', async () => {
  const lista = await vendedora.ok('clientes', {})
  const sofia = lista.find((c) => c.nombre === 'Sofía')
  assert.ok(sofia)
  assert.equal(lista.filter((c) => c.nombre.toLowerCase() === 'sofía').length, 1)
  // El vendedor no ve cuánto compró en total cada cliente (eso es del dueño); sí lo que debe, para cobrarle.
  assert.deepEqual([sofia.compras, sofia.total, sofia.debe], [2, null, 25000])
  const ficha = await vendedora.ok('cliente', { id: sofia.id })
  assert.equal(ficha.compras.length, 2)
  // El vendedor no edita clientes; la encargada sí.
  assert.equal((await vendedora.call('guardarCliente', { cliente: { id: sofia.id, nombre: 'S' } })).status, 403)
  const yo = client(s.deps, { ip: '10.0.0.10' })
  await yo.ok('ingresar', { email: 'giorgio@mail.com', password: 'nueva-clave-1' })
  await yo.ok('guardarCliente', { cliente: { id: sofia.id, nombre: 'Sofía Ramírez', telefono: '3794 555-000' } })
  const [v] = await s.sql.query('select distinct cliente from ventas where cliente_id = $1', [sofia.id])
  assert.equal(v.cliente, 'Sofía Ramírez')
})

test('fotos: se guardan con el producto (sin Blob, embebidas) y se validan', async () => {
  const yo = client(s.deps, { ip: '10.0.0.11' })
  await yo.ok('ingresar', { email: 'giorgio@mail.com', password: 'nueva-clave-1' })
  const png =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
  const { url } = await yo.ok('subirFoto', { imagen: png })
  assert.equal(url, png)
  assert.equal((await vendedora.call('subirFoto', { imagen: png })).status, 403)
  assert.equal((await yo.call('subirFoto', { imagen: 'data:text/html;base64,PHNjcmlwdD4=' })).status, 400)
  const p = (await yo.ok('guardarProducto', { producto: { nombre: 'Con foto', precio: 1, foto: url } })).id
  assert.equal((await vendedora.ok('productos')).productos.find((x) => x.id === p).foto, url)
  const mala = await yo.call('guardarProducto', { producto: { nombre: 'X', precio: 1, foto: 'javascript:alert(1)' } })
  assert.equal(mala.status, 400)
})

test('abrir y cerrar caja: arqueo a ciegas para el empleado; el dueño ve el resumen y la diferencia', async () => {
  const yo = client(s.deps, { ip: '10.0.0.12' })
  await yo.ok('ingresar', { email: 'giorgio@mail.com', password: 'nueva-clave-1' })
  // La vendedora abre contando 50.000: la diferencia con el sistema queda anotada.
  await vendedora.ok('abrirCaja', { contado: 50000 })
  assert.equal((await vendedora.call('abrirCaja', { contado: 0 })).body.error.code, 'caja_abierta')
  await vendedora.ok('registrarVenta', {
    venta: { medioPagoId: efectivoId, items: [{ nombre: 'Decant suelto', precio: 4000 }] },
  })
  // Ella no ve cuánto debería haber ni los totales del turno.
  const suyo = await vendedora.ok('turno', {})
  assert.equal(suyo.esperado, null)
  assert.ok(suyo.turno.id && !('ventas' in suyo.turno))
  // El dueño sí.
  const t = await yo.ok('turno', { sucursalId: centro })
  assert.equal(t.esperado, 50000 + 4000)
  assert.deepEqual([t.turno.ventas, t.turno.efectivoEntro], [4000, 4000])
  assert.ok(t.turno.porMedio.some((m) => m.medio === 'Efectivo' && m.total === 4000))
  // Al cerrar faltan 500: ella solo recibe "listo"; la diferencia queda para el dueño.
  const cierre = await vendedora.ok('cerrarCaja', { contado: t.esperado - 500, nota: 'Cambio mal dado' })
  assert.deepEqual(cierre, { ok: true })
  const [falta] = await s.sql.query(
    "select tipo, monto from caja where categoria = 'diferencia_caja' order by created_at desc limit 1",
  )
  assert.deepEqual(falta, { tipo: 'egreso', monto: 500 })
  assert.equal((await yo.ok('turno', { sucursalId: centro })).esperado, t.esperado - 500)
  assert.equal((await vendedora.call('cerrarCaja', { contado: 0 })).body.error.code, 'caja_cerrada')
  assert.equal((await vendedora.call('turnos', {})).status, 403)
  const turnos = await yo.ok('turnos', { sucursalId: centro })
  assert.deepEqual([turnos[0].nota, turnos[0].contado - turnos[0].esperado], ['Cambio mal dado', -500])
  // Reporte por empleado en finanzas.
  const fin = await yo.ok('finanzas', {})
  assert.ok(fin.porEmpleado.some((e) => e.nombre === 'Carla' && e.cantidad > 0))
})

test('permisos editables: el dueño personaliza a un vendedor y el servidor lo respeta al instante', async () => {
  const yo = client(s.deps, { ip: '10.0.0.20' })
  await yo.ok('ingresar', { email: 'giorgio@mail.com', password: 'nueva-clave-1' })
  const carla = (await yo.ok('usuarios')).find((u) => u.email === 'carla@mail.com')
  assert.equal(carla.personalizado, false)
  assert.equal(carla.puede.ver_totales, false)
  // Antes: no ve el balance ni cuenta stock; sí ingresa mercadería.
  assert.equal((await vendedora.call('balance', {})).status, 403)
  assert.equal((await vendedora.call('moverStock', { productoId: perfumeA, tipo: 'ajuste', cantidad: 3 })).status, 403)
  // El dueño le da totales y conteo, y le saca ingresar mercadería.
  await yo.ok('guardarUsuario', {
    usuario: { ...carla, puede: { ...carla.puede, ver_totales: true, contar_stock: true, ingresar_stock: false } },
  })
  const editada = (await yo.ok('usuarios')).find((u) => u.email === 'carla@mail.com')
  assert.deepEqual(editada.permisos, { ver_totales: true, contar_stock: true, ingresar_stock: false })
  assert.equal(editada.personalizado, true)
  // Sin volver a entrar, ya rige.
  assert.equal((await vendedora.call('balance', {})).status, 200)
  assert.notEqual((await vendedora.ok('inicio')).hoy.total, null)
  assert.equal((await vendedora.ok('inicio')).usuario.puede.contar_stock, true)
  assert.equal((await vendedora.call('moverStock', { productoId: perfumeA, tipo: 'ajuste', cantidad: 3 })).status, 200)
  assert.equal((await vendedora.call('moverStock', { productoId: perfumeA, tipo: 'ingreso', cantidad: 1 })).status, 403)
  // Lo que no se le dio sigue cerrado.
  assert.equal((await vendedora.call('finanzas', {})).status, 403)
  assert.equal((await vendedora.call('usuarios', {})).status, 403)
  // Cambiar el rol sin mandar permisos vuelve a los del rol nuevo.
  await yo.ok('guardarUsuario', { usuario: { ...editada, rol: 'encargado', puede: undefined } })
  const encargada = (await yo.ok('usuarios')).find((u) => u.email === 'carla@mail.com')
  assert.deepEqual(encargada.permisos, {})
  assert.equal(encargada.puede.gastos, true)
  // Con permiso de finanzas, un encargado ve solo su local.
  await yo.ok('guardarUsuario', { usuario: { ...encargada, puede: { ...encargada.puede, finanzas: true } } })
  const otra = client(s.deps, { ip: '10.0.0.21' })
  await otra.ok('ingresar', { email: 'carla@mail.com', password: 'clave-carla-1' })
  const fin = await otra.ok('finanzas', { sucursalId: norte })
  assert.equal(fin.sucursalId, centro)
  assert.ok(fin.porLocal.every((l) => l.id === centro))
})
