import { useState } from 'react'
import { Lock, LockOpen } from 'lucide-react'
import { useApp, useData } from '../lib/app.jsx'
import { money } from '../lib/format.js'
import { Button, ErrorText, Field, Modal, MoneyInput, cardClass, inputClass } from './ui.jsx'

const hora = (iso) =>
  new Date(iso).toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Argentina/Buenos_Aires',
  })

/**
 * Abrir y cerrar caja, como en Treinta: al abrir se cuenta el efectivo del cajón; al cerrar se ve el resumen del turno
 * (ventas por medio de pago, gastos) y se vuelve a contar. Si no coincide, la diferencia queda anotada en la caja.
 * Funciona por local: el dueño tiene que tener un local elegido.
 */
export default function CajaDelDia() {
  const { dueno, puede, sucursal, nombreLocal } = useApp()
  const { data } = useData(sucursal ? 'turno' : null)
  const [modo, setModo] = useState(null) // abrir | cerrar
  if (!sucursal) {
    return dueno ? (
      <p className="mt-4 text-sm text-mute-ink">Elegí un local arriba para abrir o cerrar su caja.</p>
    ) : null
  }
  if (!data) return null
  const t = data.turno
  return (
    <section aria-labelledby="turno" className={`${cardClass} mt-4 p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className={`grid size-10 shrink-0 place-items-center rounded-full ${t ? 'bg-ok/15 text-ok' : 'bg-ink/10 text-mute-ink'}`}
          >
            {t ? <LockOpen size={18} strokeWidth={1.8} /> : <Lock size={18} strokeWidth={1.8} />}
          </span>
          <div className="min-w-0">
            <h2 id="turno" className="font-semibold">
              {t ? 'Caja abierta' : 'Caja cerrada'} · {nombreLocal(sucursal)}
            </h2>
            <p className="text-sm text-mute-ink">
              {t
                ? `Desde las ${hora(t.abierto_at)}${t.abrio ? `, la abrió ${t.abrio}` : ''}${puede('ver_caja') && t.ventas != null ? ` · vendido ${money(t.ventas)}` : ''}`
                : data.ultimo
                  ? `Última vez cerrada a las ${hora(data.ultimo.cerrado_at)}${data.ultimo.cerro ? ` por ${data.ultimo.cerro}` : ''}`
                  : 'Abrila al empezar el día, contando el efectivo del cajón.'}
            </p>
          </div>
        </div>
        {puede('arqueo') && (
          <Button
            variant={t ? 'secondary' : 'primary'}
            onClick={() => setModo(t ? 'cerrar' : 'abrir')}
            className="min-h-11 px-4"
          >
            {t ? 'Cerrar caja' : 'Abrir caja'}
          </Button>
        )}
      </div>
      <Arqueo modo={modo} datos={data} onClose={() => setModo(null)} />
    </section>
  )
}

function Arqueo({ modo, datos, onClose }) {
  const { run, sucursal } = useApp()
  const [contado, setContado] = useState('')
  const [nota, setNota] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [cierre, setCierre] = useState(null)
  const t = datos.turno
  // Arqueo a ciegas: los empleados cuentan sin ver cuánto debería haber (eso lo ve el dueño, con la diferencia).
  const ciego = datos.esperado === null
  const diferencia = ciego || contado === '' ? null : Number(contado) - datos.esperado
  const close = () => {
    setContado('')
    setNota('')
    setError(null)
    setCierre(null)
    onClose()
  }

  async function onSubmit(event) {
    event.preventDefault()
    if (contado === '') return setError('Escribí cuánta plata en efectivo hay en el cajón.')
    setBusy(true)
    const accion = modo === 'abrir' ? 'abrirCaja' : 'cerrarCaja'
    const { ok, result } = await run(
      accion,
      { sucursalId: sucursal, contado: Number(contado), nota },
      modo === 'abrir' ? 'Caja abierta' : undefined,
    )
    setBusy(false)
    if (!ok) return
    if (modo === 'abrir') close()
    else setCierre(result)
  }

  return (
    <Modal open={Boolean(modo)} title={modo === 'abrir' ? 'Abrir caja' : 'Cerrar caja'} onClose={close}>
      {cierre ? (
        <div className="space-y-4">
          <p className="text-[1.125rem] font-semibold">Caja cerrada.</p>
          {ciego ? (
            <p className="text-mute-ink">Listo, quedó guardado lo que contaste. El dueño ve el resumen del día.</p>
          ) : (
            <>
              <ResumenTurno t={cierre} />
              <p className={`font-semibold ${cierre.diferencia === 0 ? 'text-ok' : 'text-danger'}`}>
                {cierre.diferencia === 0
                  ? 'El efectivo coincide con el sistema.'
                  : cierre.diferencia > 0
                    ? `Sobraron ${money(cierre.diferencia)}: quedaron anotados en la caja.`
                    : `Faltaron ${money(-cierre.diferencia)}: quedaron anotados en la caja.`}
              </p>
            </>
          )}
          <Button onClick={close} className="w-full">
            Listo
          </Button>
        </div>
      ) : (
        <form noValidate onSubmit={onSubmit} className="space-y-5">
          {modo === 'cerrar' && t && !ciego && <ResumenTurno t={t} />}
          {ciego ? (
            <p className="text-mute-ink">Contá la plata en efectivo que hay en el cajón y escribí el total.</p>
          ) : (
            <p className="text-mute-ink">
              Según el sistema tendría que haber <strong className="text-ink">{money(datos.esperado)}</strong> en
              efectivo. Contá el cajón y escribí cuánto hay.
            </p>
          )}
          <Field id="arqueo-contado" label="Efectivo contado">
            <MoneyInput id="arqueo-contado" value={contado} onChange={setContado} />
          </Field>
          {diferencia !== null && diferencia !== 0 && (
            <p className="text-sm text-danger" aria-live="polite">
              {diferencia > 0 ? `Sobran ${money(diferencia)}.` : `Faltan ${money(-diferencia)}.`} Se va a anotar la
              diferencia en la caja.
            </p>
          )}
          {modo === 'cerrar' && (
            <Field
              id="arqueo-nota"
              label="Nota"
              optional
              hint="Si pasó algo con la plata (un cambio mal dado, un retiro), anotalo."
            >
              <input
                id="arqueo-nota"
                maxLength={200}
                value={nota}
                onChange={(e) => setNota(e.target.value)}
                className={inputClass}
              />
            </Field>
          )}
          <ErrorText>{error}</ErrorText>
          <Button type="submit" busy={busy} className="w-full">
            {modo === 'abrir' ? 'Abrir caja' : 'Cerrar caja'}
          </Button>
        </form>
      )}
    </Modal>
  )
}

function ResumenTurno({ t }) {
  return (
    <dl className="rounded-md border border-line p-4 text-[0.9375rem]">
      <div className="flex justify-between gap-4 py-1 font-semibold">
        <dt>Ventas del turno</dt>
        <dd className="tabular-nums">
          {money(t.ventas)} ({t.cantidad})
        </dd>
      </div>
      {t.porMedio.map((m) => (
        <div key={m.medio} className="flex justify-between gap-4 py-0.5 pl-3 text-sm">
          <dt className="text-mute-ink">{m.medio}</dt>
          <dd className="tabular-nums">{money(m.total)}</dd>
        </div>
      ))}
      {t.fiado > 0 && (
        <div className="flex justify-between gap-4 py-0.5 pl-3 text-sm">
          <dt className="text-mute-ink">Fiado</dt>
          <dd className="tabular-nums">{money(t.fiado)}</dd>
        </div>
      )}
      <div className="flex justify-between gap-4 py-1">
        <dt className="text-mute-ink">Gastos</dt>
        <dd className="tabular-nums">−{money(t.gastos)}</dd>
      </div>
      <div className="mt-1 flex justify-between gap-4 border-t border-line pt-2 text-sm">
        <dt className="text-mute-ink">Efectivo al abrir · entró · salió</dt>
        <dd className="tabular-nums">
          {money(t.inicial)} · +{money(t.efectivoEntro)} · −{money(t.efectivoSalio)}
        </dd>
      </div>
    </dl>
  )
}
