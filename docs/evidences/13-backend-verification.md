# Informe de Verificación del Backend — Fase 3 (Inventory Manager)

**Fecha de verificación:** 25/12/2026  
**Entorno:** Windows · Node.js `v25.2.1` · npm `11.9.0` · Express `5.3.0` · SQLite vía `node:sqlite`  
**Referencias aplicadas:** `PLAN.md` y Skill `.agents/skills/rest-api-express-sqlite/SKILL.md`

---

## 1. Inicialización y revisión del proyecto existente

Se revisó la implementación existente en el repositorio para reutilizarla sin regenerar código innecesariamente:

### Comandos ejecutados
```powershell
node -v
npm -v
npm ls --depth=0
```

### Resultados obtenidos
- **Node.js:** `v25.2.1` (cumple `engines.node >= 22.5.0` requerido por `node:sqlite`).
- **npm:** `11.9.0`.
- **Dependencias instaladas:** únicamente `express@5.3.0` (`0 vulnerabilities`).
- **`package.json` verificado:** `"type": "module"`, scripts `start` (`node src/server.js`), `seed` (`node src/db/seed.js`) y `test` (`node --test tests/*.test.js`).
- **Estructura en `src/` completa:** presentes `app.js`, `server.js`, `db/` (`database.js`, `schema.sql`, `seed.js`), `middlewares/` (`securityHeaders.js`, `errorHandler.js`), `validators/` (`common.js`, `categoryValidator.js`, `supplierValidator.js`, `productValidator.js`), `repositories/`, `controllers/` y `routes/` para las 3 entidades más `/api/health`. No faltaba ningún endpoint CRUD.

---

## 2. Verificación de base de datos SQLite e idempotencia del seed

### Comandos ejecutados
1. Ejecución repetida sobre la base de datos del proyecto (`data/inventory.sqlite`):
   ```powershell
   npm run seed
   npm run seed
   ```
2. Inspección de `sqlite_master`, `PRAGMA foreign_keys`, `PRAGMA journal_mode`, `PRAGMA foreign_key_list('products')` y recuentos mediante `openDatabase()`.
3. Ejecución desde cero en una base de datos SQLite temporal (`DB_PATH=<temp>/verify.sqlite`) para comprobar la creación inicial y la idempotencia sin alterar `data/inventory.sqlite`:
   - 1.ª ejecución de `node src/db/seed.js` con `DB_PATH` temporal.
   - 2.ª ejecución de `node src/db/seed.js` con `DB_PATH` temporal.

### Resultados obtenidos
- **Tablas creadas:** `categories`, `suppliers` y `products`.
- **Índices creados:** `idx_products_category_id`, `idx_products_supplier_id`, `idx_products_name` (además de los índices implícitos de `UNIQUE`).
- **PRAGMAs activos:** `foreign_keys = 1` y `journal_mode = wal`.
- **Claves foráneas en `products`:**
  - `category_id → categories(id)` con `ON DELETE RESTRICT` y `ON UPDATE CASCADE`.
  - `supplier_id → suppliers(id)` con `ON DELETE RESTRICT` y `ON UPDATE CASCADE`.
- **Seed inicial en BD temporal nueva:** `Seed completado: 4 categorías, 4 proveedores y 8 productos insertados.`
- **Segunda ejecución (idempotencia):** `Seed completado: 0 categorías, 0 proveedores y 0 productos insertados.` (tanto en la BD temporal como en `data/inventory.sqlite`).
- **Restricción directa SQLite `CHECK(typeof(stock) = 'integer' AND stock >= 0)`:** inserciones directas en `products` con `stock = -1`, `1.5` y `'abc'` rechazadas por `CHECK constraint failed`.
- **Estado de `data/inventory.sqlite` al finalizar todas las pruebas:** intacto (`4` categorías, `4` proveedores y `8` productos).

---

## 3. Pruebas funcionales HTTP reales y persistencia

Todas las pruebas de escritura y reinicio se ejecutaron levantando el proceso real `node src/server.js` en `http://127.0.0.1:3201` contra una base de datos SQLite temporal en disco (`DB_PATH=<tmpdir>/verify.sqlite`, eliminada al finalizar) y enviando peticiones HTTP reales mediante `fetch` nativo de Node.js. Adicionalmente se ejecutaron comprobaciones de casos límite de `PUT`, query strings y cuerpo vacío sobre `createApp()` en `:memory:`.

### Matriz de comprobaciones ejecutadas

| ID | Comprobación / Petición HTTP real | Resultado esperado | Resultado obtenido | Estado |
| :--- | :--- | :--- | :--- | :---: |
| **DB-01** | `node src/db/seed.js` en BD temporal nueva | Código salida `0`; 4 cat / 4 prov / 8 prod | Código `0`; `4 categorías, 4 proveedores y 8 productos insertados` | **SUPERADA** |
| **DB-02** | Segunda ejecución de `node src/db/seed.js` | Código salida `0`; 0 insertados | Código `0`; `0 categorías, 0 proveedores y 0 productos insertados` | **SUPERADA** |
| **SEC-01** | Arranque `src/server.js` con `HOST=0.0.0.0` | Rechazo (`exit != 0`) por restricción localhost | `exit 1` con mensaje `Acceso restringido a localhost` | **SUPERADA** |
| **API-01** | `GET /api/health` | `200`, `status: "ok"`, `foreign_keys: true` | `200`, `status: "ok"`, `foreign_keys: true` | **SUPERADA** |
| **SEC-02** | Cabeceras HTTP en `GET /api/health` | Sin `X-Powered-By`; presentes `nosniff`, `DENY`, `no-referrer`, `CSP` | Todas presentes y `X-Powered-By` ausente | **SUPERADA** |
| **CAT-01** | `GET /api/categories` y `GET /api/categories/1` | `200` (`total: 4`) y `200` con `product_count` | `200` (`total: 4`) y `200` (`Electrónica`, `product_count: 3`) | **SUPERADA** |
| **SUP-01** | `GET /api/suppliers` y `GET /api/suppliers/1` | `200` (`total: 4`) y `200` con `product_count` | `200` (`total: 4`) y `200` (`TecnoSur Distribuciones S.L.`, `product_count: 3`) | **SUPERADA** |
| **PRD-01** | `GET /api/products`, `GET /api/products/1`, `GET /api/products?search=Monitor&category_id=1&supplier_id=1` | `200` (`total: 8`), detalle con `category_name`/`supplier_name`, filtro `total: 1` | `200` (`total: 8`), `200` (`Electrónica`/`TecnoSur Distribuciones S.L.`), filtro `200` (`total: 1`) | **SUPERADA** |
| **CAT-02** | CRUD Categorías: `POST` → `PUT` → `DELETE` → `GET` | `201` → `200` → `204` → `404` | `201` → `200` (`Almacenamiento Pro`) → `204` → `404` | **SUPERADA** |
| **SUP-02** | CRUD Proveedores: `POST` → `PUT` → `DELETE` → `GET` | `201` → `200` → `204` → `404` | `201` → `200` (`pedidos@datastore.example.com`) → `204` → `404` | **SUPERADA** |
| **PRD-02** | CRUD Productos: `POST` (`sku: "tmp-ssd-1tb"`) → `PUT` → `DELETE` → `GET` | `201` (`SKU` en mayúsculas) → `200` → `204` → `404` | `201` (`TMP-SSD-1TB`) → `200` (`stock: 20`) → `204` → `404` | **SUPERADA** |
| **VAL-01** | Campos obligatorios vacíos (`POST` en categorías, proveedores y productos) | `400` / `400` / `400` (`VALIDATION_ERROR`) | `400` / `400` / `400` (`VALIDATION_ERROR`) | **SUPERADA** |
| **VAL-02** | `POST /api/products` con `price: -5` y con `stock: -1` | `400` y `400` (`VALIDATION_ERROR`) | `400` y `400` (`VALIDATION_ERROR`) | **SUPERADA** |
| **VAL-03** | `POST /api/products` con `stock: 2.5` y con `stock: "10"` | `400` y `400` (`VALIDATION_ERROR`) | `400` y `400` (`VALIDATION_ERROR`) | **SUPERADA** |
| **VAL-04** | `POST /api/products` con SKU duplicado (`elec-mon-27`) | `409` (`CONFLICT`) | `409` (`CONFLICT`) | **SUPERADA** |
| **INT-01** | `POST /api/products` con `category_id: 9999` y con `supplier_id: 9999` | `400` y `400` (`INVALID_REFERENCE`) | `400` y `400` (`INVALID_REFERENCE`) | **SUPERADA** |
| **INT-02** | `DELETE /api/categories/1` y `DELETE /api/suppliers/1` (con productos asociados) | `409` y `409` (`REFERENTIAL_INTEGRITY_CONFLICT`) | `409` y `409` (`REFERENTIAL_INTEGRITY_CONFLICT`) | **SUPERADA** |
| **ERR-01** | `GET /api/products/abc`, JSON malformado `{json roto`, payload > 16 KB, `GET /api/inexistente` | `400` / `400` / `413` / `404` | `400` (`INVALID_ID`) / `400` (`INVALID_JSON`) / `413` (`PAYLOAD_TOO_LARGE`) / `404` (`NOT_FOUND`) | **SUPERADA** |
| **PER-01** | `POST` categoría + proveedor + producto → detener `src/server.js` → reiniciar `src/server.js` → `GET` de los 3 | `200` en los 3 recursos tras el reinicio | `200` en los 3 (`Persistencia`, `persistencia@example.com`, `PERS-001` con `stock: 7`) | **SUPERADA** |
| **EDGE-01** | Casos límite adicionales: `POST` sin cuerpo, `PUT` con nombre/email/SKU duplicado, `PUT` con FK inexistente, `?category_id=abc`, email inválido, `CHECK` directo SQLite (`-1`, `1.5`, `'abc'`) | `400`, `409×3`, `400`, `400`, `400`, 3 bloqueos SQLite | Todos coincidentes (`400`, `409×3`, `400`, `400`, `400`, `BLOCKED:-1/1.5/abc`) | **SUPERADA** |

### Resumen cuantitativo
- **Comprobaciones ejecutadas:** 20 bloques (27 aserciones independientes).
- **Superadas:** 20 / 20 (100 %).
- **Fallidas:** 0.

---

## 4. Errores encontrados y correcciones realizadas

- **Errores funcionales o de seguridad detectados durante esta verificación:** **ninguno**. Todos los endpoints CRUD, validaciones, códigos HTTP, cabeceras de seguridad, restricciones SQLite y la persistencia tras reinicio funcionaron conforme a `PLAN.md` y a la Skill en la primera pasada.
- **Observación operativa (no bloqueante):** Node.js `v25.2.1` imprime en `stderr` el aviso informativo `ExperimentalWarning: SQLite is an experimental feature` al cargar `node:sqlite`. No afecta a la ejecución, códigos de salida ni respuestas HTTP.

---

## 5. Aplicación de la Skill `rest-api-express-sqlite`

La verificación confirmó el cumplimiento punto por punto de `.agents/skills/rest-api-express-sqlite/SKILL.md`:

1. **Arquitectura por capas y separación `app.js` / `server.js`**: `createApp(db)` permite probar la aplicación en memoria o contra archivos temporales sin acoplarse a un puerto fijo ni a un singleton global; `server.js` gestiona la apertura de disco, el cierre controlado y la restricción a `localhost`.
2. **Endpoints REST y eficiencia**: prefijo `/api`, verbos y códigos HTTP estándar (`200`, `201`, `204`, `400`, `404`, `409`, `413`, `500`), consultas con `JOIN` en productos y `COUNT(p.id)` en categorías y proveedores para evitar peticiones N+1.
3. **Contrato JSON uniforme**: `{ data }` en recursos individuales, `{ data, meta: { total } }` en listados y `{ error: { code, message, details? } }` en errores.
4. **Validación por lista blanca y gestión centralizada de errores**: validación estricta de `:id`, filtros de query y cuerpos de petición (incluyendo `stock` entero no negativo); mapeo centralizado de `AppError`, JSON inválido, límite de 16 KB y restricciones de SQLite en `errorHandler.js` sin filtrar *stack traces*.
5. **SQL parametrizado e integridad referencial**: sentencias preparadas con `?` en todos los repositorios, `PRAGMA foreign_keys = ON`, `ON DELETE RESTRICT` y `seed.js` idempotente.
6. **Seguridad básica y mínima huella**: única dependencia `express`, `x-powered-by` desactivado, cabeceras defensivas + CSP y acceso restringido a `127.0.0.1` / `localhost` / `::1`.

---

## 6. Estado final del backend

El backend y la base de datos SQLite de **Inventory Manager** se encuentran **completos, verificados y listos para la Fase 4 (Frontend e integración)**:

- `data/inventory.sqlite` inicializada con los datos de prueba originales intactos (`4` categorías, `4` proveedores, `8` productos).
- Arranque verificado con `node src/server.js` restringido a `localhost`.
- Pendientes para fases posteriores según `PLAN.md`:
  - **Fase 4:** implementación del frontend vanilla en `public/`.
  - **Fase 5:** suite completa de pruebas automatizadas (`tests/*.test.js`) y auditoría de seguridad (`docs/security-review.md`).
  - **Fase 6:** documentación final (`README.md`) y entrega.
