import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import Logo from './components/Logo.jsx'
import { useApp } from './lib/app.jsx'
import { FIADOS_ACTIVOS } from './lib/config.js'
import Login from './pages/Login.jsx'
import Inicio from './pages/Inicio.jsx'
import Ventas from './pages/Ventas.jsx'
import NuevaVenta from './pages/NuevaVenta.jsx'
import Productos from './pages/Productos.jsx'
import ProductoForm from './pages/ProductoForm.jsx'
import Ajustes from './pages/Ajustes.jsx'

// Lo que no usan los vendedores se descarga recién cuando se entra.
const Compras = lazy(() => import('./pages/Compras.jsx'))
const NuevaCompra = lazy(() => import('./pages/NuevaCompra.jsx'))
const Caja = lazy(() => import('./pages/Caja.jsx'))
const Traspasos = lazy(() => import('./pages/Traspasos.jsx'))
const Guia = lazy(() => import('./pages/Guia.jsx'))
const Fiados = lazy(() => import('./pages/Fiados.jsx'))
const Clientes = lazy(() => import('./pages/Clientes.jsx'))
const Equipo = lazy(() => import('./pages/Equipo.jsx'))
const Finanzas = lazy(() => import('./pages/Finanzas.jsx'))
const Calculadoras = lazy(() => import('./pages/Calculadoras.jsx'))

function Loading() {
  return (
    <div className="grid min-h-svh place-items-center bg-ink text-paper">
      <div className="animate-pulse">
        <Logo />
      </div>
    </div>
  )
}

export default function App() {
  const { usuario, dueno, puede, inicio } = useApp()
  if (usuario === undefined) return <Loading />
  if (!usuario) return <Login />
  if (!inicio) return <Loading />

  const soloDueno = (element) => (dueno ? element : <Navigate to="/" replace />)
  // Pantallas según los permisos de cada usuario (el dueño los personaliza en Equipo).
  const con = (element, ...permisos) => (puede(...permisos) ? element : <Navigate to="/" replace />)
  return (
    <Suspense fallback={<p className="p-10 text-mute-ink">Cargando…</p>}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Inicio />} />
          <Route path="ventas" element={<Ventas />} />
          <Route path="ventas/nueva" element={<NuevaVenta />} />
          <Route path="productos" element={<Productos />} />
          <Route path="productos/:id" element={con(<ProductoForm />, 'productos')} />
          <Route path="compras" element={con(<Compras />, 'compras')} />
          <Route path="compras/nueva" element={con(<NuevaCompra />, 'compras')} />
          <Route path="caja" element={con(<Caja />, 'gastos', 'ver_caja')} />
          <Route path="traspasos" element={con(<Traspasos />, 'traspasos')} />
          <Route path="finanzas" element={con(<Finanzas />, 'finanzas')} />
          <Route path="calculadoras" element={con(<Calculadoras />, 'finanzas')} />
          <Route path="fiados" element={FIADOS_ACTIVOS ? <Fiados /> : <Navigate to="/" replace />} />
          <Route path="clientes" element={<Clientes />} />
          <Route path="equipo" element={soloDueno(<Equipo />)} />
          <Route path="guia" element={<Guia />} />
          <Route path="ajustes" element={<Ajustes />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
