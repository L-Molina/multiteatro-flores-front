/* Cliente HTTP único contra el backend Spring Boot.

   El frontend es una SPA: todas las llamadas salen del navegador y el backend
   tiene CORS habilitado para el origen de Vite. La URL se puede cambiar con
   VITE_API_URL (ver .env.example).

   El token se guarda en sessionStorage por defecto (sobrevive a recargar la
   página, no a cerrar la pestaña). Si el usuario marca "Mantener mi sesión
   iniciada" se guarda en localStorage (sobrevive a cerrar el navegador).
   Al recargar, AuthContext llama a GET /api/auth/me para rehidratar la
   identidad. Si el backend se reinicia, el token deja de existir y el 401
   limpia la sesión local. */

export const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8080/api').replace(
  /\/$/,
  '',
)

const TOKEN_KEY = 'multiteatro.token'

/* Evento que escucha AuthContext para limpiar el usuario cuando el backend
   rechaza un token en cualquier request (sesión vencida o backend reiniciado). */
export const SESION_EXPIRADA_EVENT = 'multiteatro:sesion-expirada'

const almacenamientoLocal = typeof window !== 'undefined' ? window.localStorage : null
const almacenamientoSesion = typeof window !== 'undefined' ? window.sessionStorage : null

function leerToken(storage) {
  try {
    return storage?.getItem(TOKEN_KEY) || null
  } catch {
    return null
  }
}

function escribirToken(storage, value) {
  try {
    if (!storage) return
    if (value) storage.setItem(TOKEN_KEY, value)
    else storage.removeItem(TOKEN_KEY)
  } catch {
    // Storage deshabilitado (modo privado, permisos): la sesión sigue en memoria.
  }
}

/* Al cargar el módulo se rehidrata el token para que cualquier request que se
   dispare antes del /auth/me ya viaje autenticada. */
let token = leerToken(almacenamientoLocal) || leerToken(almacenamientoSesion)

export function setToken(value, { persist = false } = {}) {
  token = value || null

  if (!token) {
    escribirToken(almacenamientoLocal, null)
    escribirToken(almacenamientoSesion, null)
    return
  }

  if (persist) {
    escribirToken(almacenamientoLocal, token)
    escribirToken(almacenamientoSesion, null)
  } else {
    escribirToken(almacenamientoSesion, token)
    escribirToken(almacenamientoLocal, null)
  }
}

export function getToken() {
  return token
}

export function clearToken() {
  setToken(null)
}

function sesionExpirada() {
  setToken(null)
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SESION_EXPIRADA_EVENT))
  }
}

/* Solo se limpia cuando el request llevaba token y ese token sigue siendo el
   actual: así un 401 tardío de una request vieja no cierra una sesión nueva.
   El 401 del propio login (credenciales incorrectas) tampoco toca la sesión. */
function manejarNoAutorizado(response, tokenEnviado) {
  if (response.status === 401 && tokenEnviado && token === tokenEnviado) {
    sesionExpirada()
  }
}

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
    this.code = data?.code
  }
}

/* El backend responde los errores como JSON ({ code, message, ... }). Si por
   algún motivo llegara texto plano, se conserva tal cual. */
async function parseBody(response) {
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

export async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const tokenEnviado = auth ? token : null
  if (tokenEnviado) headers.Authorization = `Bearer ${tokenEnviado}`

  let response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
    })
  } catch {
    throw new ApiError(
      'No pudimos conectar con el servidor. Verificá que el backend esté corriendo en el puerto 8080.',
      0,
      null,
    )
  }

  const data = await parseBody(response)

  if (!response.ok) {
    manejarNoAutorizado(response, tokenEnviado)
    const message =
      (typeof data === 'string' && data.trim()) ||
      data?.message ||
      data?.error ||
      `La operación falló (HTTP ${response.status}).`
    throw new ApiError(message, response.status, data)
  }

  return data
}

/* Subida multipart. No se fija Content-Type: el navegador agrega el boundary
   que corresponde a FormData. */
export async function upload(path, file) {
  const headers = { Accept: 'application/json' }
  const tokenEnviado = token
  if (tokenEnviado) headers.Authorization = `Bearer ${tokenEnviado}`

  const form = new FormData()
  form.append('archivo', file)

  let response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers,
      body: form,
      cache: 'no-store',
    })
  } catch {
    throw new ApiError(
      'No pudimos conectar con el servidor. Verificá que el backend esté corriendo en el puerto 8080.',
      0,
      null,
    )
  }

  const data = await parseBody(response)

  if (!response.ok) {
    manejarNoAutorizado(response, tokenEnviado)
    const message =
      (typeof data === 'string' && data.trim()) ||
      data?.message ||
      data?.error ||
      `No pudimos subir el archivo (HTTP ${response.status}).`
    throw new ApiError(message, response.status, data)
  }

  return data
}

/* Descarga autenticada de un archivo (por ejemplo, el comprobante). El token
   viaja en el header, por eso no se puede usar un <a href> directo. */
export async function blob(path) {
  const headers = { Accept: '*/*' }
  const tokenEnviado = token
  if (tokenEnviado) headers.Authorization = `Bearer ${tokenEnviado}`

  let response
  try {
    response = await fetch(`${API_BASE}${path}`, { headers, cache: 'no-store' })
  } catch {
    throw new ApiError(
      'No pudimos conectar con el servidor. Verificá que el backend esté corriendo en el puerto 8080.',
      0,
      null,
    )
  }

  if (!response.ok) {
    manejarNoAutorizado(response, tokenEnviado)
    const data = await parseBody(response)
    const message =
      (typeof data === 'string' && data.trim()) ||
      data?.message ||
      data?.error ||
      `No pudimos descargar el archivo (HTTP ${response.status}).`
    throw new ApiError(message, response.status, data)
  }

  return response.blob()
}

export const api = {
  get: (path, options) => request(path, { ...options, method: 'GET' }),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
  delete: (path, options) => request(path, { ...options, method: 'DELETE' }),
  upload,
  blob,
}
