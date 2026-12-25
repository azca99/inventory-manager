import { api, ApiError } from '../api.js';
import {
  applyFormErrors,
  clearFormErrors,
  closeDialog,
  confirmDialog,
  createActionButtons,
  el,
  openDialog,
  renderTableState,
  setupDialog,
  showAlert
} from '../ui.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_REGEX = /^[+\d\s().-]{5,30}$/;

export function createSuppliersView({ onChanged }) {
  const tbody = document.getElementById('suppliers-tbody');
  const countLabel = document.getElementById('suppliers-count-label');
  const filterForm = document.getElementById('suppliers-filter-form');
  const searchInput = document.getElementById('filter-supplier-search');
  const clearBtn = document.getElementById('btn-clear-supplier-filters');
  const newBtn = document.getElementById('btn-new-supplier');

  const dialog = document.getElementById('supplier-dialog');
  const dialogTitle = document.getElementById('supplier-dialog-title');
  const form = document.getElementById('supplier-form');
  const submitBtn = document.getElementById('supplier-submit-btn');

  let items = [];
  let editingId = null;

  function validateForm() {
    const errors = [];
    const name = form.elements.name.value.trim();
    const email = form.elements.email.value.trim().toLowerCase();
    const phone = form.elements.phone.value.trim();
    const address = form.elements.address.value.trim();

    if (!name) {
      errors.push({ field: 'name', message: 'El nombre del proveedor es obligatorio.' });
    } else if (name.length > 120) {
      errors.push({ field: 'name', message: 'El nombre no puede superar los 120 caracteres.' });
    }

    if (!email) {
      errors.push({ field: 'email', message: 'El correo electrónico es obligatorio.' });
    } else if (email.length > 150 || !EMAIL_REGEX.test(email)) {
      errors.push({
        field: 'email',
        message: 'Introduce un correo electrónico con formato válido.'
      });
    }

    if (phone && (phone.length > 30 || !PHONE_REGEX.test(phone))) {
      errors.push({
        field: 'phone',
        message: 'El teléfono debe tener entre 5 y 30 caracteres válidos (+, dígitos, espacios o guiones).'
      });
    }

    if (address.length > 250) {
      errors.push({
        field: 'address',
        message: 'La dirección no puede superar los 250 caracteres.'
      });
    }

    return { errors, payload: { name, email, phone, address } };
  }

  function openCreateModal(trigger) {
    editingId = null;
    form.reset();
    clearFormErrors(form);
    dialogTitle.textContent = 'Nuevo proveedor';
    submitBtn.textContent = 'Crear proveedor';
    openDialog(dialog, trigger);
    form.elements.name.focus();
  }

  function openEditModal(supplier, trigger) {
    editingId = supplier.id;
    form.reset();
    clearFormErrors(form);
    form.elements.name.value = supplier.name || '';
    form.elements.email.value = supplier.email || '';
    form.elements.phone.value = supplier.phone || '';
    form.elements.address.value = supplier.address || '';
    dialogTitle.textContent = 'Editar proveedor';
    submitBtn.textContent = 'Guardar cambios';
    openDialog(dialog, trigger);
    form.elements.name.focus();
  }

  function render() {
    const search = searchInput.value.trim();
    const total = items.length;
    countLabel.textContent = search
      ? `${total} proveedor${total === 1 ? '' : 'es'} encontrado${total === 1 ? '' : 's'} para «${search}»`
      : `${total} proveedor${total === 1 ? '' : 'es'} registrado${total === 1 ? '' : 's'}`;

    if (total === 0) {
      renderTableState(
        tbody,
        6,
        search
          ? 'No hay proveedores que coincidan con tu búsqueda.'
          : 'Todavía no hay proveedores registrados.'
      );
      return;
    }

    const rows = items.map((sup) =>
      el('tr', {}, [
        el('td', {}, [el('span', { className: 'cell-primary', text: sup.name })]),
        el('td', { text: sup.email }),
        el('td', {}, [
          el('span', {
            className: sup.phone ? '' : 'cell-muted',
            text: sup.phone || '—'
          })
        ]),
        el('td', {}, [
          el('span', {
            className: sup.address ? '' : 'cell-muted',
            text: sup.address || '—'
          })
        ]),
        el('td', { className: 'col-numeric' }, [
          el('span', {
            className: 'badge badge--neutral',
            text: String(sup.product_count ?? 0)
          })
        ]),
        el('td', { className: 'col-actions' }, [
          createActionButtons(sup.id, `proveedor ${sup.name}`)
        ])
      ])
    );

    tbody.replaceChildren(...rows);
  }

  async function refresh() {
    renderTableState(tbody, 6, 'Cargando proveedores...');
    try {
      const result = await api.list('suppliers', {
        search: searchInput.value.trim()
      });
      items = result?.data || [];
      render();
      return items;
    } catch (err) {
      renderTableState(tbody, 6, 'No se pudieron cargar los proveedores.');
      showAlert(err.message || 'Error al cargar los proveedores.', 'error');
      return [];
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const { errors, payload } = validateForm();
    if (errors.length > 0) {
      applyFormErrors(form, errors, 'supplier');
      return;
    }

    clearFormErrors(form);
    submitBtn.disabled = true;
    const isEdit = editingId !== null;
    submitBtn.textContent = isEdit ? 'Guardando...' : 'Creando...';

    try {
      if (isEdit) {
        await api.update('suppliers', editingId, payload);
        showAlert(`Proveedor «${payload.name}» actualizado correctamente.`, 'success');
      } else {
        await api.create('suppliers', payload);
        showAlert(`Proveedor «${payload.name}» creado correctamente.`, 'success');
      }
      closeDialog(dialog);
      await onChanged('suppliers');
    } catch (err) {
      if (err instanceof ApiError && err.details.length > 0) {
        applyFormErrors(form, err.details, 'supplier');
      } else {
        showAlert(err.message || 'No se pudo guardar el proveedor.', 'error');
      }
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = editingId !== null ? 'Guardar cambios' : 'Crear proveedor';
    }
  }

  async function handleDelete(supplier) {
    const confirmed = await confirmDialog({
      title: 'Eliminar proveedor',
      message: `¿Seguro que deseas eliminar al proveedor «${supplier.name}»? Esta acción no se puede deshacer.`,
      confirmText: 'Eliminar proveedor'
    });
    if (!confirmed) return;

    try {
      await api.remove('suppliers', supplier.id);
      showAlert(`Proveedor «${supplier.name}» eliminado.`, 'success');
      await onChanged('suppliers');
    } catch (err) {
      showAlert(err.message || 'No se pudo eliminar el proveedor.', 'error');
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

    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      refresh();
    });

    tbody.addEventListener('click', (event) => {
      const btn = event.target.closest('button[data-action]');
      if (!btn) return;
      const id = Number(btn.dataset.id);
      const supplier = items.find((item) => item.id === id);
      if (!supplier) return;

      if (btn.dataset.action === 'edit') {
        openEditModal(supplier, btn);
      } else if (btn.dataset.action === 'delete') {
        handleDelete(supplier);
      }
    });
  }

  return { init, refresh };
}
