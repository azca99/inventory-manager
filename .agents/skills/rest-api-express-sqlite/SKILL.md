---
name: rest-api-express-sqlite
description: >-
  Defines reusable architecture, conventions, validation, SQLite integrity,
  error handling, and security practices for building lightweight REST APIs
  with Node.js, Express, and SQLite. Use when creating, extending, or reviewing
  Express + SQLite REST endpoints, database schemas, repositories, or backend
  CRUD modules without heavy ORMs or external services.
---

# REST API con Express y SQLite

Guía de convenciones para diseñar e implementar APIs REST ligeras, mantenibles y eficientes con **Node.js**, **Express** y **SQLite** (preferentemente mediante el módulo nativo `node:sqlite`, o un adaptador síncrono equivalente tras la capa de base de datos).

---

## 1. Arquitectura por capas y organización de archivos

Separar siempre la configuración de Express (`app.js`) del arranque HTTP (`server.js`) mediante una fábrica `createApp(db)` para facilitar pruebas aisladas con bases de datos en memoria (`:memory:`).

```text
src/
├── app.js                 # Fábrica createApp(db): middlewares, rutas /api, estáticos y errores
├── server.js              # Punto de entrada: abre BD en disco y ejecuta server.listen()
├── db/
│   ├── database.js        # Conexión SQLite, PRAGMAs e inicialización de schema.sql
│   ├── schema.sql         # Tablas, restricciones CHECK/UNIQUE/FK e índices
│   └── seed.js            # Script idempotente de datos iniciales
├── middlewares/
│   ├── securityHeaders.js # Cabeceras HTTP defensivas
│   └── errorHandler.js    # Clase AppError, 404 de API y middleware global de errores
├── validators/
│   ├── common.js          # Helpers reutilizables (IDs, strings, números, email, filtros)
│   └── <entity>Validator.js
├── repositories/
│   └── <entity>Repository.js  # Acceso exclusivo a SQL parametrizado
├── controllers/
│   └── <entity>Controller.js  # Orquestación HTTP (valida, invoca repositorio, responde)
└── routes/
    ├── index.js           # Monta /health y cada router de recurso bajo /api
    └── <entity>Routes.js
```

### Reglas de separación
- **Rutas**: solo mapean método/URL al controlador correspondiente.
- **Validadores**: funciones puras que limpian, validan y devuelven únicamente campos permitidos (*allow-list*).
- **Controladores**: no contienen SQL; delegan errores a `next(err)`.
- **Repositorios**: reciben la instancia `db` y encapsulan todas las sentencias SQL preparadas.

---

## 2. Endpoints REST, métodos HTTP y códigos de estado

Usar el prefijo `/api` y sustantivos en plural y minúsculas (`/api/<recursos>`). Incluir siempre `GET /api/health`.

| Operación | Método y ruta | Estado éxito | Estados de error habituales |
| :--- | :--- | :--- | :--- |
| Salud del sistema | `GET /api/health` | `200 OK` | `500` |
| Listar recursos | `GET /api/<recursos>` | `200 OK` | `400` (filtros inválidos) |
| Consultar por ID | `GET /api/<recursos>/:id` | `200 OK` | `400`, `404` |
| Crear recurso | `POST /api/<recursos>` | `201 Created` | `400`, `409`, `413` |
| Actualizar recurso | `PUT /api/<recursos>/:id` | `200 OK` | `400`, `404`, `409`, `413` |
| Eliminar recurso | `DELETE /api/<recursos>/:id` | `204 No Content` | `400`, `404`, `409` |

### Eficiencia en listados
- Resolver datos relacionados en una sola consulta con `JOIN` o subconsultas/agregaciones (`COUNT(...)`) para evitar peticiones N+1 desde el cliente.
- Admitir filtros opcionales por *query string* (ej. `?search=...&parent_id=...`) validados antes de construir los parámetros SQL.

---

## 3. Formato estándar de respuestas JSON

Establecer `Content-Type: application/json; charset=utf-8` en toda la API (salvo `204 No Content`).

- **Recurso individual (`200` / `201`)**:
  ```json
  { "data": { "id": 1, "...": "..." } }
  ```
- **Colección (`200`)**:
  ```json
  { "data": [ ... ], "meta": { "total": 10 } }
  ```
- **Error uniforme (`4xx` / `5xx`)**:
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Descripción legible del problema.",
      "details": [{ "field": "nombre_campo", "message": "Motivo concreto." }]
    }
  }
  ```
  *(Omitir `details` o devolver `[]` cuando el error no sea por campo).*

---

## 4. Validación de datos y parámetros

1. **Parámetros de ruta (`:id`)**: validar que sean enteros estrictamente positivos (`/^[1-9]\d*$/`). Rechazar cualquier otro valor con `400 Bad Request`.
2. **Cuerpo de petición (`req.body`)**:
   - Comprobar que es un objeto plano no nulo.
   - Extraer exclusivamente las propiedades permitidas (*allow-list*) para prevenir *mass assignment*.
   - Normalizar cadenas con `.trim()` y comprobar longitudes mínimas/máximas.
   - Validar tipos exactos: números finitos (`Number.isFinite`), rangos (`>= 0`), enteros (`Number.isInteger`) y formatos (email, códigos únicos, etc.).
   - Acumular todos los errores de campo en `details` antes de responder `400`.
3. **JSON malformado**: interceptar el `SyntaxError` de `express.json()` en el middleware de errores y responder `400` con código `INVALID_JSON`.

---

## 5. Gestión centralizada de errores

Definir una clase `AppError(status, code, message, details = [])` y un único middleware `errorHandler(err, req, res, next)` al final de `app.js`:

- `AppError` → responde con su `status`, `code`, `message` y `details`.
- Error de cuerpo demasiado grande (`entity.too.large` / `status === 413`) → `413 Payload Too Large` (`PAYLOAD_TOO_LARGE`).
- Error de sintaxis JSON (`err.type === 'entity.parse.failed'`) → `400 Bad Request` (`INVALID_JSON`).
- Errores de restricciones SQLite (`ERR_SQLITE_ERROR` o mensaje `SQLITE_CONSTRAINT*`):
  - `UNIQUE constraint failed` → `409 Conflict` (`CONFLICT`).
  - `FOREIGN KEY constraint failed`:
    - En `DELETE` → `409 Conflict` (`REFERENTIAL_INTEGRITY_CONFLICT`, recurso en uso).
    - En `POST` / `PUT` → `400 Bad Request` (`INVALID_REFERENCE`, referencia inexistente).
  - `CHECK constraint failed` / `NOT NULL` → `400 Bad Request` (`VALIDATION_ERROR`).
- Cualquier ruta `/api/*` no emparejada → `404 Not Found` (`NOT_FOUND`).
- Cualquier error no previsto → registrar en servidor (`console.error`) y devolver `500 Internal Server Error` (`INTERNAL_ERROR`) con mensaje genérico, **nunca** exponer *stack traces*, SQL ni rutas del sistema.

---

## 6. Consultas SQL parametrizadas e integridad referencial

### Reglas de base de datos
- Activar **`PRAGMA foreign_keys = ON;`** inmediatamente al abrir cada conexión SQLite.
- Activar **`PRAGMA journal_mode = WAL;`** cuando la base de datos sea un archivo en disco (omitir en `:memory:`).
- Definir restricciones directamente en `schema.sql`: `PRIMARY KEY`, `NOT NULL`, `UNIQUE COLLATE NOCASE`, `CHECK(...)` y `FOREIGN KEY ... REFERENCES ... ON DELETE RESTRICT ON UPDATE CASCADE`.
- Crear índices explícitos sobre todas las columnas de clave foránea y columnas frecuentes de búsqueda/ordenación.
- Hacer el script `seed.js` **idempotente** (`INSERT OR IGNORE` o comprobación previa dentro de una transacción).

### Reglas de consultas
- Usar **siempre** sentencias preparadas con marcadores `?` (`db.prepare(sql).all(...params)` / `.get(...)` / `.run(...)`).
- **Prohibido** concatenar o interpolar entradas del usuario en cadenas SQL.
- Para cláusulas `LIKE`, pasar el patrón como parámetro (`%${term}%`) y escapar comodines si se requiere coincidencia literal.
- En actualizaciones (`UPDATE`), actualizar explícitamente `updated_at = datetime('now')`.

---

## 7. Seguridad básica y mantenibilidad

- Desactivar la cabecera identificativa de Express: `app.disable('x-powered-by')`.
- Limitar el tamaño del cuerpo JSON: `express.json({ limit: '16kb' })`.
- Aplicar cabeceras defensivas en todas las respuestas:
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: no-referrer`
  - `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'`
- Mantener la huella de dependencias al mínimo (aprovechar `node:sqlite`, `node:test`, `node:assert/strict` y `fetch` nativos).
- Permitir configuración por variables de entorno con valores seguros por defecto (`PORT`, `DB_PATH`).

---

## 8. Lista de verificación al implementar un recurso

Antes de dar por terminado un recurso o cambio en la API, comprobar:
1. `PRAGMA foreign_keys` está activo y las FKs usan `ON DELETE RESTRICT`.
2. Todas las consultas SQL son parametrizadas sin interpolación de datos de usuario.
3. El validador filtra por lista blanca y valida `:id`, tipos, rangos y longitudes.
4. Los códigos HTTP (`200`, `201`, `204`, `400`, `404`, `409`, `413`, `500`) y el sobre JSON coinciden con el contrato.
5. Las pruebas automatizadas con `node:test` sobre SQLite `:memory:` cubren CRUD, validaciones, unicidad e integridad referencial.
