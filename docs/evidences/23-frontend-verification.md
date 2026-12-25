# Informe de Verificación Funcional del Frontend — Fase 4 (Inventory Manager)

**Fecha de verificación:** 25/12/2026  
**Entorno:** Windows · Google Chrome (DevTools remoto) · Node.js `v25.2.1` · Servidor local en `http://127.0.0.1:3000`  
**Referencias aplicadas:** `PLAN.md` y Skill `.agents/skills/vanilla-crud-ui/SKILL.md`

---

## 1. Resumen ejecutivo

Se arrancó la aplicación con `node src/server.js` en `http://127.0.0.1:3000` y se ejecutó una verificación funcional completa en Google Chrome cubriendo interfaz, diseño responsive, CRUD de las tres entidades, búsqueda y filtros, validaciones, conflictos de integridad referencial, persistencia tras recarga y auditoría de consola y red.

- **Comprobaciones ejecutadas:** 24 casos agrupados en 5 bloques.
- **Superadas:** 24 / 24 (100 %).
- **Fallidas:** 0.
- **Datos originales conservados:** sí (`8` productos, `3` con stock bajo o agotado, `4` categorías y `4` proveedores intactos tras limpiar los registros temporales).
- **Errores inesperados de aplicación en consola:** 0 (tras las correcciones aplicadas en `public/index.html` y `public/favicon.svg`).

---

## 2. Tabla de comprobaciones ejecutadas

### Bloque 1 — Interfaz y diseño responsive

| ID | Comprobación realizada | Resultado esperado | Resultado obtenido real | Estado |
| :--- | :--- | :--- | :--- | :---: |
| **UI-01** | Recarga forzada (`ignoreCache`) de `http://127.0.0.1:3000` | Carga completa de HTML, CSS, ES Modules, favicon y datos iniciales; estado `API conectada`; 0 errores en consola | Todos los recursos respondieron `200`/`304` (`/`, `/css/styles.css`, `/js/*.js`, `/favicon.svg`, `/api/health`, `/api/*`); estado `API conectada`; KPIs `8 / 3 / 4 / 4`; `0` mensajes en consola | **SUPERADA** |
| **UI-02** | Visualización inicial de productos e indicadores de stock | 8 productos sembrados con badges diferenciados según stock | 8 filas mostradas: `En stock` ×5 (`60`, `42`, `25`, `14`, `6`), `Stock bajo` ×2 (`5`, `3`) y `Agotado` ×1 (`0`) | **SUPERADA** |
| **UI-03** | Navegación entre pestañas (`Productos` → `Categorías` → `Proveedores` → `Productos`) | Cambio de `aria-selected="true"` y visibilidad del panel activo mostrando registros almacenados | `Categorías` mostró 4 registros con `product_count`; `Proveedores` mostró 4 registros con `product_count`; regreso a `Productos` con 8 registros; paneles inactivos con `hidden: true` | **SUPERADA** |
| **UI-04** | Diseño responsive en viewport móvil (`390×844`) y restauración a escritorio (`1280×900`) | Sin desbordamiento horizontal de página; filtros apilados y tabla con scroll horizontal encapsulado | `innerWidth = 390`, `documentElement.scrollWidth = 390`, `body.scrollWidth = 390` (`0` overflow global); filtros apilados verticalmente (`width: 314px`); scroll contenido en `.table-wrapper` (`clientWidth: 340`, `scrollWidth: 941`) | **SUPERADA** |

### Bloque 2 — Operaciones CRUD y actualización sin recarga

| ID | Comprobación realizada | Resultado esperado | Resultado obtenido real | Estado |
| :--- | :--- | :--- | :--- | :---: |
| **CRUD-01** | Crear categoría temporal (`Cat Verif Temp`) | Alerta de éxito, nueva fila y KPI `Categorías = 5` sin recargar | Alerta `"Categoría «Cat Verif Temp» creada correctamente."`, tabla actualizada (`5 categorías registradas`) y KPI `Categorías = 5` sin recargar | **SUPERADA** |
| **CRUD-02** | Editar categoría (`Cat Verif Temp` → `Cat Verif Editada`) | Alerta de éxito y fila actualizada sin recargar | Alerta `"Categoría «Cat Verif Editada» actualizada correctamente."` y nombre actualizado en la tabla sin recargar | **SUPERADA** |
| **CRUD-03** | Crear proveedor temporal (`Prov Verif Temp`, `verif.temp@example.com`, `+34 611 222 333`, `Av. Prueba 42`) | Alerta de éxito, nueva fila y KPI `Proveedores = 5` sin recargar | Alerta `"Proveedor «Prov Verif Temp» creado correctamente."`, tabla actualizada (`5 proveedores registrados`) y KPI `Proveedores = 5` sin recargar | **SUPERADA** |
| **CRUD-04** | Editar proveedor (`Prov Verif Temp` → `Prov Verif Editado`) | Alerta de éxito y fila actualizada sin recargar | Alerta `"Proveedor «Prov Verif Editado» actualizado correctamente."` y fila actualizada sin recargar | **SUPERADA** |
| **CRUD-05** | Crear producto temporal (`VERIF-UI-01`, `Producto Verif Temp`, `29.90 €`, stock `3`, asociado a `Cat Verif Editada` y `Prov Verif Editado`) | Alerta de éxito, fila con badge `Stock bajo` y KPIs `9 / 4 / 5 / 5` sin recargar | Alerta `"Producto «Producto Verif Temp» creado correctamente."`, fila con badge `Stock bajo` (`3`) y KPIs actualizados a `9 / 4 / 5 / 5` sin recargar | **SUPERADA** |
| **CRUD-06** | Editar producto (`Producto Verif Editado`, stock `0`) | Alerta de éxito y cambio de badge a `Agotado` sin recargar | Alerta `"Producto «Producto Verif Editado» actualizado correctamente."`, fila actualizada con stock `0` y badge `Agotado` sin recargar | **SUPERADA** |
| **CRUD-07** | Confirmación de borrado — pulsar `Cancelar` al intentar eliminar `Producto Verif Editado` | El diálogo se cierra y el producto NO se elimina | El producto permaneció en la tabla (`Productos = 9`) sin enviarse petición `DELETE` | **SUPERADA** |
| **CRUD-08** | Confirmación de borrado — confirmar eliminación de producto, categoría y proveedor temporales | Eliminación secuencial con alertas de éxito y restauración de los KPIs originales sin recargar | Eliminados `Producto Verif Editado` (`Productos = 8`, `Stock bajo = 3`), `Cat Verif Editada` (`Categorías = 4`) y `Prov Verif Editado` (`Proveedores = 4`); alertas de éxito mostradas en los tres casos | **SUPERADA** |

### Bloque 3 — Funcionalidades (búsqueda, filtros, indicadores y desplegables dinámicos)

| ID | Comprobación realizada | Resultado esperado | Resultado obtenido real | Estado |
| :--- | :--- | :--- | :--- | :---: |
| **FUNC-01** | Búsqueda de productos por texto (`Monitor`) y botón `Limpiar` | 1 resultado coincidente (`ELEC-MON-27`) y restauración de los 8 productos al limpiar | `"1 producto coincide con los filtros"` (`Monitor LED 27" QHD`); tras `Limpiar`, `"8 productos en el inventario"` | **SUPERADA** |
| **FUNC-02** | Filtro por categoría (`Electrónica`), combinado con proveedor (`TecnoSur Distribuciones S.L.` y luego `OfiConfort Ibérica`) y botón `Limpiar` | 3 productos con Electrónica / Electrónica+TecnoSur; 0 resultados y estado vacío con Electrónica+OfiConfort; restauración a 8 al limpiar | 3 productos (`ELEC-MON-27`, `ELEC-RAT-ERG`, `ELEC-TEC-MEC`); con `OfiConfort Ibérica` mostró `"0 productos coinciden con los filtros"` y `"No se encontraron productos con los filtros aplicados."`; `Limpiar` restauró los 8 productos | **SUPERADA** |
| **FUNC-03** | Indicadores visuales de stock bajo y agotado | Transición visual correcta (`Stock bajo` para `1–5`, `Agotado` para `0`, `En stock` para `> 5`) | Confirmado en datos iniciales y en el producto temporal al pasar de stock `3` (`Stock bajo`) a `0` (`Agotado`) | **SUPERADA** |
| **FUNC-04** | Actualización dinámica de `<select>` de categorías y proveedores en el formulario de productos | `Cat Verif Editada` y `Prov Verif Editado` disponibles inmediatamente sin recargar la página | Ambos aparecieron en los desplegables `#product-category` y `#product-supplier` al abrir `+ Nuevo producto` sin recargar | **SUPERADA** |

### Bloque 4 — Validación de formularios y gestión de errores

| ID | Comprobación realizada | Resultado esperado | Resultado obtenido real | Estado |
| :--- | :--- | :--- | :--- | :---: |
| **VAL-01** | Envío de formularios vacíos en Categorías, Proveedores y Productos | Mensajes de error accesibles en cada campo obligatorio | Categoría: error en `name`; Proveedor: errores en `name` y `email`; Producto: errores en los 6 campos obligatorios (`sku`, `name`, `price`, `stock`, `category_id`, `supplier_id`) | **SUPERADA** |
| **VAL-02** | Precio negativo (`-15`) y stock negativo (`-2`) en formulario de producto | Bloqueo en cliente con mensajes claros en ambos campos | Mostrados simultáneamente `"Introduce un precio numérico mayor o igual a 0."` en `price` y `"El stock debe ser un número entero mayor o igual a 0."` en `stock` | **SUPERADA** |
| **VAL-03** | Stock decimal (`2.5`) con precio válido (`29.90`) | Error solo en el campo `stock` | Error de precio limpiado; error mantenido en `stock`: `"El stock debe ser un número entero mayor o igual a 0."` | **SUPERADA** |
| **VAL-04** | SKU duplicado (`ELEC-MON-27`) | Respuesta HTTP `409 Conflict` mapeada al campo `sku` sin cerrar el diálogo | Recibido `409`; mostrado `"El SKU ya está en uso."` junto al campo `sku` manteniendo el modal abierto | **SUPERADA** |
| **VAL-05** | Intento de eliminar categoría en uso (`Electrónica`) y proveedor en uso (`TecnoSur Distribuciones S.L.`) | Respuesta HTTP `409 Conflict`, alerta de error visible y registros preservados | En ambos casos se mostró la alerta `"No se puede eliminar el registro porque tiene productos asociados."` y ambos registros permanecieron intactos (`3` productos asociados cada uno) | **SUPERADA** |

### Bloque 5 — Integración, persistencia y auditoría de consola

| ID | Comprobación realizada | Resultado esperado | Resultado obtenido real | Estado |
| :--- | :--- | :--- | :--- | :---: |
| **INT-01** | Persistencia tras recargar la página (`reload`) con los 3 registros temporales creados y editados | Todos los registros y contadores se mantienen tras recargar desde SQLite | Tras `reload`: KPIs `9 / 4 / 5 / 5`; `Producto Verif Editado` (`VERIF-UI-01`, `29,90 €`, stock `0`, `Agotado`), `Cat Verif Editada` (`1` producto) y `Prov Verif Editado` (`1` producto) persistieron íntegramente | **SUPERADA** |
| **INT-02** | Auditoría de consola y red durante toda la sesión | 0 errores JS de la aplicación, 0 violaciones CSP, 0 `404`/`500` inesperados | Solo 3 respuestas `409 Conflict` provocadas intencionadamente en las pruebas de negocio y gestionadas en la UI; 0 errores JS propios, 0 violaciones CSP, 0 `404` y 0 `500` *(nota: 1 aviso externo de la extensión de Chrome de Adobe Acrobat durante `reload`, ajeno a la aplicación)* | **SUPERADA** |
| **INT-03** | Recarga limpia final sobre el estado restaurado | 0 mensajes en consola, 0 peticiones fallidas y datos originales intactos | `<no console messages found>`, todas las peticiones `200`/`304`, KPIs exactos `8 / 3 / 4 / 4` | **SUPERADA** |

---

## 3. Errores encontrados y correcciones realizadas

Durante la primera verificación en Chrome realizada al finalizar la implementación de la Fase 4 se detectaron tres incidencias de navegador que fueron corregidas antes de esta verificación completa:

1. **Atributo `pattern` del SKU en Chrome moderno (error de consola)**:
   - **Causa:** Chrome compila el atributo HTML `pattern` con el flag `/v` (*unicodeSets*), donde un guion `-` sin escapar dentro de una clase de caracteres (`[A-Za-z0-9._-]`) genera `SyntaxError: Invalid character in character class`.
   - **Corrección:** se escapó el guion en `public/index.html` → `pattern="[A-Za-z0-9][A-Za-z0-9._\-]*"`.
2. **Recurso faltante `/favicon.ico` (`404 Not Found`)**:
   - **Causa:** el navegador solicitaba automáticamente `/favicon.ico` al no existir icono declarado.
   - **Corrección:** se creó el icono local `public/favicon.svg` y se enlazó en `<head>` de `public/index.html` (`<link rel="icon" type="image/svg+xml" href="/favicon.svg">`).
3. **Avisos menores de `autocomplete` en DevTools**:
   - **Causa:** seis campos de los modales carecían de atributo `autocomplete`.
   - **Corrección:** se añadieron atributos `autocomplete` apropiados (`off`, `organization`, `email`, `tel`, `street-address`) en `public/index.html`.

En la **verificación funcional completa actual** (los 24 casos anteriores) no se detectó **ningún error nuevo** en el frontend ni en la integración con el backend. No fue necesario modificar ningún archivo del backend (`src/`).

---

## 4. Aplicación de la Skill `vanilla-crud-ui`

Todas las convenciones de `.agents/skills/vanilla-crud-ui/SKILL.md` se verificaron en la implementación:

- **Estructura modular sin frameworks ni compiladores (`public/`)**: `index.html`, `css/styles.css`, `favicon.svg`, `js/api.js`, `js/ui.js`, `js/main.js` y vistas autocontenidas `js/views/{products,categories,suppliers}.js` cargadas como ES Modules nativos.
- **Compatibilidad CSP estricta y prevención XSS**: cero scripts inline, cero estilos inline y cero usos de `innerHTML` / `outerHTML` / `insertAdjacentHTML` con datos dinámicos; todo el DOM se construye con el helper `el()` (`document.createElement`, `textContent`, `value` y `replaceChildren`) y delegación de eventos con `data-action`/`data-id`.
- **Cliente API centralizado (`api.js`)**: encapsula `fetch`, parámetros `URLSearchParams`, `204 No Content`, contrato `{ data, meta }` / `{ error: { code, message, details } }` mediante `ApiError` y traducción legible de fallos de red.
- **Tablas y formularios reutilizables**: estados de carga, vacío y datos en las tres tablas; un solo `<dialog>` reutilizable por entidad para alta y edición con bloqueo del botón de envío durante la petición y sincronización automática de `<select>` relacionados.
- **Validación dual, confirmación y notificaciones accesibles**: validación HTML5 + JS con mapeo de errores del backend (`aria-invalid`, `aria-describedby`, `.field-error`), confirmación nativa `<dialog>` (`confirmDialog`) con soporte `Escape` y restauración de foco, alertas con `role="status"` / `role="alert"` y navegación accesible por pestañas con teclado.

---

## 5. Estado final del frontend

El frontend e integración de **Inventory Manager** están **completos, verificados en navegador real y listos para la Fase 5 (Pruebas automatizadas y auditoría de seguridad)**, manteniendo intactos los datos de prueba originales en `data/inventory.sqlite`.
