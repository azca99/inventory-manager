# Resultados de Pruebas Automatizadas — Fase 5 (Inventory Manager)

**Fecha de ejecución:** 27/12/2026  
**Entorno:** Windows · Node.js `v25.2.1` · npm `11.9.0`  
**Herramientas utilizadas:** `node:test`, `node:assert/strict` y `fetch` nativo (0 dependencias adicionales de testing)  
**Aislamiento de datos:** cada caso de prueba instancia una base de datos SQLite en memoria (`:memory:`) en un puerto efímero local (`127.0.0.1:0`), sin leer ni modificar `data/inventory.sqlite`.

---

## 1. Estructura de la suite de pruebas

| Archivo | Suite | Casos | Cobertura principal |
| :--- | :--- | :---: | :--- |
| `tests/helpers/testServer.js` | Helper compartido | — | Fábrica `createTestServer({ seed })` con `openDatabase(':memory:')`, `createApp(db)` y cierre idempotente. |
| `tests/health.test.js` | Sistema y `/api/health` | 3 | Estado `/api/health` (`200`, `foreign_keys: true`), `404` JSON uniforme y servicio de `GET /` (`text/html`). |
| `tests/categories.test.js` | Categorías (`/api/categories`) | 7 | Listado con `product_count`, búsqueda `?search=`, detalle por ID, CRUD completo (`201`/`200`/`204`/`404`), validaciones (`400`), duplicados insensibles a mayúsculas (`409`) y protección de integridad referencial al borrar categoría en uso (`409`). |
| `tests/suppliers.test.js` | Proveedores (`/api/suppliers`) | 6 | Listado con `product_count`, búsqueda `?search=`, detalle por ID, CRUD completo (`201`/`200`/`204`/`404`), validación de campos/email/teléfono (`400`), email duplicado (`409`) y protección al borrar proveedor en uso (`409`). |
| `tests/products.test.js` | Productos (`/api/products`) | 8 | Listado enriquecido (`category_name`, `supplier_name`), filtros combinados (`search`, `category_id`, `supplier_id`) y validación de query params, detalle por ID, CRUD completo ignorando campos no permitidos (*allow-list*), validación de precio negativo y stock negativo/decimal/cadena (`400`), SKU duplicado (`409`), claves foráneas inexistentes (`400`) y restricción directa `CHECK` de SQLite. |
| `tests/security.test.js` | Seguridad y errores | 6 | Cabeceras defensivas (`CSP`, `nosniff`, `DENY`, `no-referrer`, `Cache-Control: no-store`) y ausencia de `X-Powered-By`, JSON malformado (`400`), payload > 16 KB (`413`), resistencia a inyección SQL, escape de comodines `LIKE`, no exposición de rutas reflejadas ni *stack traces* en `404`/`500`, y rechazo de `HOST=0.0.0.0` (solo `localhost`). |
| **Total** | **5 suites** | **30** | **Cobertura completa del contrato REST, integridad y seguridad básica.** |

---

## 2. Ejecución, incidentes detectados y correcciones

### Comando ejecutado
```powershell
npm test
```
*(Equivalente a `node --test tests/*.test.js` definido en `package.json`).*

### Primera ejecución (análisis de fallos)
- **Resultado:** `29/30` pruebas superadas, `1` fallo en `tests/security.test.js` (`no filtra rutas de usuario no saneadas ni stack traces en errores 404 y 500`).
- **Causa raíz detectada:** la prueba cerraba deliberadamente `ctx.db.close()` para provocar un error interno `500` controlado; al finalizar el caso, el hook `afterEach` invocaba `ctx.close()` y volvía a llamar a `db.close()`, lanzando `ERR_INVALID_STATE: database is not open`.
- **Hallazgo adicional durante la revisión del mismo caso:** `apiNotFoundHandler` en `src/middlewares/errorHandler.js` incluía `req.originalUrl` dentro del mensaje JSON de error `404`, reflejando entrada no confiable del cliente.

### Correcciones aplicadas
1. **`tests/helpers/testServer.js`**: se hizo `close()` idempotente controlando `ERR_INVALID_STATE` si la conexión SQLite ya fue cerrada durante el test.
2. **`src/middlewares/errorHandler.js`**: se reemplazó el mensaje dinámico `Ruta no encontrada: ${req.method} ${req.originalUrl}` por el mensaje estático `'El endpoint solicitado no existe.'`, evitando reflejar rutas de usuario en respuestas `404`.
3. **`src/routes/index.js`**: se añadió `Cache-Control: no-store` en las respuestas `/api/*` y se incorporó su comprobación en `tests/security.test.js`.

### Segunda ejecución (verificación final)
- **Resultado:** **30 / 30 pruebas superadas (`0` fallos, `0` omitidas)** en `1956.18 ms`.
- **Integridad de la base de datos de la aplicación (`data/inventory.sqlite`):** comprobada tras ejecutar `npm test`; mantiene intactos los `4` categorías, `4` proveedores y `8` productos originales.

---

## 3. Evidencia de salida real de `npm test`

La salida íntegra se ha conservado en [`docs/evidences/25-npm-test-output.txt`](./evidences/25-npm-test-output.txt):

```text
> inventory-manager@1.0.0 test
> node --test tests/*.test.js

▶ API REST — Categorías (/api/categories)
  ✔ GET /api/categories lista las categorías con product_count y total (167.3128ms)
  ✔ GET /api/categories?search= filtra por nombre o descripción (45.7083ms)
  ✔ GET /api/categories/:id devuelve el detalle y rechaza IDs inválidos o inexistentes (37.3085ms)
  ✔ CRUD completo: POST (201) -> PUT (200) -> DELETE (204) -> GET (404) (95.4268ms)
  ✔ rechaza nombres vacíos, tipos inválidos y cuerpos no objeto con 400 (25.8171ms)
  ✔ rechaza nombres duplicados (insensible a mayúsculas) en POST y PUT con 409 (22.8485ms)
  ✔ impide eliminar una categoría con productos asociados (409 integridad referencial) (17.9449ms)
✔ API REST — Categorías (/api/categories) (415.906ms)

▶ Sistema y endpoint /api/health
  ✔ GET /api/health devuelve 200 con estado ok y foreign_keys activas (108.2448ms)
  ✔ GET /api/ruta-desconocida devuelve 404 JSON uniforme (21.3572ms)
  ✔ GET / sirve la interfaz HTML estática (19.0312ms)
✔ Sistema y endpoint /api/health (215.4846ms)

▶ API REST — Productos (/api/products)
  ✔ GET /api/products devuelve productos enriquecidos con categoría y proveedor (181.0716ms)
  ✔ GET /api/products soporta filtros combinados (search, category_id, supplier_id) y valida query params (69.4245ms)
  ✔ GET /api/products/:id gestiona recurso existente, ID inválido (400) e inexistente (404) (29.9703ms)
  ✔ CRUD completo: POST (201) -> PUT (200) -> DELETE (204) -> GET (404) e ignora campos no permitidos (82.2619ms)
  ✔ valida campos obligatorios, precio negativo, stock negativo/decimal/cadena y SKU inválido con 400 (36.0873ms)
  ✔ rechaza SKU duplicado (insensible a mayúsculas) en POST y PUT con 409 (20.8712ms)
  ✔ rechaza claves foráneas inexistentes (category_id y supplier_id) con 400 (18.3782ms)
  ✔ SQLite rechaza directamente stock negativo, decimal o texto no numérico mediante CHECK (7.9085ms)
✔ API REST — Productos (/api/products) (449.1694ms)

▶ Seguridad básica y gestión de errores
  ✔ incluye cabeceras HTTP defensivas y oculta X-Powered-By (197.4275ms)
  ✔ rechaza JSON malformado (400 INVALID_JSON) y cuerpos mayores a 16 KB (413 PAYLOAD_TOO_LARGE) (101.2198ms)
  ✔ resiste cadenas de inyección SQL en búsquedas y campos de texto sin alterar tablas (30.801ms)
  ✔ escapa comodines LIKE (% y _) para evitar coincidencias arbitrarias en búsquedas (19.0432ms)
  ✔ no filtra rutas de usuario no saneadas ni stack traces en errores 404 y 500 (21.1526ms)
  ✔ restringe el arranque del servidor a localhost rechazando HOST=0.0.0.0 (683.2829ms)
✔ Seguridad básica y gestión de errores (1057.0263ms)

▶ API REST — Proveedores (/api/suppliers)
  ✔ GET /api/suppliers lista los proveedores con product_count y soporta ?search= (211.8684ms)
  ✔ GET /api/suppliers/:id devuelve detalle y gestiona ID inválido (400) e inexistente (404) (44.8624ms)
  ✔ CRUD completo: POST (201) -> PUT (200) -> DELETE (204) -> GET (404) (79.7052ms)
  ✔ valida campos obligatorios, formato de email y teléfono con 400 (27.2064ms)
  ✔ rechaza emails duplicados (insensible a mayúsculas) en POST y PUT con 409 (21.0701ms)
  ✔ impide eliminar un proveedor con productos asociados (409 integridad referencial) (18.566ms)
✔ API REST — Proveedores (/api/suppliers) (406.5792ms)

ℹ tests 30
ℹ suites 5
ℹ pass 30
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1956.1838
```

*(Nota: en `stderr` aparece la traza `[Error interno] Error: database is not open` emitida deliberadamente por el servidor al provocar el caso de error `500`, confirmando que el detalle técnico se registra solo en consola de servidor mientras el cliente recibe únicamente `{ "error": { "code": "INTERNAL_ERROR", "message": "Ha ocurrido un error interno en el servidor." } }`).*
