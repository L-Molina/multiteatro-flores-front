# Multiteatro Flores — Frontend

SPA de venta de entradas y gestión de cartelera para teatros independientes de la Ciudad de
Buenos Aires. Reúne obras, teatros, salas, funciones numeradas y un checkout de 8 pasos, más un
panel de administración con permisos por rol.

El frontend consume la API REST JSON del backend Spring Boot ubicado en el repositorio hermano
`../multiteatro` (documentado en `../multiteatro/Documentación.md`). **Todos** los datos de
catálogo, funciones, butacas, compras, entradas y usuarios provienen del backend y se persisten
en MySQL (`multiteatro_db`); el frontend no mantiene un catálogo mock ni un `catalogo.js`.

## Stack

- React 19 + Vite 8
- React Router 7 (`react-router-dom`)
- Tailwind CSS 3 (tema oscuro, breakpoints propios en `tailwind.config.js`)
- Oxlint para análisis estático (sin TypeScript)

## Puesta en marcha

Requisitos: **Node.js 20+**, MySQL con la base `multiteatro_db` creada (scripts en
`../multiteatro_db/script.sql` y `../multiteatro_db/migracion_2_1.sql`) y el backend corriendo en
`http://localhost:8080`.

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

La URL base de la API se toma de `VITE_API_URL` y por defecto es `http://localhost:8080/api`
(hay un `.env.example` como referencia). El backend habilita CORS **únicamente para el origen
`http://localhost:5173`** (`CorsConfig`), así que si Vite toma otro puerto u otro host el navegador
bloqueará las respuestas hasta agregar ese origen en el backend. CORS no cambia la URL de la API:
solo permite que el navegador de `localhost:5173` lea la respuesta que genera
`localhost:8080`.

## Cuentas semilla

| Rol en el backend | Rol en el frontend | Email | Contraseña |
| --- | --- | --- | --- |
| `SUPERADMIN` | Superadmin | `superadmin@multiteatroflores.com` | `superadmin123` |
| `ADMIN` | Dueño de teatro | `claudia@noblesbestias.com` | `admin123` |
| `CLIENTE` | Usuario común | `usuario1@example.com` | `cliente123` |

El backend guarda el rol como `CLIENTE`, `ADMIN` o `SUPERADMIN`; `src/api/mappers.js`
(`mapRol`) lo traduce a los valores internos del frontend: `usuario`, `dueno` y `superadmin`.
El registro público (`/register`) **siempre crea un `CLIENTE`**: cualquier `rol` que se elija en
el formulario se ignora en el backend (ver limitaciones).

La sesión se guarda en `sessionStorage` por defecto (sobrevive a recargar la página, no a cerrar
la pestaña); si el usuario marca **Mantener mi sesión iniciada**, se guarda en `localStorage`
(sobrevive a cerrar el navegador). Al recargar, el frontend llama a `GET /api/auth/me` para
rehidratar la identidad.

El token vence a las **8 horas de inactividad** (TTL deslizante configurable en el backend con
`app.sesion.ttl-minutos`). El backend guarda las sesiones en memoria (`SesionService`): si se
reinicia Spring, los tokens dejan de existir, el frontend recibe `401`, limpia la sesión y hay que
volver a ingresar. El logout también invalida el token del lado del backend.

## Qué puede ver y hacer cada tipo de usuario

### Visitante (sin sesión)

**Puede entrar y usar sin iniciar sesión:**

- `/` — cartelera pública con hero, carrusel de tendencias, filtros por categoría y buscador
  (`GET /api/obras`, `GET /api/funciones`, `GET /api/teatros`). Solo se muestran las obras con
  `publicada: true`. Los filtros actualizan `?categoria=` sin recargar ni volver al tope de la
  página (tampoco después de entrar por el enlace **Volver a la cartelera** con `#cartelera`).
- `/obras/:obraId` — detalle de la obra, sinopsis, elenco, funciones, precios y teatro. El botón
  de compra no inicia el checkout directo: lleva a `/login?next=/checkout?obra=ID`.
- `/quienes-somos`, `/preguntas-frecuentes`, `/contacto`, `/privacidad` — páginas
  institucionales. El formulario de contacto (`POST /api/contacto`) es público.
- `/login` y `/register` — inicio de sesión y registro. Cualquier inicio de sesión (sin importar
  el rol) redirige a la cartelera `/`; si venía de una ruta protegida, respeta `?next=`. El
  Superadmin y el Dueño entran a sus paneles desde el menú de cuenta.
- La campana de **Novedades** del header (`GET /api/notificaciones`) y el buscador del header
  (redirige a `/?buscar=...#cartelera`).
- Rutas inexistentes (`*`) → pantalla 404.

**Qué le ocurre si intenta lo que requiere sesión:**

- Cualquier ruta protegida (`/checkout`, `/compras`, `/compras/:id`, `/admin/...`) dispara
  `ProtectedRoute`: redirige a `/login?next=<ruta original>` y, después del login, vuelve a esa
  ruta si el rol tiene permiso.
- En el header, el botón de cuenta muestra **Iniciar sesión** y **Crear cuenta** en lugar del
  menú de usuario.
- La sección del boletín en la home no muestra el formulario: pide crear cuenta o iniciar sesión.
- No ve el enlace **Mis compras** en la navegación.
- Aunque conociera una URL de `/admin/...`, el backend tampoco lo autorizaría (`401` sin token).

### Usuario común (`CLIENTE` → `usuario`)

Además de todo lo público:

- **Comprar entradas** en `/checkout` (checkout de 8 pasos; ver más abajo).
- **Mis compras** (`/compras`) y el detalle de cada compra (`/compras/:id`) con los códigos QR
  de sus entradas y la descarga del comprobante de transferencia si lo subió. Las entradas y sus
  códigos vienen dentro de `GET /api/compras/{id}`; el frontend no llama a `/api/entradas` ni a
  `/api/tickets/mios`. El backend solo le devuelve sus propias compras.
- Subir/descargar el comprobante de sus propias compras
  (`POST/GET /api/compras/{id}/comprobante`).
- Por API podría editar su propio usuario (`PUT /api/usuarios/{id}`), pero **no hay pantalla de
  perfil** ni de edición de datos de cuenta en el frontend.
- En el header ve el enlace **Mis compras** y, en el menú de cuenta, su nombre, email, la
  etiqueta **Usuario común** y **Cerrar sesión**.

**No puede:** entrar a `/admin/obras`, `/admin/funciones` ni `/admin/validar`; `ProtectedRoute`
lo redirige a `/acceso-denegado`. Tampoco puede comprar asientos de otros usuarios ni ver compras
ajenas (el backend responde `403`).

### Dueño de teatro (`ADMIN` → `dueno`)

Además de lo de Usuario común (también puede comprar entradas y ve solo sus propias compras):

- **Funciones y aforo** (`/admin/funciones`): crear, editar y dar de baja funciones de las salas
  de **su teatro**; editar la cantidad de filas, butacas por fila, filas VIP y layout de las salas
  de su teatro mientras no tengan una función en curso. El selector de teatro queda fijado a su
  teatro.
- En el menú de cuenta ve su teatro asociado y el acceso **Funciones y aforo**. No ve **Obras y
  cartelera** ni **Validar entrada**.

**No puede desde el frontend:**

- Entrar a `/admin/obras` ni `/admin/validar` (`ProtectedRoute` lo manda a `/acceso-denegado`).
  Aunque el backend acepta a un `ADMIN` en obras y validación de tickets, la interfaz reserva
  esas pantallas a Superadmin.
- Gestionar salas de otros teatros: el backend responde `403 "No administrás este teatro"`.
- Crear o eliminar salas, teatros o tipos de asiento: no hay pantalla para eso.

### Superadmin (`SUPERADMIN` → `superadmin`)

Ve y hace todo lo anterior, sin restricción de teatro:

- **Obras y cartelera** (`/admin/obras`): alta, edición y baja de obras, flags de publicación y
  preventa, elenco, género, sinopsis, precio, subida de la imagen vertical/afiche y del banner
  horizontal opcional (`POST /api/obras/imagen` para ambos).
- **Usuarios y roles** (`/admin/usuarios`): lista todas las cuentas y permite asignar rol
  `CLIENTE`, `ADMIN` (Dueño de teatro) o `SUPERADMIN` y, para un Dueño, su teatro
  (`PUT /api/usuarios/{id}`). Si el teatro elegido ya tenía otro dueño, se reasigna.
- **Funciones y aforo** (`/admin/funciones`): funciones y salas de todos los teatros.
- **Validar entrada** (`/admin/validar`): escanea o ingresa el código `TCK-...` y llama a
  `POST /api/tickets/validar`; muestra si la entrada es válida, ya usada o cancelada.
- **Mis compras** (`/compras`): como el backend devuelve **todas** las compras a un `SUPERADMIN`,
  esta pantalla lista todas las compras del sistema. El DNI de titulares ajenos llega enmascarado
  (`****1234`) y el detalle/descarga de comprobantes ajenos está permitido.
- En el header ve los accesos **Obras y cartelera**, **Usuarios y roles**, **Funciones y aforo**
  y **Validar entrada**.

### Resumen rápido de acceso

| Capacidad | Visitante | Usuario común | Dueño | Superadmin |
| --- | :---: | :---: | :---: | :---: |
| Cartelera, detalle de obra, institucionales | ✓ | ✓ | ✓ | ✓ |
| Login / registro | ✓ | ✓ | ✓ | ✓ |
| Contacto | ✓ | ✓ | ✓ | ✓ |
| Novedades (campana) | ✓ | ✓ | ✓ | ✓ |
| Comprar entradas (`/checkout`) | ✗ → login | ✓ | ✓ | ✓ |
| Mis compras / detalle con QR | ✗ → login | solo propias | solo propias | todas |
| `/admin/funciones` | ✗ → login | ✗ acceso denegado | su teatro | todos los teatros |
| `/admin/obras` | ✗ → login | ✗ acceso denegado | ✗ acceso denegado | ✓ |
| `/admin/usuarios` | ✗ → login | ✗ acceso denegado | ✗ acceso denegado | ✓ |
| `/admin/validar` | ✗ → login | ✗ acceso denegado | ✗ acceso denegado | ✓ |
| Perfil, ABM de teatros/salas/tipos, reportes | — | — | — | sin pantalla |

### ¿Qué pasa con el selector de rol del registro?

`/register` muestra un selector con **Superadmin**, **Dueño de teatro** y **Usuario común** (y,
si se elige Dueño, pide un teatro). Es una limitación conocida, no un flujo real:

- El formulario envía `rol` a `POST /api/auth/register`, pero el backend **ignora** ese campo y
  crea siempre un `CLIENTE`.
- El rol elegido, el DNI, teléfono y localidad se guardan solo en `perfiles.current` (memoria del
  frontend). Mientras no se recargue la página, el frontend puede mostrar ese rol elegido (por
  ejemplo, habilitar `/admin/funciones` si se eligió Dueño), pero la sesión del backend sigue
  siendo `CLIENTE`: las llamadas de gestión reciben `403` y al recargar
  `GET /api/auth/me` vuelve a mostrar el rol real de la base (`CLIENTE` → Usuario común).
- Los roles de gestión reales (Dueño/Superadmin) se crean por semilla SQL o se asignan desde
  `/admin/usuarios` como Superadmin (también por `POST /api/usuarios` con token de Superadmin),
  no por el registro público.

## Rutas

| Ruta | Página | Visitante | Usuario común | Dueño | Superadmin |
| --- | --- | :---: | :---: | :---: | :---: |
| `/` | Cartelera con hero, filtros y buscador | ✓ | ✓ | ✓ | ✓ |
| `/obras/:obraId` | Detalle de obra y funciones | ✓ | ✓ | ✓ | ✓ |
| `/quienes-somos` | Institucional | ✓ | ✓ | ✓ | ✓ |
| `/preguntas-frecuentes` | Institucional | ✓ | ✓ | ✓ | ✓ |
| `/contacto` | Formulario de contacto | ✓ | ✓ | ✓ | ✓ |
| `/privacidad` | Institucional | ✓ | ✓ | ✓ | ✓ |
| `/login` | Inicio de sesión | ✓ | ✓ | ✓ | ✓ |
| `/register` | Registro público (crea CLIENTE) | ✓ | ✓ | ✓ | ✓ |
| `/acceso-denegado` | Pantalla de permisos insuficientes | ✓ | ✓ | ✓ | ✓ |
| `/checkout` | Compra en 8 pasos | → login | ✓ | ✓ | ✓ |
| `/compras` | Historial de compras | → login | propias | propias | todas |
| `/compras/:compraId` | Detalle de compra con un QR por entrada | → login | propias | propias | cualquiera |
| `/admin/funciones` | Funciones, aforo y mapa de butacas | → login | acceso denegado | su teatro | todos |
| `/admin/obras` | ABM de obras | → login | acceso denegado | acceso denegado | ✓ |
| `/admin/usuarios` | Asignar rol y teatro a usuarios | → login | acceso denegado | acceso denegado | ✓ |
| `/admin/validar` | Validación de entradas por código | → login | acceso denegado | acceso denegado | ✓ |
| `*` | 404 | ✓ | ✓ | ✓ | ✓ |

`ProtectedRoute` espera a que termine la rehidratación de sesión (`initializing`) antes de
redirigir, para no mandar al login en una recarga con token válido. Si hay sesión pero el rol no
alcanza, redirige a `/acceso-denegado`.

**Lo que no tiene ruta ni pantalla** (aunque algunos endpoints existan en el backend): perfil de
usuario, ABM de teatros, alta/baja de salas, ABM de tipos de asiento, cancelación de entradas
desde el detalle de compra y reportes.

## Navegación visible según sesión

- **Header**: siempre Cartelera, Quiénes Somos, Preguntas Frecuentes, Contacto, buscador y campana
  de novedades. Con sesión iniciada aparece además **Mis compras**. El menú de cuenta cambia según
  el rol (ver arriba). El menú móvil repite la navegación.
- **Footer**: enlaces institucionales, contacto por mail y enlaces de cuenta.

## Alcance de la integración

- **Persistido en el backend:** usuarios, obras, teatros, salas, butacas, funciones, compras,
  entradas, tickets y detalle de compras. El historial usa `GET /api/compras`; el detalle usa
  `GET /api/compras/{id}`.
- **Metadatos de cartelera:** la imagen, el afiche, el elenco, el género comercial, los flags de
  publicación/preventa y el layout viven en las tablas `obra` y `sala`. El frontend no mantiene un
  catálogo local: solo adapta el JSON del backend y usa un placeholder neutro cuando una obra no
  tiene imagen cargada.
- **En memoria del backend:** la coordinación de butacas entre sesiones (`/api/ocupacion`), la
  bandeja de novedades (`/api/notificaciones`) y las sesiones (`SesionService`). Se reinician al
  reiniciar Spring.
- **Imagen de obra:** el panel la sube por `POST /api/obras/imagen` (multipart, campo `archivo`,
  JPG/PNG/WEBP/SVG, máx. 2 MB) y el backend la guarda en `uploads/obras` (configurable con
  `app.uploads.obras-dir`). La URL pública se sirve desde `/uploads/obras/**` y se persiste en
  `obra.imagen_url` / `obra.afiche_url`. Es la única imagen vertical de la obra y se usa en toda
  la app. Opcionalmente se puede subir un **banner horizontal** que se guarda en
  `obra.banner_url` y se usa en el fondo del detalle de la obra y en el carrusel de tendencias de
  la home; si falta, ambos usan la imagen vertical.
- **Comprobante de transferencia:** el archivo se sube a `uploads/comprobantes` (configurable con
  `app.uploads.comprobantes-dir`) mediante `POST /api/compras/{id}/comprobante` y la compra guarda
  su URL y nombre original. Se descarga por `GET /api/compras/{id}/comprobante` con token; no se
  sirve como archivo estático.
- **DNI:** se guarda solo con dígitos y se muestra con puntos. El dueño ve su DNI completo; las
  vistas administrativas lo reciben enmascarado (`****1234`).
- **Pago simulado:** los datos de tarjeta no se envían al servidor. El total que se muestra y se
  registra es la suma del precio de cada butaca, sin costo de servicio ni descuentos.
- **Newsletter:** el formulario de la home (visible con sesión iniciada) valida el email y llama a
  `POST /api/boletin`. El backend envía un correo de bienvenida/prueba por el mismo SMTP que el
  formulario de contacto; con `mail.enabled=false` responde `200` con `enviadaPorMail: false`. Si
  SMTP falla, la home muestra el error (`503`). No se persiste la suscripción en la base.

## Checkout de 8 pasos

`/checkout` se arma con un stepper y un resumen lateral:

1. **Obra** — se elige entre las obras publicadas con funciones.
2. **Teatro** — teatros con funciones de esa obra.
3. **Horario** — fecha y hora de la función.
4. **Entrada** — cantidad y tipo de entradas/butacas.
5. **Butacas** — mapa real de la sala (`GET /api/funciones/{id}/asientos`) con los precios ya
   calculados por el backend (`precio de la función × multiplicador del tipo de butaca`) y
   coordinación en vivo con otras sesiones (`/api/ocupacion`). Las butacas ocupadas o reservadas
   por otra sesión no se pueden elegir.
6. **Titular** — nombre, DNI, email, teléfono y localidad; viajan en el `titular` de la compra.
7. **Pago** — `tarjeta` (simulada, con validación Luhn/vencimiento/CVV en el navegador),
   `mercadopago` (simulado) o `transferencia` (exige adjuntar un comprobante de imagen o PDF; se
   sube después de crear la compra).
8. **Resumen** — confirmación y envío de `POST /api/compras` con `{ funcionId, asientoIds,
   titular, pago }`.

El backend vuelve a validar todo contra la tabla `entrada` y responde `409 ASIENTO_NO_DISPONIBLE`
si otra persona compró primero; el frontend recarga el mapa y muestra el error. La respuesta `201`
ya trae el detalle completo con entradas, tickets y códigos; el panel de éxito muestra los QR
(`QrCanvas`, que grafica `entrada.codigo`) y la compra se agrega al historial local sin pedir otra
vez `GET /api/compras`. Al confirmarse la compra, el backend envía un mail al correo ingresado en
los datos del titular con los códigos y el QR de cada entrada. Si se eligió transferencia y falla
la subida del comprobante, la compra igual quedó creada y se avisa del error.

Las reservas temporales de butacas se publican cada 6 segundos y vencen a los 20 segundos en el
backend; el frontend consulta el estado cada 2 segundos. La bandeja de novedades consulta cada
5 segundos y, al programar la primera función de una obra publicada, `/admin/funciones` publica un
aviso con `POST /api/notificaciones`.

## Estructura

```
src/
├── api/
│   ├── client.js          Cliente HTTP, token Bearer y errores de la API
│   └── mappers.js         Traducción backend ↔ modelo de las pantallas (incluye mapRol)
├── components/
│   ├── checkout/          Stepper, SummaryPanel, SuccessPanel, SeatMap, QrCanvas
│   │   └── steps/         Un componente por paso del checkout (Obra, Teatro, ...)
│   ├── home/              ObraCard, TrendCarousel, AboutSection
│   ├── layout/            Header, Footer, Layout, ProtectedRoute, ScrollToTop
│   └── ui/                Modal, Toast, LoadingScreen
├── context/
│   ├── AuthContext.jsx    Login/registro/logout contra /api/auth y rehidratación
│   ├── CatalogContext.jsx Catálogo público y privado, CRUDs, caché de asientos y compras
│   ├── auth-context.js    Constantes de roles, etiquetas y objeto de contexto
│   └── catalog-context.js Objeto de contexto del catálogo
├── data/
│   └── constantes.js      Etiquetas de filtros, géneros y opciones (no son datos de obras)
├── hooks/                 useAuth, useCatalog, useReservas, useNotificaciones, useDocumentTitle
├── pages/                 Una página por ruta
├── utils/
│   ├── formato.js         Formato de fechas, precios y normalización de butacas
│   └── validacion.js      Sanitización y validaciones (email, DNI, tarjeta, etc.)
├── App.jsx                Definición de rutas y espera de rehidratación
├── main.jsx               Providers + BrowserRouter
└── index.css              Tokens visuales y utilidades del tema
```

`CatalogContext` carga al inicio los datos públicos (`GET /api/obras`, `/api/funciones`,
`/api/teatros` con `auth: false`). Cuando hay sesión, carga además `/api/salas`, `/api/asientos` y
`/api/compras`; al cerrar sesión limpia esos datos privados y la caché de asientos. Si falla una
consulta privada, las demás se conservan y se muestra el error.

## Integración con la API

| Necesidad | Endpoint | Token |
| --- | --- | --- |
| Login / registro / logout | `POST /api/auth/login`, `/api/auth/register`, `/api/auth/logout` | No (logout tolera) |
| Rehidratar sesión | `GET /api/auth/me` | Sí |
| Cartelera pública | `GET /api/obras`, `GET /api/obras/{id}`, `GET /api/funciones`, `GET /api/teatros` | No |
| Salas, butacas y tipos | `GET /api/salas`, `GET /api/asientos`, `GET /api/tipos-asiento` | Sí |
| Mapa de una función | `GET /api/funciones/{id}/asientos` | Sí |
| Reservas en vivo | `GET/POST /api/ocupacion` | No (público) |
| Novedades de cartelera | `GET/POST /api/notificaciones` | No (público) |
| Compra | `POST /api/compras` → `201` | Sí |
| Historial y detalle | `GET /api/compras`, `GET /api/compras/{id}` | Sí |
| Comprobante de transferencia | `POST/GET /api/compras/{id}/comprobante` | Sí |
| Subir imagen de obra | `POST /api/obras/imagen` | Sí (gestión) |
| Validar entrada | `POST /api/tickets/validar` | Sí (`ADMIN`/`SUPERADMIN`) |
| Contacto | `POST /api/contacto` | No |
| Boletín semanal | `POST /api/boletin` | No |
| Usuarios y roles (Superadmin) | `GET /api/usuarios`, `PUT /api/usuarios/{id}` (rol/teatroId) | Sí (`SUPERADMIN`) |
| CRUD de obras/funciones/salas | `POST/PUT/DELETE /api/obras`, `/api/funciones`, `/api/salas` | Sí (gestión) |
| Bajas con dependencias | `DELETE /api/obras/{id}`, `/funciones/{id}`, `/salas/{id}`, `/asientos/{id}` | Sí (gestión) |

La tabla completa de permisos y códigos de respuesta está en `../multiteatro/Documentación.md`.
El frontend no llama a `/api/entradas/{id}` para cancelar (no hay botón); esa baja lógica
(`estado = CANCELADA`) existe solo del lado del backend.

## Decisiones de arquitectura

- **Estado global con Context + hooks.** `CatalogContext` es la única fuente de verdad del
  catálogo, las butacas y las compras; `AuthContext` maneja la sesión y los permisos.
- **Adaptador de datos.** `src/api/mappers.js` traduce los contratos del backend al modelo que
  usan las pantallas. Todos los datos de obras, teatros, salas, funciones, butacas y compras
  vienen de la API; el frontend no contiene un catálogo mock.
- **Rutas protegidas por sesión y rol.** `ProtectedRoute` redirige al login (guardando el destino
  en `?next=`) o a `/acceso-denegado`.
- **Validación centralizada.** `utils/validacion.js` sanitiza entrada y valida email, DNI,
  teléfono, tarjeta (Luhn), vencimiento y CVV. Los errores se muestran por campo y se vinculan con
  `aria-describedby`.
- **Accesibilidad.** HTML semántico, un `h1` por página, labels asociados, `alt` en imágenes,
  `aria-live` en toasts, `role="dialog"` + `aria-modal` en modales, cierre con `Escape`, foco
  inicial y navegación por teclado.
- **Estados de espera.** Los formularios de gestión deshabilitan el botón y muestran el progreso
  mientras esperan al backend; el checkout tiene su propio temporizador de sesión.

## Limitaciones conocidas

- **Selector de rol en el registro:** el backend crea siempre `CLIENTE`. El rol/DNI/teléfono/
  localidad elegidos quedan solo en memoria (`perfiles.current`); tras recargar, `GET
  /api/auth/me` devuelve el rol real (`CLIENTE`) y el frontend lo muestra como Usuario común.
  Mientras dura esa sesión, el frontend puede habilitar rutas de gestión que el backend rechaza
  con `403`. Para la demo, usar las cuentas semilla de gestión.
- **Pantallas de back-office faltantes:** no hay UI para perfil de usuario, ABM de teatros,
  alta/baja de salas, ABM de tipos de asiento, cancelación de entradas ni reportes. En
  `/admin/funciones` solo se edita el aforo/layout de una sala existente (sin crearla ni
  eliminarla), y las métricas de ocupación/recaudación se calculan en el cliente con los datos
  del catálogo.
- **Sesión en memoria del backend:** si Spring se reinicia o el token vence por inactividad, el
  frontend limpia la sesión al recibir `401`.
- **Almacenamiento del token:** `sessionStorage` por defecto o `localStorage` si se marca "Mantener
  mi sesión iniciada". Es vulnerable a XSS; para una demo es aceptable, pero una alternativa más
  robusta sería una cookie `HttpOnly` + `SameSite` (requiere cambios de CORS y backend).
- **CORS:** el backend solo permite `http://localhost:5173`. Si Vite corre en otro puerto u origen,
  hay que actualizar `CorsConfig` en el backend.
- **Imágenes y comprobantes:** se guardan en el disco local del backend. En producción conviene
  moverlos a un volumen persistente o a un bucket S3 y definir una política de retención. Una obra
  nueva sin imagen muestra un placeholder neutro, no el afiche de otra obra.
- **Bajas con dependencias:** el backend responde `409` con un código de negocio
  (`OBRA_CON_ENTRADAS`, `FUNCION_CON_ENTRADAS`, `SALA_CON_FUNCIONES`, `TEATRO_CON_SALAS`,
  `ASIENTO_CON_ENTRADAS`). La obra se borra en cascada con sus funciones sin ventas; la sala, con
  sus asientos sin funciones. No hay soft delete para catálogo; la única baja lógica es la
  cancelación de entradas (`CANCELADA`), que hoy no tiene botón en el frontend.
- **Códigos de entrada:** `entrada.codigo` (el que muestra el QR y valida `POST
  /api/tickets/validar`) y `ticket.codigo` (el que se envía por correo) son dos identificadores
  distintos generados por el backend.
- **Newsletter simulado:** no persiste la suscripción en el backend.
- **Superadmin y "Mis compras":** como `GET /api/compras` le devuelve todas las compras, la
  pantalla muestra todas y no solo las propias.
