import { api } from './api.js';
import { LOW_STOCK_THRESHOLD, showAlert } from './ui.js';
import { createCategoriesView } from './views/categories.js';
import { createSuppliersView } from './views/suppliers.js';
import { createProductsView } from './views/products.js';

const statProducts = document.getElementById('stat-products');
const statLowStock = document.getElementById('stat-low-stock');
const statCategories = document.getElementById('stat-categories');
const statSuppliers = document.getElementById('stat-suppliers');
const apiStatusEl = document.getElementById('api-status');
const apiStatusText = apiStatusEl.querySelector('.status-text');

const tabButtons = Array.from(document.querySelectorAll('[role="tab"]'));
const tabPanels = new Map(
  tabButtons.map((btn) => [btn.dataset.tab, document.getElementById(btn.getAttribute('aria-controls'))])
);

let productsView;
let categoriesView;
let suppliersView;

function activateTab(tabName) {
  for (const btn of tabButtons) {
    const active = btn.dataset.tab === tabName;
    btn.setAttribute('aria-selected', String(active));
    btn.tabIndex = active ? 0 : -1;
    const panel = tabPanels.get(btn.dataset.tab);
    if (panel) {
      panel.hidden = !active;
    }
  }
}

function setupTabs() {
  tabButtons.forEach((btn, index) => {
    btn.addEventListener('click', () => activateTab(btn.dataset.tab));

    btn.addEventListener('keydown', (event) => {
      let nextIndex = null;
      if (event.key === 'ArrowRight') {
        nextIndex = (index + 1) % tabButtons.length;
      } else if (event.key === 'ArrowLeft') {
        nextIndex = (index - 1 + tabButtons.length) % tabButtons.length;
      } else if (event.key === 'Home') {
        nextIndex = 0;
      } else if (event.key === 'End') {
        nextIndex = tabButtons.length - 1;
      }

      if (nextIndex !== null) {
        event.preventDefault();
        const target = tabButtons[nextIndex];
        activateTab(target.dataset.tab);
        target.focus();
      }
    });
  });
}

async function checkApiHealth() {
  try {
    const res = await api.getHealth();
    const ok = res?.data?.status === 'ok';
    apiStatusEl.classList.toggle('header-status--ok', ok);
    apiStatusEl.classList.toggle('header-status--error', !ok);
    apiStatusText.textContent = ok ? 'API conectada' : 'API con incidencias';
  } catch {
    apiStatusEl.classList.remove('header-status--ok');
    apiStatusEl.classList.add('header-status--error');
    apiStatusText.textContent = 'Sin conexión con la API';
  }
}

async function syncSummaryAndCatalogs() {
  try {
    const [categoriesRes, suppliersRes, allProductsRes] = await Promise.all([
      api.list('categories'),
      api.list('suppliers'),
      api.list('products')
    ]);

    const categories = categoriesRes?.data || [];
    const suppliers = suppliersRes?.data || [];
    const allProducts = allProductsRes?.data || [];
    const lowStockCount = allProducts.filter(
      (p) => Number(p.stock) <= LOW_STOCK_THRESHOLD
    ).length;

    statProducts.textContent = String(allProducts.length);
    statLowStock.textContent = String(lowStockCount);
    statCategories.textContent = String(categories.length);
    statSuppliers.textContent = String(suppliers.length);

    productsView.setCatalogs({ categories, suppliers });
  } catch (err) {
    showAlert(err.message || 'No se pudo actualizar el resumen del inventario.', 'error');
  }
}

async function handleEntityChanged() {
  await syncSummaryAndCatalogs();
  await Promise.all([
    productsView.refresh(),
    categoriesView.refresh(),
    suppliersView.refresh()
  ]);
}

async function bootstrap() {
  setupTabs();

  productsView = createProductsView({ onChanged: handleEntityChanged });
  categoriesView = createCategoriesView({ onChanged: handleEntityChanged });
  suppliersView = createSuppliersView({ onChanged: handleEntityChanged });

  productsView.init();
  categoriesView.init();
  suppliersView.init();

  await checkApiHealth();
  await syncSummaryAndCatalogs();
  await Promise.all([
    productsView.refresh(),
    categoriesView.refresh(),
    suppliersView.refresh()
  ]);
}

bootstrap();
