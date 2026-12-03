# Multiteatro Flores — Frontend

SPA de venta de entradas y gestión de cartelera para teatros independientes de la Ciudad de
Buenos Aires. Reúne obras, teatros, salas, funciones numeradas y un checkout de 8 pasos, más un
panel de administración con permisos por rol.

El frontend consume la API REST del backend Spring Boot ubicado en el repositorio
`multiteatro`. El catálogo, las funciones, las butacas, las compras y las entradas se persisten
en la base MySQL `multiteatro_db`.

## Alcance

- **Persistido en el backend:** 
- **Metadatos de cartelera:** 
- **Pago simulado:**

## Stack

- React 19 + Vite 8
- React Router 7 (`react-router-dom`)
- Tailwind CSS 3 (tema oscuro, breakpoints propios en `tailwind.config.js`)
- Oxlint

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

Requiere Node.js 20 o superior. El backend habilita CORS para
`localhost:5173`.

## Cuentas semilla

| Rol | Email | Contraseña |
| --- | --- | --- |
| Superadmin | `superadmin@multiteatroflores.com` | `superadmin123` |
| Dueño de teatro | `claudia@noblesbestias.com` | `admin123` |
| Usuario común | `usuario1@example.com` | `cliente123` |

La sesión se guarda en `sessionStorage` por defecto (sobrevive a recargar la página, no a cerrar la pestaña); 
si el usuario marca **Mantener mi sesión iniciada**, se guarda en `localStorage` 
(sobrevive a cerrar el navegador).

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

Las reservas temporales de butacas se publican cada 6 segundos y vencen a los 20 segundos; el
frontend consulta el estado cada 2 segundos. La bandeja de novedades consulta cada 5 segundos y
las sesiones de gestión publican un aviso al programar la primera función de una obra.
