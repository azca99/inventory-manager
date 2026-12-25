# Plan de Desarrollo — Inventory Manager

## 1. Descripción y objetivos de la aplicación

**Inventory Manager** es una aplicación web ligera de gestión de inventario diseñada para una actividad académica de desarrollo asistido mediante inteligencia artificial. Permite administrar el catálogo de **productos**, sus **categorías** y sus **proveedores** desde una interfaz web sencilla conectada a una API REST respaldada por SQLite.

### Objetivos principales
- **Funcionalidad completa**: implementar operaciones CRUD completas y coherentes sobre productos, categorías y proveedores con relaciones 1:N e integridad referencial garantizada.
- **Simplicidad y mantenibilidad**: aplicar una arquitectura clara por capas sin sobrecarga técnica ni abstracciones innecesarias.
- **Reutilización**: crear Skills reutilizables del proyecto para estandarizar la construcción de endpoints REST y de vistas CRUD en JavaScript vanilla.
- **Eficiencia de recursos y sostenibilidad del software**: minimizar dependencias externas, evitar pasos de compilación/transpilación pesados, servir el frontend desde el mismo servidor Express y optimizar consultas SQL para reducir consumo de CPU, memoria y red.
- **Calidad y seguridad básica**: validar datos de extremo a extremo, cubrir la API con pruebas automatizadas y realizar una auditoría básica de seguridad.

### Alcance y exclusiones explícitas
- **Incluido**: API REST, base de datos SQLite local con persistencia e integridad referencial, datos de prueba (*seed*), interfaz web vanilla, Skills reutilizables, pruebas automatizadas de endpoints y revisión básica de seguridad.
- **Excluido deliberadamente**: autenticación/autorización de usuarios, contenedores Docker, frameworks o librerías de frontend (React, Vue, Tailwind, etc.) y servicios externos en la nube.

---

## 2. Funcionalidades

### Gestión de Categorías
- Listar todas las categorías registradas, mostrando el número de productos asociados a cada una.
- Consultar el detalle de una categoría por identificador.
- Crear nuevas categorías (nombre único obligatorio y descripción opcional).
- Editar el nombre y la descripción de una categoría existente.
- Eliminar una categoría únicamente si no tiene productos asociados (protección de integridad referencial).

### Gestión de Proveedores
- Listar todos los proveedores registrados, incluyendo el número de productos asociados.
- Consultar el detalle de un proveedor por identificador.
- Crear nuevos proveedores (nombre, email, teléfono y dirección).
- Editar los datos de un proveedor existente.
- Eliminar un proveedor únicamente si no tiene productos asociados.

### Gestión de Productos
- Listar productos mostrando sus datos principales junto con el nombre de su categoría y su proveedor (resueltos mediante `JOIN` en la consulta).
- Filtrar y buscar productos por texto (nombre o SKU), por categoría y por proveedor.
- Consultar el detalle de un producto por identificador.
- Crear productos con SKU único, nombre, descripción, precio, stock, categoría y proveedor válidos.
- Editar cualquier campo de un producto (incluyendo actualización rápida de precio/stock y cambio de categoría o proveedor).
- Eliminar productos del inventario con confirmación previa en la interfaz.
- Indicador visual de stock bajo o agotado (`stock === 0` o `stock <= 5`) en la tabla de productos.

### Capacidades transversales
- **Validación dual**: validación en cliente para feedback inmediato y validación autoritativa en servidor.
- **Gestión uniforme de errores**: mensajes claros y códigos HTTP adecuados (`400`, `404`, `409`, `500`).
- **Datos de prueba (*seed*)**: script idempotente que carga categorías, proveedores y productos realistas para evaluación y demostración.

---

## 3. Tecnologías seleccionadas y justificación

| Capa / Área | Tecnología | Justificación técnica y criterio de eficiencia |
| :--- | :--- | :--- |
| **Entorno de ejecución** | **Node.js** (v22.5+ / verificado v25.2.1 en el entorno actual) | Unifica el lenguaje (JavaScript) entre backend, frontend y pruebas; incluye utilidades nativas modernas que evitan dependencias adicionales. |
| **Servidor y API REST** | **Express** | Framework minimalista, maduro y ampliamente documentado. Permite exponer la API REST y servir los archivos estáticos del frontend en un único proceso ligero. |
| **Base de datos** | **SQLite** vía módulo nativo **`node:sqlite`** (`DatabaseSync`) | Persistencia en un único archivo local sin necesidad de levantar un servidor de BD. El módulo nativo elimina la compilación de binarios C++ (`node-gyp`), reduce el tamaño en disco y ofrece soporte completo de `PRAGMA foreign_keys` y transacciones. *(Nota: si se requiriera compatibilidad con Node ≤ 20, la capa de conexión permite sustituirlo por `better-sqlite3` sin cambiar controladores ni rutas).* |
| **Frontend** | **HTML5, CSS3 y JavaScript vanilla (ES Modules)** | Cero dependencias de compilación o empaquetado (*bundlers*). Carga inmediata, bajo consumo de memoria en navegador y código transparente fácil de auditar. |
| **Comunicación** | **API REST (HTTP + JSON)** | Contrato estándar, desacoplado y sencillo de probar tanto desde la interfaz web con `fetch` como desde pruebas automatizadas. |
| **Pruebas automatizadas** | **`node:test` + `node:assert/strict` + `fetch` nativo** | Integrados en Node.js: cero dependencias externas de testing, ejecución en milisegundos y compatibilidad directa con bases de datos SQLite en memoria (`:memory:`). |
| **Seguridad básica** | Middleware propio de cabeceras HTTP + validación explícita + SQL parametrizado | Evita añadir dependencias innecesarias para medidas básicas (cabeceras defensivas, límites de payload y desactivación de `X-Powered-By`). |
| **Control de versiones** | **Git** | Trazabilidad del desarrollo por fases mediante commits atómicos y descriptivos. |

> **Huella mínima de dependencias**: el proyecto podrá funcionar con **una sola dependencia de producción (`express`)** y **cero dependencias pesadas de desarrollo**, maximizando la simplicidad, la velocidad de instalación y la sostenibilidad del software.

---

## 4. Arquitectura y estructura de directorios

Se adopta un **monolito modular por capas ligeras**, donde Express sirve tanto la API bajo `/api/*` como la aplicación web estática desde `public/`. Se separa la definición de la aplicación Express (`src/app.js`) del arranque del servidor (`src/server.js`) para facilitar las pruebas automatizadas sin conflictos de puertos.

```text
Cliente Web (public/)  ──fetch/JSON──▶  Rutas y Middlewares (src/routes, src/middlewares)
                                               │
                                               ▼
                                        Validadores y Controladores (src/validators, src/controllers)
                                               │
                                               ▼
                                        Repositorios SQL (src/repositories)
                                               │
                                               ▼
                                        SQLite (data/inventory.sqlite / :memory: en tests)
```

### Estructura de directorios propuesta

```text
inventory-manager/
├── .agents/
│   └── skills/
│       ├── rest-api-express-sqlite/
│       │   └── SKILL.md            # Skill reutilizable para diseñar/implementar APIs REST con Express + SQLite
│       └── vanilla-crud-ui/
│           └── SKILL.md            # Skill reutilizable para interfaces CRUD en HTML/CSS/JS vanilla
├── data/                           # Generada en ejecución (excluida de Git salvo .gitkeep)
│   └── inventory.sqlite            # Base de datos SQLite persistente
├── docs/
│   ├── evidences/                  # Capturas, resultados de tests y evidencias académicas
│   └── security-review.md          # Informe de la revisión básica de seguridad (Fase 5)
├── public/                         # Frontend estático servido por Express
│   ├── index.html                  # Estructura semántica principal (navegación por pestañas y modales/formularios)
│   ├── css/
│   │   └── styles.css              # Diseño limpio, responsive y accesible con variables CSS
│   └── js/
│       ├── api.js                  # Cliente HTTP centralizado sobre fetch (manejo uniforme de respuestas/errores)
│       ├── ui.js                   # Utilidades DOM seguras (creación segura con textContent, notificaciones, diálogos)
│       ├── main.js                 # Inicialización, navegación por pestañas y coordinación de vistas
│       └── views/
│           ├── products.js         # Lógica CRUD y filtros de la vista de Productos
│           ├── categories.js       # Lógica CRUD de la vista de Categorías
│           └── suppliers.js        # Lógica CRUD de la vista de Proveedores
├── src/
│   ├── app.js                      # Fábrica createApp(db): configura Express, seguridad, rutas y estáticos
│   ├── server.js                   # Punto de entrada: inicializa BD y arranca el servidor HTTP
│   ├── db/
│   │   ├── database.js             # Apertura de conexión SQLite, PRAGMAs e inicialización de esquema
│   │   ├── schema.sql              # Definición DDL de tablas, restricciones e índices
│   │   └── seed.js                 # Script idempotente para cargar datos de prueba
│   ├── middlewares/
│   │   ├── securityHeaders.js      # Cabeceras HTTP de seguridad (CSP, nosniff, X-Frame-Options, etc.)
│   │   └── errorHandler.js         # Manejo centralizado de errores (400, 404, 409, 413, 500) y AppError
│   ├── validators/
│   │   ├── common.js               # Helpers reutilizables (parseId, cadenas requeridas, longitudes, email, números)
│   │   ├── categoryValidator.js    # Reglas de validación para Categorías
│   │   ├── supplierValidator.js    # Reglas de validación para Proveedores
│   │   └── productValidator.js     # Reglas de validación para Productos
│   ├── repositories/
│   │   ├── categoryRepository.js   # Consultas SQL parametrizadas de Categorías
│   │   ├── supplierRepository.js   # Consultas SQL parametrizadas de Proveedores
│   │   └── productRepository.js    # Consultas SQL parametrizadas de Productos (con JOIN y filtros)
│   ├── controllers/
│   │   ├── categoryController.js   # Orquestación HTTP de Categorías
│   │   ├── supplierController.js   # Orquestación HTTP de Proveedores
│   │   └── productController.js    # Orquestación HTTP de Productos
│   └── routes/
│       ├── index.js                # Registro de rutas /api/health, /api/categories, /api/suppliers, /api/products
│       ├── categoryRoutes.js
│       ├── supplierRoutes.js
│       └── productRoutes.js
├── tests/
│   ├── helpers/
│   │   └── testServer.js           # Levanta createApp() con SQLite :memory: en puerto efímero (0)
│   ├── health.test.js              # Prueba del endpoint de estado
│   ├── categories.test.js          # Pruebas CRUD, validaciones e integridad referencial de Categorías
│   ├── suppliers.test.js           # Pruebas CRUD, validaciones e integridad referencial de Proveedores
│   ├── products.test.js            # Pruebas CRUD, unicidad SKU, filtros y claves foráneas de Productos
│   └── security.test.js            # Pruebas de cabeceras, límites de payload, JSON inválido e inyecciones
├── .gitignore
├── package.json
├── PLAN.md                         # Este documento de planificación
└── README.md                       # Documentación final de uso, arquitectura y pruebas
```

---

## 5. Modelo de datos, relaciones y restricciones

### Diagrama Entidad-Relación

```mermaid
erDiagram
    CATEGORIES ||--o{ PRODUCTS : "clasifica (1:N)"
    SUPPLIERS ||--o{ PRODUCTS : "suministra (1:N)"

    CATEGORIES {
        INTEGER id PK
        TEXT name UK "NOT NULL"
        TEXT description "DEFAULT ''"
        TEXT created_at "NOT NULL"
        TEXT updated_at "NOT NULL"
    }

    SUPPLIERS {
        INTEGER id PK
        TEXT name "NOT NULL"
        TEXT email UK "NOT NULL"
        TEXT phone "DEFAULT ''"
        TEXT address "DEFAULT ''"
        TEXT created_at "NOT NULL"
        TEXT updated_at "NOT NULL"
    }

    PRODUCTS {
        INTEGER id PK
        TEXT sku UK "NOT NULL"
        TEXT name "NOT NULL"
        TEXT description "DEFAULT ''"
        REAL price "NOT NULL, >= 0"
        INTEGER stock "NOT NULL, >= 0"
        INTEGER category_id FK "NOT NULL"
        INTEGER supplier_id FK "NOT NULL"
        TEXT created_at "NOT NULL"
        TEXT updated_at "NOT NULL"
    }
```

### Definición detallada de tablas y restricciones

#### 1. `categories`
| Campo | Tipo SQLite | Restricciones | Notas de validación |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Entero positivo autogenerado. |
| `name` | `TEXT` | `NOT NULL UNIQUE COLLATE NOCASE CHECK(length(trim(name)) > 0)` | Obligatorio, 1–100 caracteres, sin duplicados ignorando mayúsculas. |
| `description` | `TEXT` | `NOT NULL DEFAULT ''` | Opcional, máximo 500 caracteres. |
| `created_at` | `TEXT` | `NOT NULL DEFAULT (datetime('now'))` | Fecha UTC en formato ISO/SQLite. |
| `updated_at` | `TEXT` | `NOT NULL DEFAULT (datetime('now'))` | Actualizada en cada `UPDATE`. |

#### 2. `suppliers`
| Campo | Tipo SQLite | Restricciones | Notas de validación |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Entero positivo autogenerado. |
| `name` | `TEXT` | `NOT NULL CHECK(length(trim(name)) > 0)` | Obligatorio, 1–120 caracteres. |
| `email` | `TEXT` | `NOT NULL UNIQUE COLLATE NOCASE CHECK(length(trim(email)) > 0)` | Obligatorio, formato email válido, máximo 150 caracteres, único. |
| `phone` | `TEXT` | `NOT NULL DEFAULT ''` | Opcional, máximo 30 caracteres (dígitos, `+`, espacios, guiones, paréntesis). |
| `address` | `TEXT` | `NOT NULL DEFAULT ''` | Opcional, máximo 250 caracteres. |
| `created_at` | `TEXT` | `NOT NULL DEFAULT (datetime('now'))` | Fecha UTC de creación. |
| `updated_at` | `TEXT` | `NOT NULL DEFAULT (datetime('now'))` | Actualizada en cada `UPDATE`. |

#### 3. `products`
| Campo | Tipo SQLite | Restricciones | Notas de validación |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Entero positivo autogenerado. |
| `sku` | `TEXT` | `NOT NULL UNIQUE COLLATE NOCASE CHECK(length(trim(sku)) > 0)` | Obligatorio, único, 2–50 caracteres alfanuméricos/guiones (normalizado en mayúsculas). |
| `name` | `TEXT` | `NOT NULL CHECK(length(trim(name)) > 0)` | Obligatorio, 1–150 caracteres. |
| `description` | `TEXT` | `NOT NULL DEFAULT ''` | Opcional, máximo 1000 caracteres. |
| `price` | `REAL` | `NOT NULL CHECK(price >= 0)` | Obligatorio, número finito ≥ 0 (redondeado a 2 decimales). |
| `stock` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK(stock >= 0)` | Obligatorio, entero ≥ 0. |
| `category_id` | `INTEGER` | `NOT NULL REFERENCES categories(id) ON DELETE RESTRICT ON UPDATE CASCADE` | Debe referenciar una categoría existente. |
| `supplier_id` | `INTEGER` | `NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT ON UPDATE CASCADE` | Debe referenciar un proveedor existente. |
| `created_at` | `TEXT` | `NOT NULL DEFAULT (datetime('now'))` | Fecha UTC de creación. |
| `updated_at` | `TEXT` | `NOT NULL DEFAULT (datetime('now'))` | Actualizada en cada `UPDATE`. |

### Integridad referencial e índices
- Se activará **`PRAGMA foreign_keys = ON;`** al abrir cada conexión SQLite (en SQLite viene desactivado por defecto).
- En archivos persistentes en disco se activará **`PRAGMA journal_mode = WAL;`** para mejorar rendimiento y fiabilidad ante escrituras.
- La política **`ON DELETE RESTRICT`** impide borrar categorías o proveedores con productos asociados, evitando pérdida accidental de inventario o registros huérfanos.
- **Índices explícitos**:
  - `idx_products_category_id` sobre `products(category_id)`
  - `idx_products_supplier_id` sobre `products(supplier_id)`
  - `idx_products_name` sobre `products(name)`
  - *(Más los índices automáticos de `UNIQUE` en `products(sku)`, `categories(name)` y `suppliers(email)`).*

---

## 6. Diseño de los endpoints REST

Todas las rutas de la API comparten el prefijo `/api` y utilizan `Content-Type: application/json; charset=utf-8`.

### Convención de respuestas
- **Respuesta de recurso único**:
  ```json
  { "data": { "id": 1, "name": "Electrónica", "description": "..." } }
  ```
- **Respuesta de listado**:
  ```json
  { "data": [ ... ], "meta": { "total": 12 } }
  ```
- **Respuesta de error estándar**:
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Los datos proporcionados no son válidos.",
      "details": [
        { "field": "price", "message": "El precio debe ser un número mayor o igual a 0." }
      ]
    }
  }
  ```

### Tabla de endpoints

#### Sistema
| Método | Ruta | Descripción | Códigos de respuesta |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Comprueba el estado de la API y la conexión a SQLite. | `200`, `500` |

#### Categorías (`/api/categories`)
| Método | Ruta | Descripción | Query / Body | Códigos de respuesta |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/categories` | Lista todas las categorías con `product_count`. | `?search=texto` (opcional) | `200` |
| `GET` | `/api/categories/:id` | Obtiene una categoría por ID. | — | `200`, `400`, `404` |
| `POST` | `/api/categories` | Crea una categoría nueva. | `{ name, description? }` | `201`, `400`, `409` |
| `PUT` | `/api/categories/:id` | Actualiza una categoría existente. | `{ name, description? }` | `200`, `400`, `404`, `409` |
| `DELETE` | `/api/categories/:id` | Elimina una categoría sin productos asociados. | — | `204`, `400`, `404`, `409` |

#### Proveedores (`/api/suppliers`)
| Método | Ruta | Descripción | Query / Body | Códigos de respuesta |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/suppliers` | Lista todos los proveedores con `product_count`. | `?search=texto` (opcional) | `200` |
| `GET` | `/api/suppliers/:id` | Obtiene un proveedor por ID. | — | `200`, `400`, `404` |
| `POST` | `/api/suppliers` | Crea un proveedor nuevo. | `{ name, email, phone?, address? }` | `201`, `400`, `409` |
| `PUT` | `/api/suppliers/:id` | Actualiza un proveedor existente. | `{ name, email, phone?, address? }` | `200`, `400`, `404`, `409` |
| `DELETE` | `/api/suppliers/:id` | Elimina un proveedor sin productos asociados. | — | `204`, `400`, `404`, `409` |

#### Productos (`/api/products`)
| Método | Ruta | Descripción | Query / Body | Códigos de respuesta |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/products` | Lista productos con `category_name` y `supplier_name`. | `?search=texto&category_id=1&supplier_id=2` (todos opcionales) | `200`, `400` |
| `GET` | `/api/products/:id` | Obtiene un producto por ID con datos de categoría y proveedor. | — | `200`, `400`, `404` |
| `POST` | `/api/products` | Crea un producto nuevo validando SKU único y FKs existentes. | `{ sku, name, description?, price, stock, category_id, supplier_id }` | `201`, `400`, `409` |
| `PUT` | `/api/products/:id` | Actualiza un producto existente. | `{ sku, name, description?, price, stock, category_id, supplier_id }` | `200`, `400`, `404`, `409` |
| `DELETE` | `/api/products/:id` | Elimina un producto por ID. | — | `204`, `400`, `404` |

### Semántica de códigos HTTP
- **`200 OK`**: lectura o actualización exitosa.
- **`201 Created`**: recurso creado correctamente.
- **`204 No Content`**: eliminación completada sin cuerpo de respuesta.
- **`400 Bad Request`**: ID malformado, JSON inválido, validación fallida o clave foránea referenciada inexistente al crear/editar.
- **`404 Not Found`**: recurso solicitado no existe (o ruta `/api/*` no encontrada).
- **`409 Conflict`**: violación de unicidad (`sku`, `categories.name`, `suppliers.email`) o intento de eliminar categoría/proveedor con productos asociados.
- **`413 Payload Too Large`**: cuerpo de petición superior al límite configurado (`16kb`).
- **`500 Internal Server Error`**: error inesperado del servidor (mensaje genérico sin filtrar detalles internos).

---

## 7. Fases de desarrollo

| Fase | Objetivo | Entregables principales | Criterio de cierre |
| :--- | :--- | :--- | :--- |
| **Fase 1: Definición y planificación** | Analizar requisitos y consensuar el diseño antes de escribir código. | `PLAN.md` completo en la raíz del repositorio. | Plan revisado y aprobado por el usuario. |
| **Fase 2: Creación de Skills reutilizables** | Documentar patrones reutilizables del proyecto para desarrollo asistido por IA. | `.agents/skills/rest-api-express-sqlite/SKILL.md` y `.agents/skills/vanilla-crud-ui/SKILL.md`. | Ambas skills bien estructuradas, claras y aplicables a las fases 3 y 4. |
| **Fase 3: Base de datos y backend** | Implementar persistencia SQLite, seed y API REST completa con validaciones y seguridad básica. | `package.json`, `.gitignore`, `src/db/*`, `src/repositories/*`, `src/validators/*`, `src/controllers/*`, `src/routes/*`, `src/middlewares/*`, `src/app.js`, `src/server.js`. | Servidor arranca con `npm start`, `npm run seed` carga datos sin duplicados y todos los endpoints responden según el contrato. |
| **Fase 4: Frontend e integración** | Construir interfaz web sencilla en HTML/CSS/JS vanilla consumiendo la API REST. | `public/index.html`, `public/css/styles.css`, `public/js/*` (vistas CRUD de Productos, Categorías y Proveedores). | Todas las operaciones CRUD, filtros y validaciones funcionan desde el navegador sin errores de consola. |
| **Fase 5: Pruebas automatizadas y auditoría de seguridad** | Verificar automáticamente los endpoints y realizar revisión básica de seguridad. | Suite `tests/*.test.js` ejecutable con `npm test` y documento `docs/security-review.md` con hallazgos y medidas verificadas. | 100 % de pruebas en verde y checklist de seguridad validado. |
| **Fase 6: Documentación y entrega** | Preparar el repositorio para evaluación académica. | `README.md` actualizado (instalación, uso, API, pruebas, decisiones de sostenibilidad), evidencias en `docs/evidences/` y historial Git limpio. | Proyecto reproducible desde cero en un entorno limpio siguiendo solo el `README.md`. |

---

## 8. Criterios para comprobar el correcto funcionamiento

### Base de datos e integridad referencial
1. Al arrancar la aplicación por primera vez se crea automáticamente el esquema en `data/inventory.sqlite`.
2. Ejecutar `npm run seed` inserta datos iniciales coherentes y ejecutarlo una segunda vez no genera duplicados ni errores.
3. Al detener y volver a iniciar el servidor, los cambios realizados (altas, ediciones, bajas) permanecen guardados.
4. Intentar crear o editar un producto con `category_id` o `supplier_id` inexistente devuelve `400` y no altera la BD.
5. Intentar eliminar una categoría o un proveedor que tiene productos asociados devuelve `409 Conflict` y conserva el registro.

### API REST y validación
6. Todas las operaciones `GET`, `POST`, `PUT`, `DELETE` funcionan sobre `/api/categories`, `/api/suppliers` y `/api/products`.
7. Intentar crear o actualizar un producto con un `sku` repetido devuelve `409 Conflict`.
8. Enviar precios negativos, stock negativo o decimal, campos obligatorios vacíos, emails malformados o IDs no numéricos devuelve `400 Bad Request` con detalle por campo.
9. Los filtros de `GET /api/products` (`search`, `category_id`, `supplier_id`) devuelven exactamente los registros coincidentes junto con `category_name` y `supplier_name`.

### Interfaz web e integración
10. La aplicación carga correctamente en `http://localhost:3000` sin dependencias externas ni errores en consola.
11. Es posible crear, editar y eliminar categorías, proveedores y productos directamente desde la interfaz.
12. Al crear o editar una categoría o un proveedor, los desplegables del formulario de productos reflejan el cambio automáticamente sin recargar la página.
13. Los errores devueltos por la API (por ejemplo, SKU duplicado o intento de borrar una categoría en uso) se muestran de forma comprensible al usuario.
14. La interfaz es usable tanto en escritorio como en pantallas estrechas (responsive).

### Calidad operativa
15. `npm test` ejecuta toda la batería automatizada y finaliza con 0 fallos.
16. El repositorio mantiene un `.gitignore` adecuado (sin `node_modules/` ni bases de datos temporales versionadas).

---

## 9. Estrategia de pruebas y seguridad

### Estrategia de pruebas automatizadas
- **Aislamiento total**: cada suite de pruebas instancia `createApp()` con una base de datos SQLite en memoria (`:memory:`) levantada en un puerto efímero (`server.listen(0)`), evitando contaminar `data/inventory.sqlite` y garantizando determinismo y rapidez.
- **Casos cubiertos por suite**:
  - `health.test.js`: disponibilidad de `/api/health` y respuesta `404` JSON para rutas `/api/*` desconocidas.
  - `categories.test.js`: alta, listado con `product_count`, consulta por ID, actualización, borrado, duplicado de nombre (`409`), campos inválidos (`400`), ID inexistente (`404`) y bloqueo de borrado cuando tiene productos (`409`).
  - `suppliers.test.js`: alta, listado con `product_count`, consulta por ID, actualización, borrado, validación de email y duplicado (`409`), ID inexistente (`404`) y bloqueo de borrado en uso (`409`).
  - `products.test.js`: alta con relaciones válidas, listado enriquecido con nombres de categoría/proveedor, filtros combinados (`search`, `category_id`, `supplier_id`), actualización, borrado, SKU único (`409`), precio/stock inválidos (`400`) y claves foráneas inexistentes (`400`).
  - `security.test.js`: verificación de cabeceras de seguridad y ausencia de `X-Powered-By`, rechazo de JSON malformado (`400`), límite de tamaño de payload (`413`), resistencia frente a cadenas tipo SQL injection en búsqueda/campos y comprobación de que los errores no filtran *stack traces*.

### Revisión básica de seguridad
Dado que la aplicación no incluye autenticación por diseño, la revisión de seguridad se centrará en el endurecimiento defensivo del backend, la base de datos y el frontend:

1. **Prevención de inyección SQL**: uso estricto de sentencias preparadas con parámetros enlazados (`?`) en todos los repositorios; prohibición de interpolar entradas de usuario en SQL.
2. **Prevención de XSS (Cross-Site Scripting)**: en el frontend vanilla, todo dato procedente de la API o del usuario se renderizará mediante `textContent`, `value` o creación explícita de nodos DOM (`document.createElement`), evitando `innerHTML` con contenido no confiable.
3. **Validación estricta y lista blanca de campos**: validar tipos, rangos, formatos y longitudes máximas en el servidor, extrayendo únicamente los campos permitidos del `req.body` (prevención de *mass assignment*).
4. **Cabeceras HTTP de seguridad**:
   - Desactivar `X-Powered-By` (`app.disable('x-powered-by')`).
   - `X-Content-Type-Options: nosniff`
   - `X-Frame-Options: DENY`
   - `Referrer-Policy: no-referrer`
   - `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'`
5. **Control de tamaño de peticiones**: limitar `express.json({ limit: '16kb' })` para evitar agotamiento de memoria por cuerpos excesivos.
6. **Manejo seguro de errores**: capturar excepciones en un middleware centralizado, registrando el detalle técnico solo en el servidor y devolviendo al cliente mensajes controlados sin rutas internas ni *stack traces*.
7. **Seguridad de la cadena de suministro**: reducir al mínimo las dependencias en `package.json` y ejecutar `npm audit` durante la Fase 5, documentando los resultados en `docs/security-review.md`.
