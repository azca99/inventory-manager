# Informe de Revisión Básica de Seguridad — Fase 5 (Inventory Manager)

**Fecha de auditoría:** 27/12/2026  
**Alcance:** backend (`src/`), frontend (`public/`), base de datos SQLite (`src/db/`), dependencias (`package.json`, `package-lock.json`) y archivos versionados en Git.  
**Contexto de diseño:** aplicación web académica local sin autenticación ni servicios externos (según `PLAN.md`), con acceso restringido a `localhost`.

---

## 1. Resumen de la auditoría

| Área revisada | Estado | Evidencia / verificación realizada |
| :--- | :---: | :--- |
| **1. Inyección SQL** | **CORRECTO** | 100 % consultas preparadas con `?`; escape de comodines `%` y `_` en `LIKE`; verificado por inspección estática y `tests/security.test.js`. |
| **2. Vulnerabilidades XSS** | **CORRECTO** | 0 usos de `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval` ni scripts/estilos/handlers inline en `public/`; CSP restrictiva `script-src 'self'`. |
| **3. Validación en servidor** | **CORRECTO** | Validación autoritativa de `:id`, query strings, tipos, rangos, formatos, longitudes y extracción por lista blanca (*allow-list*) en `src/validators/*`; límite JSON `16kb`. |
| **4. Cabeceras HTTP de seguridad** | **CORREGIDO / CORRECTO** | `X-Powered-By` desactivado; `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy` y `CSP` activos; añadido `Cache-Control: no-store` en `/api/*`. |
| **5. Integridad referencial** | **CORRECTO** | `PRAGMA foreign_keys = ON` en cada conexión, `ON DELETE RESTRICT` en `products.category_id` y `products.supplier_id`, y `CHECK` de tipos/rangos en SQLite. |
| **6. Exposición de información en errores** | **CORREGIDO / CORRECTO** | Errores `500` devuelven mensaje genérico sin *stack traces*, SQL ni rutas; eliminada la reflexión de `req.originalUrl` en errores `404` de `/api/*`. |
| **7. Acceso restringido a `localhost`** | **CORRECTO** | `src/server.js` solo permite `127.0.0.1`, `localhost` y `::1`, rechazando `HOST=0.0.0.0`; verificado en `tests/security.test.js`. |
| **8. Dependencias (`npm audit`)** | **CORRECTO** | Única dependencia directa `express@5.3.0`; `npm audit` reportó `found 0 vulnerabilities`. |
| **9. Credenciales y archivos sensibles en Git** | **CORRECTO** | `git ls-files` y `.gitignore` auditados: sin `.env`, sin archivos `.sqlite`/`.db`, sin `node_modules/` ni secretos en el repositorio. |

---

## 2. Revisión detallada por área

### 2.1. Prevención de inyección SQL
- **Inspección de código:** revisados `src/repositories/categoryRepository.js`, `src/repositories/supplierRepository.js`, `src/repositories/productRepository.js` y `src/db/seed.js`. Todas las consultas utilizan sentencias preparadas de `node:sqlite` (`db.prepare(...)`) con parámetros enlazados (`?`). En `productRepository.js`, la cláusula `WHERE` solo ensambla fragmentos estáticos controlados por el servidor y pasa todos los valores como parámetros.
- **Protección de comodines `LIKE`:** `escapeLikePattern()` en `src/validators/common.js` escapa `\`, `%` y `_` junto con `ESCAPE '\'`.
- **Verificación:** `tests/security.test.js` envía `' OR 1=1; DROP TABLE products; --` en `?search=` y en `POST /api/categories`, comprobando que se trata como dato literal y que la tabla `products` conserva sus 8 registros intactos.

### 2.2. Prevención de XSS (Cross-Site Scripting)
- **Escaneo estático ejecutado sobre `public/`:**
  ```powershell
  Select-String -Path public\**\*.js,public\*.html -Pattern 'innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function|on[a-z]+\s*=|<script>|<style>'
  ```
- **Resultado:** 0 usos inseguros. Toda construcción de DOM en `public/js/ui.js` y `public/js/views/*.js` emplea `document.createElement`, `textContent`, `value` y `replaceChildren`. Los eventos se registran con `addEventListener`.
- **Defensa en profundidad:** cabecera `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'` verificada sin violaciones en Chrome (Fase 4) y en `tests/security.test.js`.

### 2.3. Validación de datos en el servidor
- Todos los validadores (`src/validators/*.js`) rechazan cuerpos no objeto (`null`, arrays, primitivos), aplican **lista blanca de campos** (previniendo *mass assignment*, verificado en `tests/products.test.js` enviando `role: 'admin'` e `id: 999`), normalizan cadenas (`.trim()`, SKU en mayúsculas, email en minúsculas) y comprueban longitudes máximas, formatos (email, teléfono, SKU), `price >= 0` y `stock` entero `>= 0`.
- Los parámetros `:id` y los filtros numéricos (`category_id`, `supplier_id`) exigen coincidencia estricta `/^[1-9]\d*$/` y rango seguro.
- `express.json({ limit: '16kb' })` limita el tamaño del cuerpo para mitigar abuso de memoria (`413 PAYLOAD_TOO_LARGE`).

### 2.4. Cabeceras HTTP de seguridad
- `app.disable('x-powered-by')` en `src/app.js` oculta la tecnología del servidor.
- `src/middlewares/securityHeaders.js` aplica en todas las respuestas:
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: no-referrer`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
  - `Content-Security-Policy` restrictiva (`'self'`, sin `'unsafe-inline'`).
- **Mejora aplicada en esta auditoría:** se añadió `Cache-Control: no-store` en `src/routes/index.js` para todas las rutas `/api/*`, evitando el almacenamiento en caché de respuestas dinámicas de la API.

### 2.5. Integridad referencial y restricciones de base de datos
- `src/db/database.js` ejecuta `PRAGMA foreign_keys = ON;` al abrir cada conexión SQLite (verificado también en `/api/health`).
- `src/db/schema.sql` declara:
  - `FOREIGN KEY` en `products(category_id)` y `products(supplier_id)` con `ON DELETE RESTRICT ON UPDATE CASCADE`.
  - Restricciones `UNIQUE COLLATE NOCASE` en `categories(name)`, `suppliers(email)` y `products(sku)`.
  - Restricciones `CHECK(typeof(stock) = 'integer' AND stock >= 0)` y `CHECK(typeof(price) IN ('integer', 'real') AND price >= 0)`.
- Verificado en `tests/categories.test.js`, `tests/suppliers.test.js` y `tests/products.test.js`.

### 2.6. Exposición de información interna en errores
- `src/middlewares/errorHandler.js` captura todas las excepciones:
  - Los errores previstos (`AppError`, JSON inválido, tamaño > 16 KB y restricciones SQLite) devuelven códigos y mensajes controlados.
  - Los errores inesperados se registran solo en consola de servidor (`console.error`) y responden `500 INTERNAL_ERROR` con mensaje genérico, sin *stack traces*, SQL ni rutas del sistema de archivos.
- **Hallazgo menor detectado y corregido:** `apiNotFoundHandler` devolvía `Ruta no encontrada: ${req.method} ${req.originalUrl}`, reflejando rutas suministradas por el cliente. Se sustituyó por el mensaje fijo `'El endpoint solicitado no existe.'` y se verificó mediante `tests/security.test.js`.

### 2.7. Acceso restringido a `localhost`
- `src/server.js` valida `process.env.HOST` contra `ALLOWED_LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1'])` (por defecto `127.0.0.1`) y aborta el arranque si se intenta enlazar a una interfaz externa como `0.0.0.0`.
- Verificado de forma automatizada en `tests/security.test.js`.

### 2.8. Auditoría de dependencias (`npm audit`)
- **Comando ejecutado:**
  ```powershell
  npm audit
  ```
- **Resultado real obtenido:**
  ```text
  found 0 vulnerabilities
  ```
- **Superficie de dependencias:** `package.json` declara una única dependencia directa (`express@5.3.0`) y cero dependencias de desarrollo, minimizando la superficie de ataque de la cadena de suministro. No fue necesaria ninguna actualización de dependencias.

### 2.9. Credenciales y archivos sensibles versionados
- **Comando ejecutado:** `git ls-files` y revisión de `.gitignore`.
- **Resultado:** no existen credenciales, claves API, contraseñas, archivos `.env`, archivos de base de datos (`data/*.sqlite*`), logs ni `node_modules/` versionados en Git. Los correos presentes en `src/db/seed.js` son datos ficticios bajo el dominio reservado RFC 2606 (`*.example.com`).

---

## 3. Problemas encontrados y correcciones realizadas

No se detectaron vulnerabilidades críticas, altas ni medias. Se aplicaron **dos mejoras de endurecimiento de bajo riesgo** sin añadir dependencias ni alterar el contrato funcional:

1. **Eliminación de reflexión de URL en errores `404` (`src/middlewares/errorHandler.js`)**: `apiNotFoundHandler` dejó de incluir `req.originalUrl` en el cuerpo JSON de respuesta.
2. **Cabecera `Cache-Control: no-store` en endpoints de API (`src/routes/index.js`)**: evita que navegadores o cachés intermedias almacenen respuestas dinámicas de `/api/*`.

Ambas correcciones quedaron cubiertas y validadas en `tests/security.test.js` (`30/30` pruebas superadas tras el cambio).

---

## 4. Limitaciones asumidas por alcance y recomendaciones futuras

Conforme a `PLAN.md`, esta aplicación está concebida para ejecutarse únicamente en entorno local (`localhost`) sin autenticación. Si en el futuro se desplegara en una red compartida o en producción, sería imprescindible incorporar:
- Autenticación y control de acceso por roles.
- Transporte cifrado mediante HTTPS (TLS) detrás de un proxy inverso.
- Limitación de tasa (*rate limiting*) y registro estructurado de auditoría.
