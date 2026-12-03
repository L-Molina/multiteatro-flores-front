/* Utilidades de formato y normalización compartidas por la UI.
   No contienen datos: todo lo que se muestra viene del backend. */

export function isoFromNow(days) {
  const d = new Date()
  d.setHours(12, 0, 0, 0)
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

export function formatFecha(iso, opts) {
  if (!iso) return ''
  const d = new Date(`${iso}T12:00:00`)
  const options = opts || { weekday: 'long', day: 'numeric', month: 'long' }
  const txt = d.toLocaleDateString('es-AR', options)
  return txt.charAt(0).toUpperCase() + txt.slice(1)
}

export function formatARS(n) {
  return `$${Number(n || 0).toLocaleString('es-AR')}`
}

export const filaLetra = (i) => String.fromCharCode(65 + i)

/* Normaliza el identificador de una butaca para poder comparar formatos
   distintos ("B1", "B-1", "b 1") entre compras, reservas y el plano. */
export const normalizarButaca = (id) =>
  String(id).replace(/[^a-z0-9]/gi, '').toUpperCase()

export function precioDe(obra, tipo) {
  if (!obra) return 0
  return tipo === 'vip' ? obra.vip : obra.precio
}
