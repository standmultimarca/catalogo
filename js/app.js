import { CartManager } from './cart.js';
import { initQuickChat } from './chat-bot.js';

const state = {
  data: null,
  cart: null,
  selectedCategory: 'all',
  selectedBrand: 'all',
  searchQuery: '',
  sortBy: 'featured'
};

const els = {
  promoBanner: document.getElementById('promoBanner'),
  resultsCount: document.getElementById('resultsCount'),
  sortSelect: document.getElementById('sortSelect'),
  searchInput: document.getElementById('searchInput'),
  brandSelect: document.getElementById('brandSelect'),
  categoryChips: document.getElementById('categoryChips'),
  productGrid: document.getElementById('productGrid'),
  emptyState: document.getElementById('emptyState'),
  resetFiltersBtn: document.getElementById('resetFiltersBtn'),
  cartBadge: document.getElementById('cartBadge'),
  openCartBtn: document.getElementById('openCartBtn'),
  closeCartBtn: document.getElementById('closeCartBtn'),
  cartOverlay: document.getElementById('cartOverlay'),
  cartDrawer: document.getElementById('cartDrawer'),
  cartItems: document.getElementById('cartItems'),
  promoMeterText: document.getElementById('promoMeterText'),
  promoProgressBar: document.getElementById('promoProgressBar'),
  customerName: document.getElementById('customerName'),
  deliveryFields: document.getElementById('deliveryFields'),
  deliveryAddress: document.getElementById('deliveryAddress'),
  deliveryPhone: document.getElementById('deliveryPhone'),
  deliveryCity: document.getElementById('deliveryCity'),
  deliveryDepartment: document.getElementById('deliveryDepartment'),
  deliveryEmail: document.getElementById('deliveryEmail'),
  outsideMetroArea: document.getElementById('outsideMetroArea'),
  customerIdNumber: document.getElementById('customerIdNumber'),
  employeeCode: document.getElementById('employeeCode'),
  giftChoice: document.getElementById('giftChoice'),
  checkoutError: document.getElementById('checkoutError'),
  cartTotalUnits: document.getElementById('cartTotalUnits'),
  cartSubtotal: document.getElementById('cartSubtotal'),
  sendWhatsAppBtn: document.getElementById('sendWhatsAppBtn'),
  clearCartBtn: document.getElementById('clearCartBtn'),
  toast: document.getElementById('toast'),
  currentYear: document.getElementById('currentYear')
};

const CHECKOUT_PREFS_KEY = 'stand_multimarca_checkout_prefs_v1';

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function loadCheckoutPrefs() {
  try {
    const raw = localStorage.getItem(CHECKOUT_PREFS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveCheckoutPrefs() {
  const prefs = {
    customerName: (els.customerName?.value || '').trim(),
    deliveryMode: getSelectedDeliveryMode(),
    employeeCode: (els.employeeCode?.value || '').trim()
  };
  try {
    localStorage.setItem(CHECKOUT_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignorar errores de cuota o modo privado restrictivo
  }
}

function applyCheckoutPrefs() {
  const prefs = loadCheckoutPrefs();
  if (!prefs) return;

  if (prefs.customerName && els.customerName) {
    els.customerName.value = prefs.customerName;
  }
  if (prefs.employeeCode && els.employeeCode) {
    els.employeeCode.value = prefs.employeeCode;
  }
  if (prefs.deliveryMode === 'delivery' || prefs.deliveryMode === 'pickup') {
    const radio = document.querySelector(`input[name="deliveryMode"][value="${prefs.deliveryMode}"]`);
    if (radio) radio.checked = true;
  }
}

const PLACEHOLDER_IMG =
  'data:image/svg+xml;charset=UTF-8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
      <rect width="400" height="400" fill="#f5efe7"/>
      <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#8c6a4a" font-family="Georgia, serif" font-size="22">Stand Multimarca</text>
    </svg>`
  );

function getSelectedDeliveryMode() {
  return document.querySelector('input[name="deliveryMode"]:checked')?.value || 'pickup';
}

function syncDeliveryVisibility() {
  const isDelivery = getSelectedDeliveryMode() === 'delivery';
  if (els.deliveryFields) {
    els.deliveryFields.classList.toggle('hidden', !isDelivery);
  }

  const needsCc = Boolean(isDelivery && els.outsideMetroArea?.checked);
  if (els.customerIdNumber) {
    els.customerIdNumber.classList.toggle('hidden', !needsCc);
    els.customerIdNumber.required = needsCc;
    if (!needsCc) {
      els.customerIdNumber.value = '';
      els.customerIdNumber.classList.remove('input-error');
    }
  }
  if (els.checkoutError) {
    els.checkoutError.classList.add('hidden');
  }
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('show');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    els.toast.classList.remove('show');
  }, 2200);
}

function getBrandName(brandId) {
  return state.data.brands.find((b) => b.id === brandId)?.name || brandId;
}

function formatPrice(price) {
  if (!price || price <= 0) return 'Consultar precio';
  return state.cart.formatCOP(price);
}

function renderFilters() {
  const chipsHtml = [
    `<button type="button" class="chip ${state.selectedCategory === 'all' ? 'active' : ''}" data-category="all">Todas</button>`,
    ...state.data.categories.map(
      (cat) =>
        `<button type="button" class="chip ${state.selectedCategory === cat.id ? 'active' : ''}" data-category="${escapeHtml(cat.id)}">${escapeHtml(cat.name)}</button>`
    )
  ].join('');
  els.categoryChips.innerHTML = chipsHtml;

  const brandsHtml = [
    `<option value="all">Todas las marcas</option>`,
    ...state.data.brands.map(
      (brand) => `<option value="${escapeHtml(brand.id)}">${escapeHtml(brand.name)}</option>`
    )
  ].join('');
  els.brandSelect.innerHTML = brandsHtml;
}

function getFilteredProducts() {
  const q = state.searchQuery.trim().toLowerCase();

  let list = state.data.products.filter((product) => {
    const matchCategory =
      state.selectedCategory === 'all' || product.categoryId === state.selectedCategory;
    const matchBrand =
      state.selectedBrand === 'all' || product.brandId === state.selectedBrand;
    const brandName = getBrandName(product.brandId).toLowerCase();
    const matchQuery =
      !q ||
      product.name.toLowerCase().includes(q) ||
      brandName.includes(q) ||
      (product.description || '').toLowerCase().includes(q);

    return matchCategory && matchBrand && matchQuery;
  });

  if (state.sortBy === 'price-asc') {
    list = [...list].sort((a, b) => (a.price || Infinity) - (b.price || Infinity));
  } else if (state.sortBy === 'price-desc') {
    list = [...list].sort((a, b) => (b.price || 0) - (a.price || 0));
  } else if (state.sortBy === 'name-asc') {
    list = [...list].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }

  return list;
}

function renderProducts() {
  const products = getFilteredProducts();
  els.resultsCount.textContent = `${products.length} producto${products.length === 1 ? '' : 's'} disponible${products.length === 1 ? '' : 's'}`;

  if (products.length === 0) {
    els.productGrid.innerHTML = '';
    els.emptyState.classList.remove('hidden');
    return;
  }

  els.emptyState.classList.add('hidden');
  els.productGrid.innerHTML = products
    .map((product) => {
      const priceLabel = formatPrice(product.price);
      const isConsult = !product.price || product.price <= 0;
      const safeId = escapeHtml(product.id);
      const safeName = escapeHtml(product.name);
      const safeBrand = escapeHtml(getBrandName(product.brandId));
      const safeSize = escapeHtml(product.size || 'Presentación estándar');
      const safeImage = escapeHtml(product.image || PLACEHOLDER_IMG);
      const badgeHtml = product.badge
        ? `<span class="product-badge">${escapeHtml(product.badge)}</span>`
        : '';

      return `
        <article class="product-card">
          <div class="product-media">
            ${badgeHtml}
            <img
              src="${safeImage}"
              alt="${safeName}"
              loading="lazy"
              onerror="this.src='${PLACEHOLDER_IMG}'"
            />
          </div>
          <div class="product-body">
            <span class="product-meta">${safeBrand}</span>
            <h3 class="product-title">${safeName}</h3>
            <p class="product-size">${safeSize}</p>
            <div class="product-footer">
              <span class="product-price ${isConsult ? 'consult' : ''}">${escapeHtml(priceLabel)}</span>
              <button type="button" class="add-btn" data-add-id="${safeId}">
                + Agregar
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

function renderCart() {
  const totalUnits = state.cart.getTotalItems();
  const subtotal = state.cart.getSubtotal();
  const minSubtotal = state.data.store.promoRule?.minSubtotal || 250000;
  const missingSubtotal = Math.max(0, minSubtotal - subtotal);
  const progress = Math.min(100, (subtotal / minSubtotal) * 100);

  els.cartBadge.textContent = String(totalUnits);
  els.cartTotalUnits.textContent = String(totalUnits);
  els.cartSubtotal.textContent = subtotal > 0 ? state.cart.formatCOP(subtotal) : 'Por confirmar';
  els.promoProgressBar.style.width = `${progress}%`;

  if (state.cart.qualifiesForPromo()) {
    els.promoMeterText.textContent = '¡Obsequio desbloqueado! Elige tu obsequio abajo 🎁';
    els.giftChoice.classList.remove('hidden');
  } else {
    els.giftChoice.classList.add('hidden');
    els.giftChoice.value = '';
    els.promoMeterText.textContent =
      `Te faltan ${state.cart.formatCOP(missingSubtotal)} para desbloquear tu obsequio 🎁`;
  }

  if (state.cart.items.length === 0) {
    els.cartItems.innerHTML = `<p class="cart-empty">Tu carrito está vacío.<br/>Agrega tus productos favoritos para armar tu pedido.</p>`;
    els.sendWhatsAppBtn.disabled = true;
    return;
  }

  els.sendWhatsAppBtn.disabled = false;
  els.cartItems.innerHTML = state.cart.items
    .map(
      (item) => `
      <div class="cart-item">
        <div class="cart-item-info">
          <h4>${escapeHtml(item.name)}</h4>
          <span>${item.size ? escapeHtml(item.size) + ' · ' : ''}${escapeHtml(formatPrice(item.price))}</span>
        </div>
        <div class="qty-controls">
          <button type="button" data-qty-id="${escapeHtml(item.id)}" data-delta="-1" aria-label="Quitar uno">−</button>
          <strong>${Number(item.qty)}</strong>
          <button type="button" data-qty-id="${escapeHtml(item.id)}" data-delta="1" aria-label="Agregar uno">+</button>
        </div>
      </div>
    `
    )
    .join('');
}

function openCart() {
  els.cartDrawer.classList.add('open');
  els.cartDrawer.setAttribute('aria-hidden', 'false');
  els.cartOverlay.classList.remove('hidden');
}

function closeCart() {
  els.cartDrawer.classList.remove('open');
  els.cartDrawer.setAttribute('aria-hidden', 'true');
  els.cartOverlay.classList.add('hidden');
  els.openCartBtn?.focus();
}

function bindEvents() {
  els.categoryChips.addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    state.selectedCategory = btn.dataset.category;
    document.querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
    btn.classList.add('active');
    renderProducts();
  });

  els.brandSelect.addEventListener('change', (e) => {
    state.selectedBrand = e.target.value;
    renderProducts();
  });

  els.searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderProducts();
  });

  els.sortSelect.addEventListener('change', (e) => {
    state.sortBy = e.target.value;
    renderProducts();
  });

  els.resetFiltersBtn.addEventListener('click', () => {
    state.selectedCategory = 'all';
    state.selectedBrand = 'all';
    state.searchQuery = '';
    state.sortBy = 'featured';
    els.searchInput.value = '';
    els.brandSelect.value = 'all';
    els.sortSelect.value = 'featured';
    renderFilters();
    renderProducts();
  });

  els.productGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-add-id]');
    if (!btn) return;
    const product = state.data.products.find((p) => p.id === btn.dataset.addId);
    if (!product) return;
    state.cart.add(product, 1);
    renderCart();
    showToast(`Agregado: ${product.name}`);
  });

  els.cartItems.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-qty-id]');
    if (!btn) return;
    state.cart.updateQty(btn.dataset.qtyId, Number(btn.dataset.delta));
    renderCart();
  });

  els.customerName?.addEventListener('input', saveCheckoutPrefs);
  els.employeeCode?.addEventListener('input', saveCheckoutPrefs);

  const checkoutBox = document.querySelector('.checkout-fields');
  if (checkoutBox) {
    checkoutBox.addEventListener('change', (e) => {
      if (e.target.matches('input[name="deliveryMode"], #outsideMetroArea')) {
        syncDeliveryVisibility();
        saveCheckoutPrefs();
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && els.cartDrawer.classList.contains('open')) {
      closeCart();
    }
  });

  els.openCartBtn.addEventListener('click', openCart);
  els.closeCartBtn.addEventListener('click', closeCart);
  els.cartOverlay.addEventListener('click', closeCart);

  els.clearCartBtn.addEventListener('click', () => {
    state.cart.clear();
    renderCart();
  });

  els.sendWhatsAppBtn.addEventListener('click', () => {
    const payload = {
      deliveryMode: getSelectedDeliveryMode(),
      customerName: els.customerName.value,
      address: els.deliveryAddress.value,
      phone: els.deliveryPhone.value,
      city: els.deliveryCity.value,
      department: els.deliveryDepartment.value,
      email: els.deliveryEmail.value,
      outsideMetroArea: els.outsideMetroArea.checked,
      idNumber: els.customerIdNumber.value,
      employeeCode: els.employeeCode.value,
      giftChoice: els.giftChoice.value
    };

    els.customerIdNumber.classList.remove('input-error');
    const validation = state.cart.validateCheckout(payload);
    if (!validation.valid) {
      els.checkoutError.textContent = validation.message;
      els.checkoutError.classList.remove('hidden');
      if (payload.outsideMetroArea && !payload.idNumber.trim()) {
        els.customerIdNumber.classList.add('input-error');
        els.customerIdNumber.focus();
      }
      return;
    }

    saveCheckoutPrefs();
    els.checkoutError.classList.add('hidden');
    const url = state.cart.buildWhatsAppUrl(payload);
    if (!url) return;
    window.open(url, '_blank', 'noopener,noreferrer');
  });
}

async function init() {
  els.currentYear.textContent = new Date().getFullYear();

  try {
    const response = await fetch(`data/products.json?v=${Date.now()}`, { cache: 'no-store' });
    if (!response.ok) throw new Error('No se pudo cargar data/products.json');
    state.data = await response.json();
    state.cart = new CartManager(state.data.store);

    if (state.data.store.promoRule?.description) {
      els.promoBanner.innerHTML = `<span>✨ ${escapeHtml(state.data.store.promoRule.description)} · ${escapeHtml(state.data.store.shippingNote || '')}</span>`;
    }

    applyCheckoutPrefs();
    syncDeliveryVisibility();
    renderFilters();
    renderProducts();
    renderCart();
    bindEvents();
    initQuickChat(() => state.data);
  } catch (error) {
    console.error(error);
    els.resultsCount.textContent = 'Error cargando el catálogo';
    els.productGrid.innerHTML =
      '<p>Abre el proyecto con un servidor local (por ejemplo Live Server o <code>python -m http.server 8000</code>) para cargar <code>data/products.json</code>.</p>';
  }
}

init();