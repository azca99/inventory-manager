const currencyFormatter = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR'
});

export const LOW_STOCK_THRESHOLD = 5;

/**
 * Crea elementos DOM de forma segura contra XSS (sin innerHTML).
 */
export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);

  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;

    if (key === 'className') {
      node.className = value;
    } else if (key === 'dataset' && typeof value === 'object') {
      for (const [dataKey, dataVal] of Object.entries(value)) {
        if (dataVal !== undefined && dataVal !== null) {
          node.dataset[dataKey] = String(dataVal);
        }
      }
    } else if (key === 'text') {
      node.textContent = String(value);
    } else if (key === 'disabled' && value === true) {
      node.disabled = true;
    } else {
      node.setAttribute(key, String(value));
    }
  }

  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === undefined || child === null || child === false) continue;
    if (child instanceof Node) {
      node.appendChild(child);
    } else {
      node.appendChild(document.createTextNode(String(child)));
    }
  }

  return node;
}

export function formatCurrency(value) {
  const num = Number(value);
  return Number.isFinite(num) ? currencyFormatter.format(num) : '—';
}

export function renderTableState(tbody, colSpan, message) {
  const row = el('tr', { className: 'table-state-row' }, [
    el('td', { colspan: colSpan, text: message })
  ]);
  tbody.replaceChildren(row);
}

export function populateSelect(
  selectEl,
  items,
  {
    placeholder = 'Selecciona una opción',
    getValue = (item) => item.id,
    getLabel = (item) => item.name,
    preserveValue = true
  } = {}
) {
  const previous = preserveValue ? selectEl.value : '';
  const options = [el('option', { value: '', text: placeholder })];

  for (const item of items) {
    options.push(el('option', { value: String(getValue(item)), text: String(getLabel(item)) }));
  }

  selectEl.replaceChildren(...options);

  if (
    preserveValue &&
    previous &&
    items.some((item) => String(getValue(item)) === previous)
  ) {
    selectEl.value = previous;
  } else {
    selectEl.value = '';
  }
}

export function createStockBadge(stock) {
  const qty = Number(stock);
  let badgeClass = 'badge badge--ok';
  let label = 'En stock';

  if (qty === 0) {
    badgeClass = 'badge badge--out';
    label = 'Agotado';
  } else if (qty <= LOW_STOCK_THRESHOLD) {
    badgeClass = 'badge badge--low';
    label = 'Stock bajo';
  }

  return el('div', { className: 'stock-cell' }, [
    el('span', { className: 'cell-primary', text: String(qty) }),
    el('span', { className: badgeClass, text: label })
  ]);
}

export function createActionButtons(id, entityLabel) {
  return el('div', { className: 'row-actions' }, [
    el('button', {
      type: 'button',
      className: 'btn btn-secondary btn-sm',
      dataset: { action: 'edit', id },
      'aria-label': `Editar ${entityLabel}`,
      text: 'Editar'
    }),
    el('button', {
      type: 'button',
      className: 'btn btn-danger-outline btn-sm',
      dataset: { action: 'delete', id },
      'aria-label': `Eliminar ${entityLabel}`,
      text: 'Eliminar'
    })
  ]);
}

/**
 * Muestra una notificación accesible de éxito, error o información.
 */
export function showAlert(message, type = 'info') {
  const container = document.getElementById('alerts-container');
  if (!container) return;

  const isError = type === 'error';
  const alertEl = el(
    'div',
    {
      className: `alert alert--${type}`,
      role: isError ? 'alert' : 'status',
      'aria-live': isError ? 'assertive' : 'polite'
    },
    [
      el('span', { text: message }),
      el('button', {
        type: 'button',
        className: 'alert-close',
        'aria-label': 'Cerrar aviso',
        text: '×'
      })
    ]
  );

  const dismiss = () => {
    if (alertEl.parentNode) {
      alertEl.remove();
    }
  };

  alertEl.querySelector('.alert-close').addEventListener('click', dismiss);

  // Evita acumulación excesiva de avisos
  while (container.children.length >= 3) {
    container.firstElementChild.remove();
  }
  container.appendChild(alertEl);

  if (!isError) {
    setTimeout(dismiss, 4500);
  }
}

export function clearFormErrors(form) {
  for (const control of form.querySelectorAll('[aria-invalid="true"]')) {
    control.removeAttribute('aria-invalid');
  }
  for (const errorSpan of form.querySelectorAll('.field-error')) {
    errorSpan.textContent = '';
  }
}

/**
 * Asocia errores por campo al formulario y enfoca el primer control con error.
 */
export function applyFormErrors(form, fieldErrors, idPrefix) {
  clearFormErrors(form);
  let firstInvalid = null;

  for (const { field, message } of fieldErrors) {
    const control = form.elements.namedItem(field);
    const errorEl = document.getElementById(`${idPrefix}-${field}-error`);

    if (errorEl) {
      errorEl.textContent = message;
    }
    if (control && control instanceof HTMLElement) {
      control.setAttribute('aria-invalid', 'true');
      if (!firstInvalid) {
        firstInvalid = control;
      }
    }
  }

  if (firstInvalid) {
    firstInvalid.focus();
  }
}

const dialogTriggerMap = new WeakMap();

export function setupDialog(dialog, { onClose } = {}) {
  for (const btn of dialog.querySelectorAll('[data-close-dialog]')) {
    btn.addEventListener('click', () => closeDialog(dialog));
  }

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) {
      closeDialog(dialog);
    }
  });

  dialog.addEventListener('close', () => {
    const trigger = dialogTriggerMap.get(dialog);
    if (trigger && trigger.isConnected && typeof trigger.focus === 'function') {
      trigger.focus();
    }
    dialogTriggerMap.delete(dialog);
    if (typeof onClose === 'function') {
      onClose();
    }
  });
}

export function openDialog(dialog, triggerEl = document.activeElement) {
  if (triggerEl instanceof HTMLElement) {
    dialogTriggerMap.set(dialog, triggerEl);
  }
  if (!dialog.open) {
    dialog.showModal();
  }
}

export function closeDialog(dialog) {
  if (dialog.open) {
    dialog.close();
  }
}

/**
 * Diálogo nativo reutilizable de confirmación antes de eliminar registros.
 */
export function confirmDialog({
  title = 'Confirmar eliminación',
  message,
  confirmText = 'Eliminar'
}) {
  const dialog = document.getElementById('confirm-dialog');
  const titleEl = document.getElementById('confirm-dialog-title');
  const messageEl = document.getElementById('confirm-dialog-message');
  const acceptBtn = document.getElementById('confirm-accept-btn');
  const cancelBtn = document.getElementById('confirm-cancel-btn');
  const closeBtn = document.getElementById('confirm-close-btn');
  const previousFocus = document.activeElement;

  titleEl.textContent = title;
  messageEl.textContent = message;
  acceptBtn.textContent = confirmText;

  return new Promise((resolve) => {
    let settled = false;

    const cleanup = (result) => {
      if (settled) return;
      settled = true;
      acceptBtn.removeEventListener('click', onAccept);
      cancelBtn.removeEventListener('click', onCancel);
      closeBtn.removeEventListener('click', onCancel);
      dialog.removeEventListener('cancel', onNativeCancel);
      dialog.removeEventListener('click', onBackdropClick);
      if (dialog.open) {
        dialog.close();
      }
      if (
        previousFocus instanceof HTMLElement &&
        previousFocus.isConnected
      ) {
        previousFocus.focus();
      }
      resolve(result);
    };

    const onAccept = () => cleanup(true);
    const onCancel = () => cleanup(false);
    const onNativeCancel = (event) => {
      event.preventDefault();
      cleanup(false);
    };
    const onBackdropClick = (event) => {
      if (event.target === dialog) {
        cleanup(false);
      }
    };

    acceptBtn.addEventListener('click', onAccept);
    cancelBtn.addEventListener('click', onCancel);
    closeBtn.addEventListener('click', onCancel);
    dialog.addEventListener('cancel', onNativeCancel);
    dialog.addEventListener('click', onBackdropClick);

    dialog.showModal();
    cancelBtn.focus();
  });
}
