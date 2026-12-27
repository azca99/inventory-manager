# Inventory Manager

Aplicación web ligera de gestión de inventario desarrollada como actividad académica de ingeniería de software asistida mediante inteligencia artificial con **Google Antigravity**. Permite administrar **productos**, **categorías** y **proveedores** mediante una API REST sobre SQLite y una interfaz web en HTML, CSS y JavaScript vanilla, priorizando la simplicidad, la mantenibilidad, la seguridad básica y la eficiencia de recursos.

![Interfaz principal de Inventory Manager](docs/evidences/19-frontend-products.png)

---

## Funcionalidades

- **CRUD completo** sobre **Productos**, **Categorías** y **Proveedores** desde la API REST y la interfaz web sin recargar la página.
- **Relaciones 1:N con integridad referencial**: cada producto pertenece a una categoría y a un proveedor; se impide asignar referencias inexistentes (`400`) y eliminar categorías o proveedores en uso (`409`).
- **Búsqueda y filtrado**: filtrado de productos por texto (nombre o SKU), categoría y proveedor; búsqueda rápida en categorías y proveedores.
- **Indicadores visuales de inventario**: KPIs de resumen en tiempo real y etiquetas de estado de stock (`En stock`, `Stock bajo` para `1–5` unidades y `Agotado` para `0`).
- **Formularios reutilizables y accesibles**: diálogos nativos `<dialog>` para crear y editar, validación dual (cliente y servidor), confirmación previa antes de eliminar y sincronización automática de desplegables `<select>`.
- **Datos de prueba idempotentes**: script `npm run seed` con datos iniciales realistas que no genera duplicados al reejecutarse.

---

## Tecnologías utilizadas

| Capa | Tecnología | Motivo principal |
| :--- | :--- | :--- |
| **Backend** | Node.js (`>= 22.5`) + Express (`5.x`) | Servidor ligero que expone `/api/*` y sirve `public/` en un solo proceso. |
| **Base de datos** | SQLite vía módulo nativo `node:sqlite` (`DatabaseSync`) | Persistencia local en un único archivo, cero compilación nativa y soporte completo de claves foráneas. |
| **Frontend** | HTML5, CSS3 y JavaScript vanilla (ES Modules + `fetch`) | Cero frameworks, cero *bundlers* y carga inmediata. |
| **Pruebas** | `node:test`, `node:assert/strict` y `fetch` nativo | Suite rápida (~2 s) sin dependencias externas sobre SQLite `:memory:`. |
| **Versionado** | Git | Trazabilidad por fases del proyecto. |

---

## Requisitos previos

- **Node.js `>= 22.5.0`** (verificado en `v25.2.1`, necesario para el módulo integrado `node:sqlite`).
- **npm** (incluido con Node.js; verificado en `11.9.0`).
- **Git** (para clonar el repositorio).

> No requiere Docker, servidores de bases de datos externos ni herramientas de compilación.

---

## Instalación

```bash
git clone <url-del-repositorio>
cd inventory-manager
npm install
```

El proyecto instala **una única dependencia directa de producción (`express`)**.

---

## Inicialización de la base de datos

Para crear el archivo local `data/inventory.sqlite` (si no existe), aplicar el esquema `src/db/schema.sql` y cargar los datos de prueba iniciales (`4` categorías, `4` proveedores y `8` productos):

```bash
npm run seed
```

El script es **idempotente**: volver a ejecutar `npm run seed` mantiene los datos existentes sin producir duplicados ni errores.

---

## Ejecución de la aplicación

```bash
npm start
```

La aplicación arranca por defecto en **`http://127.0.0.1:3000`** (sirviendo tanto la interfaz web en `/` como la API REST en `/api/*`). Si la base de datos todavía no existe, se crea automáticamente con su esquema al arrancar.

### Variables de entorno opcionales

| Variable | Valor por defecto | Descripción |
| :--- | :--- | :--- |
| `PORT` | `3000` | Puerto HTTP local (`0`–`65535`). |
| `HOST` | `127.0.0.1` | Interfaz de escucha. Restringida únicamente a `127.0.0.1`, `localhost` o `::1`. |
| `DB_PATH` | `data/inventory.sqlite` | Ruta del archivo SQLite (o `:memory:` en pruebas). |

---

## Modelo de datos y arquitectura

### Modelo relacional (SQLite)

```mermaid
erDiagram
    CATEGORIES ||--o{ PRODUCTS : "clasifica (1:N)"
    SUPPLIERS ||--o{ PRODUCTS : "suministra (1:N)"

    CATEGORIES {
        INTEGER id PK
        TEXT name UK
        TEXT description
        TEXT created_at
        TEXT updated_at
    }

    SUPPLIERS {
        INTEGER id PK
        TEXT name
        TEXT email UK
        TEXT phone
        TEXT address
        TEXT created_at
        TEXT updated_at
    }

    PRODUCTS {
        INTEGER id PK
        TEXT sku UK
        TEXT name
        TEXT description
        REAL price
        INTEGER stock
        INTEGER category_id FK
        INTEGER supplier_id FK
        TEXT created_at
        TEXT updated_at
    }
```

- **Integridad y restricciones**: `PRAGMA foreign_keys = ON` en cada conexión, `PRAGMA journal_mode = WAL` en disco, `ON DELETE RESTRICT ON UPDATE CASCADE` en ambas claves foráneas, unicidad insensible a mayúsculas (`COLLATE NOCASE`) en `categories.name`, `suppliers.email` y `products.sku`, y restricciones `CHECK` garantizando `price >= 0` y `stock` entero no negativo (`typeof(stock) = 'integer' AND stock >= 0`).
- **Índices explícitos**: `idx_products_category_id`, `idx_products_supplier_id` e `idx_products_name`.

### Arquitectura y estructura de directorios

Monolito modular por capas ligeras, separando `createApp(db)` (`src/app.js`) del arranque HTTP (`src/server.js`):

```text
inventory-manager/
├── .agents/skills/          # Skills reutilizables para Google Antigravity
├── data/                    # Base de datos SQLite local (excluida de Git)
├── docs/                    # Informes de pruebas, seguridad y carpeta evidences/
├── public/                  # Frontend estático (index.html, favicon.svg, css/, js/)
├── src/
│   ├── app.js               # Fábrica Express createApp(db)
│   ├── server.js            # Arranque restringido a localhost y cierre limpio
│   ├── db/                  # database.js, schema.sql y seed.js
│   ├── middlewares/         # securityHeaders.js y errorHandler.js (AppError)
│   ├── validators/          # Validación por lista blanca (common + 3 entidades)
│   ├── repositories/        # Consultas SQL preparadas (JOIN y COUNT)
│   ├── controllers/         # Orquestación HTTP por entidad
│   └── routes/              # Registro de /api/health y recursos CRUD
├── tests/                   # Suite automatizada con node:test sobre :memory:
├── PLAN.md                  # Planificación detallada del proyecto
└── package.json
```

---

## Endpoints de la API REST

Todas las respuestas usan JSON con el formato `{ "data": ... }` (más `"meta": { "total": N }` en listados) o `{ "error": { "code", "message", "details?" } }` en errores.

| Recurso | Método y ruta | Descripción | Códigos HTTP |
| :--- | :--- | :--- | :--- |
| **Sistema** | `GET /api/health` | Estado de la API, BD y `foreign_keys` | `200`, `500` |
| **Categorías** | `GET /api/categories` | Lista categorías con `product_count` (`?search=`) | `200`, `400` |
| | `GET /api/categories/:id` | Detalle de una categoría | `200`, `400`, `404` |
| | `POST /api/categories` | Crea una categoría (`name`, `description?`) | `201`, `400`, `409` |
| | `PUT /api/categories/:id` | Actualiza una categoría | `200`, `400`, `404`, `409` |
| | `DELETE /api/categories/:id` | Elimina si no tiene productos asociados | `204`, `400`, `404`, `409` |
| **Proveedores** | `GET /api/suppliers` | Lista proveedores con `product_count` (`?search=`) | `200`, `400` |
| | `GET /api/suppliers/:id` | Detalle de un proveedor | `200`, `400`, `404` |
| | `POST /api/suppliers` | Crea un proveedor (`name`, `email`, `phone?`, `address?`) | `201`, `400`, `409` |
| | `PUT /api/suppliers/:id` | Actualiza un proveedor | `200`, `400`, `404`, `409` |
| | `DELETE /api/suppliers/:id` | Elimina si no tiene productos asociados | `204`, `400`, `404`, `409` |
| **Productos** | `GET /api/products` | Lista con `category_name` y `supplier_name` (`?search=&category_id=&supplier_id=`) | `200`, `400` |
| | `GET /api/products/:id` | Detalle de un producto con datos relacionados | `200`, `400`, `404` |
| | `POST /api/products` | Crea un producto (`sku`, `name`, `description?`, `price`, `stock`, `category_id`, `supplier_id`) | `201`, `400`, `409` |
| | `PUT /api/products/:id` | Actualiza un producto | `200`, `400`, `404`, `409` |
| | `DELETE /api/products/:id` | Elimina un producto | `204`, `400`, `404` |

*(También se devuelven `413 Payload Too Large` para cuerpos > 16 KB y `404 Not Found` para rutas `/api/*` desconocidas).*

---

## Pruebas automatizadas

Para ejecutar la suite completa de pruebas:

```bash
npm test
```

- **Aislamiento**: cada caso crea su propia base de datos SQLite en memoria (`:memory:`) y un servidor en puerto efímero (`127.0.0.1:0`), sin alterar `data/inventory.sqlite`.
- **Resultados verificados**: **30 / 30 pruebas superadas** en **5 suites** (`health`, `categories`, `suppliers`, `products` y `security`), `0` fallos, duración aproximada de `2 s`.
- **Detalle y salida real**: consulta [docs/test-results.md](docs/test-results.md) y la captura de salida íntegra en [docs/evidences/25-npm-test-output.txt](docs/evidences/25-npm-test-output.txt).

---

## Uso de Google Antigravity y Skills desarrolladas

El desarrollo se ha estructurado en seis fases iterativas con verificación en cada etapa asistidas mediante **Google Antigravity**. En la Fase 2 se crearon dos **Skills personalizadas y reutilizables** reconocidas automáticamente en `.agents/skills/`:

1. **[`rest-api-express-sqlite`](.agents/skills/rest-api-express-sqlite/SKILL.md)**: define la arquitectura por capas, fábrica `createApp(db)`, convenciones REST y códigos HTTP, validación por lista blanca, gestión centralizada de errores, consultas parametrizadas, integridad referencial y seguridad básica. Aplicada durante las fases 3 y 5.
2. **[`vanilla-crud-ui`](.agents/skills/vanilla-crud-ui/SKILL.md)**: estandariza la estructura modular en `public/`, cliente `fetch` centralizado, manipulación segura del DOM contra XSS, formularios reutilizables, confirmación de borrado con `<dialog>`, accesibilidad y diseño responsive. Aplicada durante la fase 4.

---

## Seguridad y sostenibilidad

### Medidas de seguridad verificadas
- **Sin inyección SQL**: 100 % sentencias preparadas `?` y escape de comodines `LIKE` (`ESCAPE '\'`).
- **Prevención de XSS**: cero usos de `innerHTML`/`outerHTML`/`insertAdjacentHTML`, cero scripts o estilos inline y cabecera `Content-Security-Policy` restrictiva (`default-src 'self'; script-src 'self'; style-src 'self'`).
- **Endurecimiento HTTP**: `X-Powered-By` desactivado, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `Cache-Control: no-store` en `/api/*` y límite de cuerpo JSON de `16 KB`.
- **Errores seguros y acceso local**: sin exposición de *stack traces* ni rutas reflejadas en errores; servidor limitado a `localhost` al no incluir autenticación.
- **Dependencias limpias**: `npm audit` verificado con `0 vulnerabilities` y cero archivos sensibles versionados en Git.

### Criterios de sostenibilidad y eficiencia de recursos
- **Huella mínima de dependencias**: únicamente `express` en producción y `0` dependencias de desarrollo gracias al aprovechamiento de `node:sqlite`, `node:test`, `node:assert/strict` y `fetch` nativos.
- **Sin compilación ni empaquetado**: frontend vanilla ligero y directamente ejecutable por el navegador.
- **Consultas eficientes**: resolución de nombres de categoría/proveedor con `JOIN` y recuentos con `COUNT` en una sola consulta (evitando patrones N+1), más índices explícitos en claves foráneas.

---

## Documentación, informes y evidencias

| Recurso | Descripción |
| :--- | :--- |
| [PLAN.md](PLAN.md) | Planificación inicial completa del proyecto (arquitectura, BD, endpoints y fases). |
| [.agents/skills/rest-api-express-sqlite/SKILL.md](.agents/skills/rest-api-express-sqlite/SKILL.md) | Skill reutilizable de backend REST con Express y SQLite. |
| [.agents/skills/vanilla-crud-ui/SKILL.md](.agents/skills/vanilla-crud-ui/SKILL.md) | Skill reutilizable de interfaces CRUD en HTML/CSS/JS vanilla. |
| [docs/test-results.md](docs/test-results.md) | Informe de pruebas automatizadas y cobertura por suite. |
| [docs/security-review.md](docs/security-review.md) | Informe de auditoría básica de seguridad y hallazgos corregidos. |
| [docs/evidences/13-backend-verification.md](docs/evidences/13-backend-verification.md) | Informe de verificación funcional del backend (Fase 3). |
| [docs/evidences/23-frontend-verification.md](docs/evidences/23-frontend-verification.md) | Informe de verificación funcional del frontend en Chrome (Fase 4). |
| [docs/evidences/25-npm-test-output.txt](docs/evidences/25-npm-test-output.txt) | Salida real completa de `npm test`. |
| [docs/evidences/](docs/evidences/) | Prompts, capturas de conversaciones, capturas de interfaz y evidencias de cada fase. |
