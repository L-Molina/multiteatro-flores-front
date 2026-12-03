# Multiteatro Flores — Frontend

SPA de venta de entradas y gestión de cartelera para teatros independientes de la Ciudad de
Buenos Aires. Reúne obras, teatros, salas, funciones numeradas y un checkout de 8 pasos, más un
panel de administración con permisos por rol.

El frontend consume la API REST del backend Spring Boot ubicado en el repositorio
`multiteatro`. El catálogo, las funciones, las butacas, las compras y las entradas se persisten
en la base MySQL `multiteatro_db`.

## Alcance de la integración

- **Persistido en el backend:** usuarios, obras, teatros, salas, butacas, funciones, compras y
  compras y detalle de compras. El historial usa `GET /api/compras`; el detalle usa
  `GET /api/compras/{id}`.
- **Metadatos de cartelera:** la imagen, el afiche, el elenco, el género comercial, los flags de
  publicación/preventa y el layout viven en las tablas `obra` y `sala`. El frontend no mantiene
  un catálogo local: solo adapta el JSON del backend y usa un placeholder neutro cuando una obra
  no tiene imagen cargada.
- **En memoria del backend:** la coordinación de butacas entre sesiones (`/api/ocupacion`) y la
  bandeja de novedades (`/api/notificaciones`). Se reinician al reiniciar Spring.
- **Imagen de obra:** el panel la sube por `POST /api/obras/imagen` (multipart, campo `archivo`)
  y el backend la guarda en `uploads/obras` (configurable con `app.uploads.obras-dir`). La URL
  pública se sirve desde `/uploads/obras/**` y se persiste en `obra.imagen_url` /
  `obra.afiche_url`.
- **Comprobante de transferencia:** el archivo se sube a `uploads/comprobantes` (configurable con
  `app.uploads.comprobantes-dir`) y la compra guarda su URL y nombre original. Se descarga por
  `GET /api/compras/{id}/comprobante` con token; no se sirve como archivo estático.
- **DNI:** se guarda solo con dígitos y se muestra con puntos. El dueño ve su DNI completo; las
  vistas administrativas lo reciben enmascarado (`****1234`).
- **Pago simulado:** los datos de tarjeta no se envían al servidor. El total que se muestra y se
  registra es la suma del precio de cada butaca, sin costo de servicio ni descuentos.

## Stack

- React 19 + Vite 8
- React Router 7 (`react-router-dom`)
- Tailwind CSS 3 (tema oscuro, breakpoints propios en `tailwind.config.js`)
- Oxlint para análisis estático

## Puesta en marcha

1. Iniciar MySQL y el backend Spring Boot (puerto `8080`):

   ```bash
   cd ../multiteatro
   ./mvnw spring-boot:run
   ```

2. Iniciar el frontend:

   ```bash
   npm install
   npm run dev      # http://localhost:5173
   npm run build    # build de producción en dist/
   npm run lint     # análisis estático
   npm run preview  # sirve el build
   ```

Requiere Node.js 20 o superior. La URL del backend se toma de `VITE_API_URL` y por defecto es
`http://localhost:8080/api`; hay un `.env.example` como referencia. El backend habilita CORS para
`localhost:5173` (y otros puertos de desarrollo).

## Cuentas semilla

| Rol | Email | Contraseña |
| --- | --- | --- |
| Superadmin | `superadmin@multiteatroflores.com` | `superadmin123` |
| Dueño de teatro | `claudia@noblesbestias.com` | `admin123` |
| Usuario común | `usuario1@example.com` | `cliente123` |

El registro público (`/register`) siempre crea una cuenta **CLIENTE**. Las cuentas de gestión se
cargan desde la base de datos. La sesión se guarda en `sessionStorage` por defecto (sobrevive a
recargar la página, no a cerrar la pestaña); si el usuario marca **Mantener mi sesión iniciada**,
se guarda en `localStorage` (sobrevive a cerrar el navegador). Al recargar, el frontend llama a
`GET /api/auth/me` para rehidratar la identidad.

El token vence a las **8 horas de inactividad** (TTL deslizante configurable en el backend con
`app.sesion.ttl-minutos`). El backend guarda las sesiones en memoria (`SesionService`): si se
reinicia Spring, los tokens dejan de existir y el frontend limpia la sesión al recibir un `401`,
por lo que hay que volver a ingresar. El logout invalida el token también del lado del backend.

## Roles

| Rol | Puede hacer | No puede hacer |
| --- | --- | --- |
| **Usuario común** | Comprar entradas, ver su historial y sus códigos QR | Entrar al panel de gestión |
| **Dueño de teatro** | Gestionar funciones y aforo de las salas de su teatro | Gestionar obras ni salas de otros teatros |
| **Superadmin** | Gestionar todas las obras, funciones y salas de todos los teatros | — |

Rutas posteriores al login:

- Superadmin y Dueño → `/admin/funciones`
- Usuario común → `/` (o el destino guardado en `?next=`)

## Rutas

| Ruta | Página | Acceso |
| --- | --- | --- |
| `/` | Cartelera con hero, filtros y buscador | Público |
| `/obras/:obraId` | Detalle de obra y funciones | Público |
| `/login` | Inicio de sesión | Público |
| `/register` | Registro público (solo usuario común) | Público |
| `/checkout` | Compra en 8 pasos | Sesión iniciada |
| `/compras` | Historial de compras del usuario | Sesión iniciada |
| `/compras/:compraId` | Detalle de compra con un QR por entrada | Sesión iniciada |
| `/admin/obras` | ABM de obras | Superadmin |
| `/admin/funciones` | Funciones, aforo y mapa de butacas | Superadmin y Dueño |
| `/acceso-denegado` | Pantalla de permisos insuficientes | Público |
| `/quienes-somos`, `/preguntas-frecuentes`, `/contacto`, `/privacidad` | Institucionales | Público |
| `*` | 404 | Público |

## Estructura

```
src/
├── api/
│   ├── client.js          Cliente HTTP, token Bearer y errores de la API
│   └── mappers.js         Traducción backend ↔ modelo de las pantallas
├── components/
│   ├── checkout/          Stepper, SummaryPanel, SuccessPanel, SeatMap, QrCanvas
│   │   └── steps/         Un componente por paso del checkout (Obra, Teatro, ...)
│   ├── home/              ObraCard, TrendCarousel, AboutSection
│   ├── layout/            Header, Footer, Layout, ProtectedRoute, ScrollToTop
│   └── ui/                Modal, Toast, LoadingScreen
├── context/
│   ├── AuthContext.jsx    Login/registro/logout contra /api/auth
│   ├── CatalogContext.jsx Catálogo, CRUDs, caché de asientos y compras
│   ├── auth-context.js    Constantes de roles y objeto de contexto
│   └── catalog-context.js Objeto de contexto del catálogo
├── data/
│   └── constantes.js      Etiquetas de filtros y géneros (no son datos de obras)
├── hooks/                 useAuth, useCatalog, useReservas, useNotificaciones, ...
├── pages/                 Una página por ruta
├── utils/formato.js       Formato de fechas, precios y normalización de butacas
├── utils/validacion.js    Sanitización y validaciones (email, DNI, tarjeta, etc.)
├── App.jsx                Definición de rutas
├── main.jsx               Providers + BrowserRouter
└── index.css              Tokens visuales y utilidades del tema
```

## Integración con la API

| Necesidad | Endpoint |
| --- | --- |
| Login / registro / logout | `POST /api/auth/login`, `/api/auth/register`, `/api/auth/logout` |
| Rehidratar sesión | `GET /api/auth/me` |
| Cartelera pública | `GET /api/obras`, `GET /api/funciones`, `GET /api/teatros` |
| Salas y butacas (con token) | `GET /api/salas`, `GET /api/asientos`, `GET /api/tipos-asiento` |
| Mapa de una función | `GET /api/funciones/{id}/asientos` |
| Compra | `POST /api/compras` con `{ funcionId, asientoIds }` |
| Historial | `GET /api/compras`, `GET /api/compras/{id}` |
| Reservas en vivo | `GET/POST /api/ocupacion` |
| Novedades de cartelera | `GET/POST /api/notificaciones` |
| Bajas con dependencias | `DELETE /api/obras/{id}`, `/funciones/{id}`, `/salas/{id}`, `/teatros/{id}`, `/asientos/{id}` |

El checkout pide el mapa real de butacas, valida que las elegidas sigan disponibles y envía los
`id` numéricos de butaca al backend. El backend vuelve a validar contra la tabla `entrada` y
responde `409` si otra persona compró primero. Los precios por tipo salen del mapa de butacas
(`precio de la función × multiplicador del tipo de butaca`), por lo que el total del resumen
coincide con el `total` que devuelve la compra.

Las reservas temporales de butacas se publican cada 6 segundos y vencen a los 20 segundos; el
frontend consulta el estado cada 2 segundos. La bandeja de novedades consulta cada 5 segundos y
las sesiones de gestión publican un aviso al programar la primera función de una obra.

## Decisiones de arquitectura

- **Estado global con Context + hooks.** `CatalogContext` es la única fuente de verdad del
  catálogo, las butacas y las compras; `AuthContext` maneja la sesión y los permisos.
- **Adaptador de datos.** `src/api/mappers.js` traduce los contratos del backend al modelo que
  usan las pantallas. Todos los datos de obras, teatros, salas, funciones, butacas y compras
  vienen de la API; el frontend no contiene un catálogo mock.
- **Rutas protegidas por sesión y rol.** `ProtectedRoute` redirige al login (guardando el destino)
  o a `/acceso-denegado`.
- **Validación centralizada.** `utils/validacion.js` sanitiza entrada y valida email, DNI,
  teléfono, tarjeta (Luhn), vencimiento y CVV. Los errores se muestran por campo y se vinculan con
  `aria-describedby`.
- **Accesibilidad.** HTML semántico, un `h1` por página, labels asociados, `alt` en imágenes,
  `aria-live` en toasts, `role="dialog"` + `aria-modal` en modales, cierre con `Escape`, foco
  inicial y navegación por teclado.
- **Estados de espera.** Los formularios de gestión deshabilitan el botón y muestran el progreso
  mientras esperan al backend; el checkout tiene su propio temporizador de sesión.

## Limitaciones conocidas

- La sesión se guarda en `sessionStorage` por defecto o en `localStorage` si se marca "Mantener mi
  sesión iniciada". El backend la mantiene en memoria y la invalida si se reinicia; en ese caso el
  frontend limpia la sesión al recibir un `401`.
- `GET /api/auth/me` recupera nombre, email y rol. El DNI, teléfono, localidad y el rol elegido en
  el formulario de registro viven solo en memoria del frontend y no se rehidratan tras recargar;
  los datos del titular que se completan en el checkout sí se guardan con cada compra. Persistir
  el perfil de la cuenta queda para el punto 7 del plan.
- Guardar el token en `localStorage` o `sessionStorage` es vulnerable a XSS. Para una demo es
  aceptable; una alternativa más robusta es una cookie `HttpOnly` + `SameSite`, que requiere
  cambios de CORS y backend.
- La imagen, el afiche, el elenco, el género, los flags de publicación y el layout se persisten en
  el backend. Una obra nueva sin imagen muestra un placeholder neutro, no el afiche de otra obra.
- Los comprobantes se guardan en el disco local del backend. En producción conviene moverlos a un
  volumen persistente o a un bucket S3 y definir una política de retención.
- Las bajas con dependencias responden `409` con un código de negocio (`OBRA_CON_ENTRADAS`,
  `FUNCION_CON_ENTRADAS`, `SALA_CON_FUNCIONES`, `TEATRO_CON_SALAS`, `ASIENTO_CON_ENTRADAS`).
  La obra se borra en cascada con sus funciones sin ventas; la sala, con sus asientos sin
  funciones. No hay soft delete.
- `entrada.codigo` (el que muestra el QR) y `ticket.codigo` (el que se envía por correo) son dos
  identificadores distintos generados por el backend.
