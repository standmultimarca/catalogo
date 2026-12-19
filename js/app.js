import { CartManager } from './cart.js';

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
        `<button type="button" class="chip ${state.selectedCategory === cat.id ? 'active' : ''}" data-category="${cat.id}">${cat.name}</button>`
    )
  ].join('');
  els.categoryChips.innerHTML = chipsHtml;

  const brandsHtml = [
    `<option value="all">Todas las marcas</option>`,
    ...state.data.brands.map(
      (brand) => `<option value="${brand.id}">${brand.name}</option>`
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
      const badgeHtml = product.badge
        ? `<span class="product-badge">${product.badge}</span>`
        : '';

      return `
        <article class="product-card">
          <div class="product-media">
            ${badgeHtml}
            <img
              src="${product.image || PLACEHOLDER_IMG}"
              alt="${product.name}"
              loading="lazy"
              onerror="this.src='${PLACEHOLDER_IMG}'"
            />
          </div>
          <div class="product-body">
            <span class="product-meta">${getBrandName(product.brandId)}</span>
            <h3 class="product-title">${product.name}</h3>
            <p class="product-size">${product.size ? product.size : 'Presentación estándar'}</p>
            <div class="product-footer">
              <span class="product-price ${isConsult ? 'consult' : ''}">${priceLabel}</span>
              <button type="button" class="add-btn" data-add-id="${product.id}">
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
  const rule = state.data.store.promoRule || {};
  const minItems = rule.minItems || 4;
  const minSubtotal = rule.minSubtotal || 250000;

  const missingItems = Math.max(0, minItems - totalUnits);
  const missingSubtotal = Math.max(0, minSubtotal - subtotal);

  const itemsProgress = Math.min(100, (totalUnits / minItems) * 100);
  const subtotalProgress = Math.min(100, (subtotal / minSubtotal) * 100);
  const progress = Math.min(itemsProgress, subtotalProgress);

  els.cartBadge.textContent = String(totalUnits);
  els.cartTotalUnits.textContent = String(totalUnits);
  els.cartSubtotal.textContent = subtotal > 0 ? state.cart.formatCOP(subtotal) : 'Por confirmar';
  els.promoProgressBar.style.width = `${progress}%`;

  // Solo afecta el mensaje y el selector de obsequio
  if (state.cart.qualifiesForPromo()) {
    els.promoMeterText.textContent = '¡Promo 4+ desbloqueada! Elige tu obsequio abajo 🎁';
    els.giftChoice.classList.remove('hidden');
  } else {
    els.giftChoice.classList.add('hidden');
    els.giftChoice.value = '';

    if (missingItems > 0 && missingSubtotal > 0) {
      els.promoMeterText.textContent =
        `Te faltan ${missingItems} producto${missingItems === 1 ? '' : 's'} y ${state.cart.formatCOP(missingSubtotal)} para el obsequio 🎁`;
    } else if (missingItems > 0) {
      els.promoMeterText.textContent =
        `Te falta${missingItems === 1 ? '' : 'n'} ${missingItems} producto${missingItems === 1 ? '' : 's'} más para el obsequio 🎁`;
    } else {
      els.promoMeterText.textContent =
        `Te faltan ${state.cart.formatCOP(missingSubtotal)} para desbloquear tu obsequio 🎁`;
    }
  }

  // Habilitar o deshabilitar el botón según si hay productos (sin importar el valor)
  if (state.cart.items.length === 0) {
    els.cartItems.innerHTML = `<p class="cart-empty">Tu carrito está vacío.<br/>Agrega tus productos favoritos para armar tu pedido.</p>`;
    els.sendWhatsAppBtn.disabled = true;
    return;
  }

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
  
  els.sendWhatsAppBtn.disabled = false;
  els.cartItems.innerHTML = state.cart.items
    .map(
      (item) => `
      <div class="cart-item">
        <div class="cart-item-info">
          <h4>${item.name}</h4>
          <span>${item.size ? item.size + ' · ' : ''}${formatPrice(item.price)}</span>
        </div>
        <div class="qty-controls">
          <button type="button" data-qty-id="${item.id}" data-delta="-1" aria-label="Quitar uno">−</button>
          <strong>${item.qty}</strong>
          <button type="button" data-qty-id="${item.id}" data-delta="1" aria-label="Agregar uno">+</button>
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

  document.querySelectorAll('input[name="deliveryMode"]').forEach((radio) => {
    radio.addEventListener('change', syncDeliveryVisibility);
  });
  els.outsideMetroArea.addEventListener('change', syncDeliveryVisibility);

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

    const validation = state.cart.validateCheckout(payload);
    if (!validation.valid) {
      els.checkoutError.textContent = validation.message;
      els.checkoutError.classList.remove('hidden');
      return;
    }

    els.checkoutError.classList.add('hidden');
    const url = state.cart.buildWhatsAppUrl(payload);
    if (!url) return;
    window.open(url, '_blank', 'noopener,noreferrer');
  });
}

async function init() {
  els.currentYear.textContent = new Date().getFullYear();

  try {
    const response = await fetch('data/products.json');
    if (!response.ok) throw new Error('No se pudo cargar data/products.json');
    state.data = await response.json();
    state.cart = new CartManager(state.data.store);

    if (state.data.store.promoRule?.description) {
      els.promoBanner.innerHTML = `<span>✨ ${state.data.store.promoRule.description} · ${state.data.store.shippingNote}</span>`;
    }

    syncDeliveryVisibility();
    renderFilters();
    renderProducts();
    renderCart();
    bindEvents();
  } catch (error) {
    console.error(error);
    els.resultsCount.textContent = 'Error cargando el catálogo';
    els.productGrid.innerHTML =
      '<p>Abre el proyecto con un servidor local (por ejemplo Live Server o <code>python -m http.server 8000</code>) para cargar <code>data/products.json</code>.</p>';
  }
}

init();