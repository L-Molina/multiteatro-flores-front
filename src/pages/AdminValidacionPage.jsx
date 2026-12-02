import { useState } from 'react'
import { api } from '../api/client'
import useDocumentTitle from '../hooks/useDocumentTitle'
import useToast from '../hooks/useToast'
import Toast from '../components/ui/Toast'

const ESTADOS = {
  VALIDA: {
    label: 'Entrada válida',
    icon: 'verified',
    className: 'border-primary/40 bg-primary-container/20 text-primary',
  },
  USADA: {
    label: 'Entrada ya utilizada',
    icon: 'history',
    className: 'border-secondary/40 bg-secondary/10 text-secondary',
  },
  CANCELADA: {
    label: 'Entrada cancelada',
    icon: 'cancel',
    className: 'border-tertiary/40 bg-tertiary-container/20 text-tertiary',
  },
  INVALIDA: {
    label: 'Código inválido',
    icon: 'error',
    className: 'border-tertiary/40 bg-tertiary-container/20 text-tertiary',
  },
}

function normalizarResultado(data) {
  const raw = String(
    data?.estado ?? data?.status ?? data?.resultado ?? data?.result ?? data?.code ?? '',
  )
    .trim()
    .toUpperCase()

  if (raw.includes('YA_USADA') || raw.includes('USADA') || raw.includes('UTILIZADA')) {
    return 'USADA'
  }
  if (raw.includes('CANCELADA') || raw.includes('ANULADA')) {
    return 'CANCELADA'
  }
  if (['VALIDA', 'VALIDO', 'OK', 'CONFIRMADA', 'CONFIRMADO'].includes(raw)) {
    return 'VALIDA'
  }

  const msg = String(data?.message ?? data?.mensaje ?? '').toLowerCase()
  if (msg.includes('ya util') || msg.includes('ya usada') || msg.includes('usad')) {
    return 'USADA'
  }
  if (msg.includes('cancel')) return 'CANCELADA'
  if (msg.includes('válid') || msg.includes('valid')) return 'VALIDA'
  return 'INVALIDA'
}

function detalleResultado(data) {
  if (!data || typeof data !== 'object') return []
  const asiento = data.asiento || data.butaca || {}
  const asientoTexto =
    data.asientoLabel ||
    data.ubicacion ||
    (data.butacaFila && data.butacaNumero
      ? `${data.butacaFila} • N° ${data.butacaNumero}`
      : asiento.fila && asiento.numero
        ? `${asiento.fila} • N° ${asiento.numero}`
        : null)
  const fechaFuncion = data.funcion?.fechaHora || data.funcionFechaHora

  return [
    ['Código', data.codigo || data.code || data.ticketCodigo],
    ['Obra', data.obraTitulo || data.obra?.titulo || data.funcion?.obra?.titulo],
    [
      'Función',
      data.funcionLabel ||
        (fechaFuncion
          ? new Date(fechaFuncion).toLocaleString('es-AR', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })
          : null),
    ],
    ['Sala', data.salaNombre || data.sala?.nombre || data.funcion?.sala?.nombre],
    ['Teatro', data.teatroNombre || data.funcion?.sala?.teatro?.nombre],
    ['Titular', data.titularNombre || data.titular?.nombre || data.compra?.titularNombre],
    ['Asiento', asientoTexto],
    ['Mensaje', data.message || data.mensaje],
  ].filter(([, value]) => value)
}

export default function AdminValidacionPage() {
  useDocumentTitle('Validación de entradas')
  const { message, tone, showToast } = useToast()
  const [codigo, setCodigo] = useState('')
  const [loading, setLoading] = useState(false)
  const [resultado, setResultado] = useState(null)

  const validar = async (event) => {
    event.preventDefault()
    const limpio = codigo.trim()
    if (!limpio) {
      showToast('Ingresá el código de la entrada.', 'error')
      return
    }
    setLoading(true)
    setResultado(null)
    try {
      const data = await api.post('/tickets/validar', { codigo: limpio })
      const estado = normalizarResultado(data)
      setResultado({
        estado,
        data,
        detalles: detalleResultado(data),
      })
    } catch (error) {
      const data = error?.data
      const estado = data ? normalizarResultado(data) : 'INVALIDA'
      setResultado({
        estado,
        data,
        detalles: detalleResultado(data),
        error: error?.message || 'No pudimos validar la entrada.',
      })
      showToast(error?.message || 'No pudimos validar la entrada.', 'error')
    } finally {
      setLoading(false)
    }
  }

  const estadoUi = resultado ? ESTADOS[resultado.estado] || ESTADOS.INVALIDA : null

  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-8 py-8 flex flex-col gap-6 page-enter">
      <header className="flex flex-col gap-2">
        <div className="flex items-center gap-2 text-secondary">
          <span className="material-symbols-outlined text-[1.2rem]">qr_code_scanner</span>
          <span className="text-xs uppercase tracking-wider font-bold">
            Control de acceso
          </span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-on-surface tracking-tight">
          Validar entrada
        </h1>
        <p className="text-sm text-on-surface-muted max-w-2xl leading-relaxed">
          Ingresá el código del ticket para verificar si la entrada es válida, ya fue
          utilizada o está cancelada.
        </p>
      </header>

      <section className="rounded-xl border border-panel-border bg-surface-card p-5 sm:p-6">
        <form className="flex flex-col sm:flex-row gap-3" onSubmit={validar}>
          <label className="flex-1 flex flex-col gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-muted">
              Código de entrada
            </span>
            <input
              type="text"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              placeholder="Ej.: TCK-8F3A2C1B9D"
              autoComplete="off"
              className="w-full px-4 py-3 rounded-lg bg-surface-dark border border-panel-border text-on-surface text-sm focus:outline-none focus:border-secondary transition-colors"
            />
          </label>
          <button
            type="submit"
            disabled={loading}
            className="sm:self-end inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-secondary hover:bg-secondary-hover text-[#071510] text-xs font-extrabold uppercase tracking-wider transition-colors disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-base">
              {loading ? 'hourglass_top' : 'verified'}
            </span>
            {loading ? 'Validando…' : 'Validar'}
          </button>
        </form>
      </section>

      {resultado && estadoUi ? (
        <section
          className={`rounded-xl border p-5 sm:p-6 flex flex-col gap-4 ${estadoUi.className}`}
          aria-live="polite"
        >
          <div className="flex items-start gap-3">
            <span className="material-symbols-outlined text-3xl shrink-0">{estadoUi.icon}</span>
            <div className="min-w-0">
              <h2 className="text-lg font-extrabold">{estadoUi.label}</h2>
              <p className="text-sm opacity-90 break-words">
                {resultado.error || resultado.data?.message || resultado.data?.mensaje || 'Respuesta recibida del servidor.'}
              </p>
            </div>
          </div>

          {resultado.detalles.length ? (
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
              {resultado.detalles.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 border-b border-current/10 pb-1">
                  <dt className="opacity-75 shrink-0">{label}</dt>
                  <dd className="font-semibold text-right break-words">{String(value)}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </section>
      ) : null}

      <Toast message={message} tone={tone} />
    </div>
  )
}
