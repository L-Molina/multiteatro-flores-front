import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AuthContext, ROLES, ROLES_GESTION, roleLabel } from './auth-context'
import {
  SESION_EXPIRADA_EVENT,
  api,
  clearToken,
  getToken,
  setToken,
} from '../api/client'
import { mapUsuario } from '../api/mappers'
import { normalizarEmail } from '../utils/validacion'

/* Sesión real contra POST /api/auth/login.

   El backend devuelve { token, usuario, expiraEn } y el token se manda como
   Authorization: Bearer en cada request. El token se guarda en sessionStorage
   por defecto (sobrevive a recargar) o en localStorage si el usuario marca
   "Mantener mi sesión iniciada" (sobrevive a cerrar el navegador).

   Al recargar, GET /api/auth/me rehidrata la identidad (nombre, email y rol).
   DNI, teléfono, localidad y el rol elegido en el formulario de registro son
   datos solo del frontend y no se recuperan tras una recarga.

   El backend guarda el registro como CLIENTE. El rol elegido en el formulario
   se aplica a la sesión local (comportamiento de la demo), como hacía el
   prototipo antes de conectarse a la API. */

const TEATROS_PUBLICOS = '/teatros'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [emailsRegistrados, setEmailsRegistrados] = useState([])
  const [initializing, setInitializing] = useState(true)
  const perfiles = useRef({})

  const completarPerfil = useCallback(async (usuarioBackend) => {
    const extra = perfiles.current[normalizarEmail(usuarioBackend.email)] || {}
    const base = mapUsuario(usuarioBackend, extra)
    if (extra.rol) base.rol = extra.rol

    // Un ADMIN no trae teatroId: se deriva del teatro público que lo tiene
    // como administrador. Es un dato de presentación para el panel.
    if (base.rol === ROLES.DUENO && base.teatroId == null) {
      try {
        const teatros = await api.get(TEATROS_PUBLICOS, { auth: false })
        const propio = (teatros || []).find(
          (teatro) => Number(teatro.admin?.id) === Number(base.id),
        )
        if (propio) {
          base.teatroId = Number(propio.id)
          base.teatroNombre = propio.nombre
        }
      } catch {
        // Si falla la consulta, el panel muestra "Sin teatro" y el backend
        // sigue aplicando sus permisos.
      }
    }

    setUser(base)
    return base
  }, [])

  /* Rehidratación: si hay token guardado, se valida contra el backend. Mientras
     tanto ProtectedRoute espera (initializing) para no redirigir al login. */
  useEffect(() => {
    let cancelado = false

    const rehidratar = async () => {
      const tokenInicial = getToken()
      if (!tokenInicial) {
        setInitializing(false)
        return
      }

      try {
        const data = await api.get('/auth/me')
        if (cancelado || getToken() !== tokenInicial) return
        if (data?.usuario) {
          await completarPerfil(data.usuario)
        } else {
          clearToken()
          setUser(null)
        }
      } catch (error) {
        if (cancelado || getToken() !== tokenInicial) return
        // El cliente ya limpia el token en un 401/403 (backend reiniciado o
        // sesión vencida). Ante un error temporal se conserva por si el
        // backend vuelve a estar disponible en la próxima recarga.
        if (error?.status === 401 || error?.status === 403) clearToken()
        setUser(null)
      } finally {
        if (!cancelado) setInitializing(false)
      }
    }

    rehidratar()

    return () => {
      cancelado = true
    }
  }, [completarPerfil])

  /* Si cualquier request posterior recibe 401, el cliente dispara este evento
     y acá se limpia el usuario para que ProtectedRoute redirija al login. */
  useEffect(() => {
    const onSesionExpirada = () => setUser(null)
    window.addEventListener(SESION_EXPIRADA_EVENT, onSesionExpirada)
    return () => window.removeEventListener(SESION_EXPIRADA_EVENT, onSesionExpirada)
  }, [])

  const login = useCallback(
    async (email, password, remember = false) => {
      const cleanEmail = normalizarEmail(email)
      try {
        const data = await api.post(
          '/auth/login',
          { email: cleanEmail, password: String(password || '') },
          { auth: false },
        )
        setToken(data.token, { persist: remember })
        const sesion = await completarPerfil(data.usuario)
        return { ok: true, user: sesion }
      } catch (error) {
        const mensaje =
          error?.status === 401
            ? 'Correo o contraseña incorrectos. Verificá los datos e intentá de nuevo.'
            : error?.message || 'No pudimos iniciar sesión.'
        return { ok: false, error: mensaje }
      }
    },
    [completarPerfil],
  )

  const register = useCallback(
    async (payload, remember = false) => {
      const cleanEmail = normalizarEmail(payload.email)
      try {
        const data = await api.post(
          '/auth/register',
          {
            name: payload.nombre,
            email: cleanEmail,
            password: String(payload.password || ''),
            rol: payload.rol,
          },
          { auth: false },
        )

        perfiles.current[cleanEmail] = {
          dni: payload.dni || '',
          tel: payload.tel || '',
          localidad: payload.localidad || '',
          rol: payload.rol,
          teatroId: payload.teatroId ?? null,
          teatroNombre: payload.teatroNombre ?? null,
        }
        setEmailsRegistrados((prev) =>
          prev.includes(cleanEmail) ? prev : [...prev, cleanEmail],
        )
        setToken(data.token, { persist: remember })
        const sesion = await completarPerfil(data.usuario)
        return { ok: true, user: sesion }
      } catch (error) {
        const esDuplicado =
          error?.status === 409 ||
          /existe|duplicad|duplicate|unique/i.test(String(error?.message || ''))
        const mensaje = esDuplicado
          ? 'Ya existe una cuenta con ese correo electrónico.'
          : error?.message || 'No pudimos crear la cuenta.'
        return {
          ok: false,
          field: esDuplicado ? 'email' : undefined,
          error: mensaje,
        }
      }
    },
    [completarPerfil],
  )

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout')
    } catch {
      // El token puede haber vencido; igual se limpia la sesión local.
    }
    clearToken()
    setUser(null)
  }, [])

  const emailEnUso = useCallback(
    (email) => emailsRegistrados.includes(normalizarEmail(email)),
    [emailsRegistrados],
  )

  const value = useMemo(
    () => ({
      user,
      users: [],
      initializing,
      isAuthenticated: Boolean(user),
      isSuperadmin: user?.rol === ROLES.SUPERADMIN,
      isDueno: user?.rol === ROLES.DUENO,
      isUsuario: user?.rol === ROLES.USUARIO,
      puedeGestionar: ROLES_GESTION.includes(user?.rol),
      roleLabel,
      emailEnUso,
      login,
      register,
      logout,
    }),
    [user, initializing, emailEnUso, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
