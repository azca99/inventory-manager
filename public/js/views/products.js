import { api, ApiError } from '../api.js';
import {
  applyFormErrors,
  clearFormErrors,
  closeDialog,
  confirmDialog,
  createActionButtons,
  createStockBadge,
  el,
  formatCurrency,
  openDialog,
  populateSelect,
  renderTableState,
  setupDialog,
  showAlert
} from '../ui.js';

const SKU_REGEX = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const MAX_PRICE = 999999999.99;
const MAX_STOCK = 2147483647;

export function createProductsView({ onChanged }) {
  const tbody = document.getElementById('products-tbody');
  const countLabel = document.getElementById('products-count-label');
  const filterForm = document.getElementById('products-filter-form');
  const searchInput = document.getElementById('filter-product-search');
  const categoryFilter = document.getElementById('filter-product-category');
  const supplierFilter = document.getElementById('filter-product-supplier');
  const clearBtn = document.getElementById('btn-clear-product-filters');
  const newBtn = document.getElementById('btn-new-product');

  const dialog = document.getElementById('product-dialog');
  const dialogTitle = document.getElementById('product-dialog-title');
  const form = document.getElementById('product-form');
  const submitBtn = document.getElementById('product-submit-btn');
  const formCategorySelect = document.getElementById('product-category');
  const formSupplierSelect = document.getElementById('product-supplier');

  let items = [];
  let catalogs = { categories: [], suppliers: [] };
  let editingId = null;

  function setCatalogs({ categories, suppliers }) {
    catalogs = {
      categories: Array.isArray(categories) ? categories : [],
      suppliers: Array.isArray(suppliers) ? suppliers : []
    };

    populateSelect(categoryFilter, catalogs.categories, {
      placeholder: 'Todas las categorías',
      preserveValue: true
    });
    populateSelect(supplierFilter, catalogs.suppliers, {
      placeholder: 'Todos los proveedores',
      preserveValue: true
    });
    populateSelect(formCategorySelect, catalogs.categories, {
      placeholder: 'Selecciona una categoría',
      preserveValue: true
    });
    populateSelect(formSupplierSelect, catalogs.suppliers, {
      placeholder: 'Selecciona un proveedor',
      preserveValue: true
    });
  }

  function validateForm() {
    const errors = [];
    const sku = form.elements.sku.value.trim().toUpperCase();
    const name = form.elements.name.value.trim();
    const description = form.elements.description.value.trim();
    const rawPrice = form.elements.price.value.trim();
    const rawStock = form.elements.stock.value.trim();
    const rawCategoryId = form.elements.category_id.value;
    const rawSupplierId = form.elements.supplier_id.value;

    if (!sku) {
      errors.push({ field: 'sku', message: 'El SKU es obligatorio.' });
    } else if (sku.length < 2 || sku.length > 50) {
      errors.push({ field: 'sku', message: 'El SKU debe tener entre 2 y 50 caracteres.' });
    } else if (!SKU_REGEX.test(sku)) {
      errors.push({
        field: 'sku',
        message: 'Solo se permiten letras, números, puntos, guiones y guiones bajos.'
      });
    }

    if (!name) {
      errors.push({ field: 'name', message: 'El nombre del producto es obligatorio.' });
    } else if (name.length > 150) {
      errors.push({ field: 'name', message: 'El nombre no puede superar los 150 caracteres.' });
    }

    if (description.length > 1000) {
      errors.push({
        field: 'description',
        message: 'La descripción no puede superar los 1000 caracteres.'
      });
    }

    const price = rawPrice === '' ? NaN : Number(rawPrice);
    if (!Number.isFinite(price) || price < 0 || price > MAX_PRICE) {
      errors.push({
        field: 'price',
        message: 'Introduce un precio numérico mayor o igual a 0.'
      });
    }

    const stock = rawStock === '' ? NaN : Number(rawStock);
    if (!/^\d+$/.test(rawStock) || !Number.isInteger(stock) || stock < 0 || stock > MAX_STOCK) {
      errors.push({
        field: 'stock',
        message: 'El stock debe ser un número entero mayor o igual a 0.'
      });
    }

    const category_id = Number(rawCategoryId);
    if (!rawCategoryId || !Number.isInteger(category_id) || category_id <= 0) {
      errors.push({ field: 'category_id', message: 'Selecciona una categoría.' });
    }

    const supplier_id = Number(rawSupplierId);
    if (!rawSupplierId || !Number.isInteger(supplier_id) || supplier_id <= 0) {
      errors.push({ field: 'supplier_id', message: 'Selecciona un proveedor.' });
    }

    return {
      errors,
      payload: {
        sku,
        name,
        description,
        price: Number.isFinite(price) ? Math.round(price * 100) / 100 : 0,
        stock: Number.isInteger(stock) ? stock : 0,
        category_id,
        supplier_id
      }
    };
  }

  function openCreateModal(trigger) {
    if (catalogs.categories.length === 0 || catalogs.suppliers.length === 0) {
      showAlert(
        'Debes tener al menos una categoría y un proveedor registrados antes de crear un producto.',
        'info'
      );
      return;
    }

    editingId = null;
    form.reset();
    clearFormErrors(form);
    formCategorySelect.value = '';
    formSupplierSelect.value = '';
    dialogTitle.textContent = 'Nuevo producto';
    submitBtn.textContent = 'Crear producto';
    openDialog(dialog, trigger);
    form.elements.sku.focus();
  }

  function openEditModal(product, trigger) {
    editingId = product.id;
    form.reset();
    clearFormErrors(form);
    form.elements.sku.value = product.sku || '';
    form.elements.name.value = product.name || '';
    form.elements.description.value = product.description || '';
    form.elements.price.value = String(product.price ?? 0);
    form.elements.stock.value = String(product.stock ?? 0);
    formCategorySelect.value = String(product.category_id ?? '');
    formSupplierSelect.value = String(product.supplier_id ?? '');
    dialogTitle.textContent = 'Editar producto';
    submitBtn.textContent = 'Guardar cambios';
    openDialog(dialog, trigger);
    form.elements.name.focus();
  }

  function hasActiveFilters() {
    return Boolean(
      searchInput.value.trim() || categoryFilter.value || supplierFilter.value
    );
  }

  function render() {
    const total = items.length;
    const filtered = hasActiveFilters();

    countLabel.textContent = filtered
      ? `${total} producto${total === 1 ? '' : 's'} coincide${total === 1 ? '' : 'n'} con los filtros`
      : `${total} producto${total === 1 ? '' : 's'} en el inventario`;

    if (total === 0) {
      renderTableState(
        tbody,
        7,
        filtered
          ? 'No se encontraron productos con los filtros aplicados.'
          : 'Todavía no hay productos registrados.'
      );
      return;
    }

    const rows = items.map((prod) => {
      const nameChildren = [el('span', { className: 'cell-primary', text: prod.name })];
      if (prod.description) {
        nameChildren.push(
          el('span', {
            className: 'cell-secondary',
            title: prod.description,
            text: prod.description
          })
        );
      }

      return el('tr', {}, [
        el('td', {}, [el('code', { className: 'sku-code', text: prod.sku })]),
        el('td', {}, nameChildren),
        el('td', { text: prod.category_name || '—' }),
        el('td', { text: prod.supplier_name || '—' }),
        el('td', { className: 'col-numeric', text: formatCurrency(prod.price) }),
        el('td', { className: 'col-numeric' }, [createStockBadge(prod.stock)]),
        el('td', { className: 'col-actions' }, [
          createActionButtons(prod.id, `producto ${prod.name}`)
        ])
      ]);
    });

    tbody.replaceChildren(...rows);
  }

  async function refresh() {
    renderTableState(tbody, 7, 'Cargando productos...');
    try {
      const result = await api.list('products', {
        search: searchInput.value.trim(),
        category_id: categoryFilter.value,
        supplier_id: supplierFilter.value
      });
      items = result?.data || [];
      render();
      return items;
    } catch (err) {
      renderTableState(tbody, 7, 'No se pudieron cargar los productos.');
      showAlert(err.message || 'Error al cargar los productos.', 'error');
      return [];
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const { errors, payload } = validateForm();
    if (errors.length > 0) {
      applyFormErrors(form, errors, 'product');
      return;
    }

    clearFormErrors(form);
    submitBtn.disabled = true;
    const isEdit = editingId !== null;
    submitBtn.textContent = isEdit ? 'Guardando...' : 'Creando...';

    try {
      if (isEdit) {
        await api.update('products', editingId, payload);
        showAlert(`Producto «${payload.name}» actualizado correctamente.`, 'success');
      } else {
        await api.create('products', payload);
        showAlert(`Producto «${payload.name}» creado correctamente.`, 'success');
      }
      closeDialog(dialog);
      await onChanged('products');
    } catch (err) {
      if (err instanceof ApiError && err.details.length > 0) {
        applyFormErrors(form, err.details, 'product');
      } else {
        showAlert(err.message || 'No se pudo guardar el producto.', 'error');
      }
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = editingId !== null ? 'Guardar cambios' : 'Crear producto';
    }
  }

  async function handleDelete(product) {
    const confirmed = await confirmDialog({
      title: 'Eliminar producto',
      message: `¿Seguro que deseas eliminar «${product.name}» (SKU: ${product.sku})? Esta acción no se puede deshacer.`,
      confirmText: 'Eliminar producto'
    });
    if (!confirmed) return;

    try {
      await api.remove('products', product.id);
      showAlert(`Producto «${product.name}» eliminado.`, 'success');
      await onChanged('products');
    } catch (err) {
      showAlert(err.message || 'No se pudo eliminar el producto.', 'error');
    }
  }

  function init() {
    setupDialog(dialog, {
      onClose: () => {
        editingId = null;
        clearFormErrors(form);
      }
    });

    newBtn.addEventListener('click', () => openCreateModal(newBtn));
    form.addEventListener('submit', handleSubmit);

    filterForm.addEventListener('submit', (event) => {
      event.preventDefault();
      refresh();
    });

    categoryFilter.addEventListener('change', () => refresh());
    supplierFilter.addEventListener('change', () => refresh());

    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      categoryFilter.value = '';
      supplierFilter.value = '';
      refresh();
    });

    tbody.addEventListener('click', (event) => {
      const btn = event.target.closest('button[data-action]');
      if (!btn) return;
      const id = Number(btn.dataset.id);
      const product = items.find((item) => item.id === id);
      if (!product) return;

      if (btn.dataset.action === 'edit') {
        openEditModal(product, btn);
      } else if (btn.dataset.action === 'delete') {
        handleDelete(product);
      }
    });
  }

  return { init, refresh, setCatalogs };
}
