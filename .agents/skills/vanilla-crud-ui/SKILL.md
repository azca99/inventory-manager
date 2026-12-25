---
name: vanilla-crud-ui
description: >-
  Defines reusable conventions for building lightweight, accessible, responsive,
  and XSS-safe CRUD web interfaces using vanilla HTML5, CSS3, and ES Modules
  JavaScript consuming a REST API via fetch. Use when creating, structuring, or
  reviewing framework-free frontend views, tables, forms, modals, and API clients.
---

# Interfaz Web CRUD con HTML, CSS y JavaScript Vanilla

Guía de convenciones para construir interfaces CRUD ligeras, accesibles, reutilizables y seguras sin frameworks de frontend ni herramientas de compilación.

---

## 1. Estructura modular de archivos

Servir los archivos estáticos desde `public/` utilizando **ES Modules** nativos (`<script type="module" src="/js/main.js"></script>`).

```text
public/
├── index.html          # HTML5 semántico (header, nav/tabs, main, dialog, contenedor de alertas)
├── css/
│   └── styles.css      # Variables CSS (:root), layout responsive y estilos de componentes
└── js/
    ├── api.js          # Cliente REST centralizado sobre fetch
    ├── ui.js           # Helpers DOM seguros, notificaciones, diálogos y formateo
    ├── main.js         # Punto de entrada, navegación entre vistas y estado compartido
    └── views/
        └── <entity>.js # Controlador CRUD autocontenido para cada entidad
```

### Principios de organización
- Ningún script o estilo inline en `index.html` (ni `onclick="..."`, ni `<style>`): garantiza compatibilidad con `Content-Security-Policy: script-src 'self'; style-src 'self'`.
- Cada vista en `js/views/` expone una interfaz homogénea (por ejemplo `init()`, `refresh()`) para facilitar la coordinación entre pestañas y recargar catálogos compartidos (como desplegables `<select>` de entidades relacionadas).

---

## 2. Cliente API centralizado (`api.js`)

Encapsular todas las llamadas `fetch` en un único módulo reutilizable:

- Función base `request(path, { method = 'GET', body, params } = {})`:
  - Construye *query strings* omitiendo valores vacíos (`URLSearchParams`).
  - Añade `Accept: application/json` y, cuando haya `body`, `Content-Type: application/json` con `JSON.stringify(body)`.
  - Si la respuesta es `204 No Content`, devuelve `null` sin invocar `response.json()`.
  - Parsea la respuesta JSON esperando el contrato `{ data, meta }` en éxito y `{ error: { code, message, details } }` en fallo.
  - Ante `!response.ok`, lanza una instancia de `ApiError(status, code, message, details)` para que las vistas muestren el mensaje y los errores por campo de forma consistente.
  - Captura fallos de red (`TypeError`) y los traduce a un mensaje legible de conexión.
- Exportar helpers reutilizables por recurso o genéricos: `list(resource, params)`, `getById(resource, id)`, `create(resource, payload)`, `update(resource, id, payload)`, `remove(resource, id)`.

---

## 3. Prevención estricta de XSS y manipulación segura del DOM

Regla innegociable: **nunca insertar datos de la API ni entradas del usuario mediante `innerHTML`, `outerHTML`, `insertAdjacentHTML` ni `document.write`**.

- Crear nodos mediante un helper reutilizable en `ui.js`, por ejemplo `createElement(tag, attrs, children)`:
  - Asignar texto dinámico exclusivamente con `textContent` (o `value` en controles de formulario).
  - Limpiar contenedores con `element.replaceChildren(...)`.
  - Registrar eventos mediante `addEventListener` (o delegación de eventos en `tbody` usando atributos `data-action` y `data-id`), nunca atributos `on*`.
- Validar cualquier URL dinámica si existiera (aceptar solo rutas relativas o protocolos `http:`/`https:`).

---

## 4. Tablas, estados y formularios de creación/edición

### Tablas de datos
- Usar HTML semántico: `<table>`, `<thead>`, `<th scope="col">`, `<tbody>`.
- Envolver cada tabla en un contenedor con `overflow-x: auto` para evitar desbordamientos en pantallas estrechas.
- Gestionar siempre tres estados explícitos:
  1. **Cargando**: fila o indicador discreto mientras se resuelve la petición.
  2. **Vacío**: mensaje claro cuando no existan registros o no haya coincidencias con los filtros.
  3. **Con datos**: filas ordenadas con acciones claras (`Editar`, `Eliminar`) y etiquetas visuales de estado cuando aplique.

### Formularios reutilizables (Crear y Editar)
- Reutilizar el mismo formulario (en panel o `<dialog>`) para alta y edición:
  - Mantener el `id` en edición en el estado del módulo o campo oculto.
  - Cambiar título y etiqueta del botón principal (`Crear ...` / `Guardar cambios`) y mostrar botón `Cancelar`.
- Deshabilitar el botón de envío mientras la petición está en curso (`disabled = true`) para evitar envíos duplicados, restaurándolo en un bloque `finally`.
- Al crear o modificar entidades padre (categorías, proveedores, etc.), emitir un evento o invocar una recarga compartida para mantener sincronizados los `<select>` de otras vistas sin recargar la página.

---

## 5. Validación de formularios

Aplicar validación en dos niveles coherentes con el backend:

1. **Validación nativa HTML5**: usar `required`, `min`, `max`, `step`, `minlength`, `maxlength`, `type="email"`, `type="number"` y `pattern` cuando proceda.
2. **Validación en JavaScript (en `submit`)**:
   - Usar `form.noValidate = true` o controlar `checkValidity()` para mostrar mensajes claros junto a cada campo (`<span class="field-error" id="...-error">`) asociados con `aria-describedby` y `aria-invalid="true"`.
   - Limpiar errores previos antes de cada envío.
   - Si el backend responde `400` con `error.details`, mapear cada `{ field, message }` al campo correspondiente del formulario y enfocar el primer campo con error.

---

## 6. Confirmación de borrado y mensajes de estado

### Confirmación antes de eliminar
- Nunca ejecutar `DELETE` al primer clic.
- Usar un componente reutilizable basado en `<dialog>` nativo (`confirmDialog({ title, message, confirmText })` que devuelve una `Promise<boolean>`), indicando explícitamente el nombre o identificador del registro a eliminar.
- Permitir cancelar con la tecla `Escape` o botón `Cancelar`, y devolver el foco al elemento disparador al cerrar.

### Mensajes de éxito y error
- Disponer de un contenedor de notificaciones reutilizable (`showAlert(message, type)` con tipos `success`, `error`, `info`):
  - Usar `role="status"` y `aria-live="polite"` para éxitos/información, y `role="alert"` para errores.
  - Incluir botón de cierre manual y autocierre opcional solo en mensajes de éxito (los errores deben permanecer visibles hasta que el usuario los cierre o realice otra acción).
  - Mostrar mensajes claros del negocio devueltos por la API (por ejemplo, conflictos `409` al intentar borrar un registro en uso o duplicar una clave única).

---

## 7. Diseño responsive, CSS y accesibilidad

- Definir tokens en `:root` (paleta de colores con contraste mínimo WCAG AA 4.5:1, espaciado, radios, tipografía del sistema `system-ui, sans-serif` sin fuentes externas).
- Usar CSS Grid / Flexbox con enfoque adaptable: formularios y barras de filtro que se apilen limpiamente en pantallas `< 768px`.
- Garantizar navegación completa por teclado:
  - Pestañas con `role="tablist"`, `role="tab"`, `aria-selected` y `aria-controls`.
  - Etiquetas `<label for="...">` asociadas a cada control de formulario.
  - Indicadores visibles de foco (`:focus-visible`) sin eliminar el `outline`.
  - Botones reales (`<button type="button">` / `<button type="submit">`) para acciones interactivas, nunca `<div>` o `<span>` clicables.

---

## 8. Lista de verificación al implementar una vista CRUD

1. Sin librerías externas, sin `innerHTML` con datos dinámicos y sin scripts/estilos inline.
2. Todas las llamadas pasan por `api.js` y manejan `204`, errores `4xx/5xx` y errores de red.
3. Crear, listar, filtrar (si aplica), editar y eliminar funcionan sin recargar la página y actualizan tablas y `<select>` relacionados.
4. Eliminar exige confirmación explícita e informa adecuadamente si el servidor responde `409 Conflict`.
5. Los formularios validan campos obligatorios/tipos/rangos y muestran errores por campo accesibles.
6. La interfaz es usable por teclado y se adapta correctamente a escritorio y móvil sin errores en consola.
