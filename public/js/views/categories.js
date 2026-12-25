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

export function createCategoriesView({ onChanged }) {
  const tbody = document.getElementById('categories-tbody');
  const countLabel = document.getElementById('categories-count-label');
  const filterForm = document.getElementById('categories-filter-form');
  const searchInput = document.getElementById('filter-category-search');
  const clearBtn = document.getElementById('btn-clear-category-filters');
  const newBtn = document.getElementById('btn-new-category');

  const dialog = document.getElementById('category-dialog');
  const dialogTitle = document.getElementById('category-dialog-title');
  const form = document.getElementById('category-form');
  const submitBtn = document.getElementById('category-submit-btn');

  let items = [];
  let editingId = null;

  function validateForm() {
    const errors = [];
    const name = form.elements.name.value.trim();
    const description = form.elements.description.value.trim();

    if (!name) {
      errors.push({ field: 'name', message: 'El nombre de la categoría es obligatorio.' });
    } else if (name.length > 100) {
      errors.push({ field: 'name', message: 'El nombre no puede superar los 100 caracteres.' });
    }

    if (description.length > 500) {
      errors.push({
        field: 'description',
        message: 'La descripción no puede superar los 500 caracteres.'
      });
    }

    return { errors, payload: { name, description } };
  }

  function openCreateModal(trigger) {
    editingId = null;
    form.reset();
    clearFormErrors(form);
    dialogTitle.textContent = 'Nueva categoría';
    submitBtn.textContent = 'Crear categoría';
    openDialog(dialog, trigger);
    form.elements.name.focus();
  }

  function openEditModal(category, trigger) {
    editingId = category.id;
    form.reset();
    clearFormErrors(form);
    form.elements.name.value = category.name || '';
    form.elements.description.value = category.description || '';
    dialogTitle.textContent = 'Editar categoría';
    submitBtn.textContent = 'Guardar cambios';
    openDialog(dialog, trigger);
    form.elements.name.focus();
  }

  function render() {
    const search = searchInput.value.trim();
    const total = items.length;
    countLabel.textContent = search
      ? `${total} categoría${total === 1 ? '' : 's'} encontrada${total === 1 ? '' : 's'} para «${search}»`
      : `${total} categoría${total === 1 ? '' : 's'} registrada${total === 1 ? '' : 's'}`;

    if (total === 0) {
      renderTableState(
        tbody,
        4,
        search
          ? 'No hay categorías que coincidan con tu búsqueda.'
          : 'Todavía no hay categorías registradas.'
      );
      return;
    }

    const rows = items.map((cat) =>
      el('tr', {}, [
        el('td', {}, [el('span', { className: 'cell-primary', text: cat.name })]),
        el('td', {}, [
          el('span', {
            className: cat.description ? '' : 'cell-muted',
            text: cat.description || 'Sin descripción'
          })
        ]),
        el('td', { className: 'col-numeric' }, [
          el('span', {
            className: 'badge badge--neutral',
            text: String(cat.product_count ?? 0)
          })
        ]),
        el('td', { className: 'col-actions' }, [
          createActionButtons(cat.id, `categoría ${cat.name}`)
        ])
      ])
    );

    tbody.replaceChildren(...rows);
  }

  async function refresh() {
    renderTableState(tbody, 4, 'Cargando categorías...');
    try {
      const result = await api.list('categories', {
        search: searchInput.value.trim()
      });
      items = result?.data || [];
      render();
      return items;
    } catch (err) {
      renderTableState(tbody, 4, 'No se pudieron cargar las categorías.');
      showAlert(err.message || 'Error al cargar las categorías.', 'error');
      return [];
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const { errors, payload } = validateForm();
    if (errors.length > 0) {
      applyFormErrors(form, errors, 'category');
      return;
    }

    clearFormErrors(form);
    submitBtn.disabled = true;
    const isEdit = editingId !== null;
    submitBtn.textContent = isEdit ? 'Guardando...' : 'Creando...';

    try {
      if (isEdit) {
        await api.update('categories', editingId, payload);
        showAlert(`Categoría «${payload.name}» actualizada correctamente.`, 'success');
      } else {
        await api.create('categories', payload);
        showAlert(`Categoría «${payload.name}» creada correctamente.`, 'success');
      }
      closeDialog(dialog);
      await onChanged('categories');
    } catch (err) {
      if (err instanceof ApiError && err.details.length > 0) {
        applyFormErrors(form, err.details, 'category');
      } else {
        showAlert(err.message || 'No se pudo guardar la categoría.', 'error');
      }
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = editingId !== null ? 'Guardar cambios' : 'Crear categoría';
    }
  }

  async function handleDelete(category) {
    const confirmed = await confirmDialog({
      title: 'Eliminar categoría',
      message: `¿Seguro que deseas eliminar la categoría «${category.name}»? Esta acción no se puede deshacer.`,
      confirmText: 'Eliminar categoría'
    });
    if (!confirmed) return;

    try {
      await api.remove('categories', category.id);
      showAlert(`Categoría «${category.name}» eliminada.`, 'success');
      await onChanged('categories');
    } catch (err) {
      showAlert(err.message || 'No se pudo eliminar la categoría.', 'error');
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
      const category = items.find((item) => item.id === id);
      if (!category) return;

      if (btn.dataset.action === 'edit') {
        openEditModal(category, btn);
      } else if (btn.dataset.action === 'delete') {
        handleDelete(category);
      }
    });
  }

  return { init, refresh };
}
