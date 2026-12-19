const CART_STORAGE_KEY = 'stand_multimarca_cart_v1';

export class CartManager {
  constructor(storeConfig) {
    this.store = storeConfig;
    this.items = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  save() {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(this.items));
  }

  add(product, quantity = 1) {
    const existing = this.items.find((item) => item.id === product.id);
    if (existing) {
      existing.qty += quantity;
    } else {
      this.items.push({
        id: product.id,
        name: product.name,
        size: product.size,
        price: product.price,
        qty: quantity
      });
    }
    this.save();
  }

  updateQty(productId, delta) {
    const item = this.items.find((i) => i.id === productId);
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) {
      this.items = this.items.filter((i) => i.id !== productId);
    }
    this.save();
  }

  clear() {
    this.items = [];
    this.save();
  }

  getTotalItems() {
    return this.items.reduce((sum, item) => sum + item.qty, 0);
  }

  getSubtotal() {
    return this.items.reduce((sum, item) => sum + item.price * item.qty, 0);
  }

  qualifiesForPromo() {
    const rule = this.store.promoRule;
    if (!rule?.enabled) return false;

    const minItems = rule.minItems || 4;
    const minSubtotal = rule.minSubtotal || 250000;

    return (
      this.getTotalItems() >= minItems &&
      this.getSubtotal() >= minSubtotal
    );
  }

  formatCOP(value) {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0
    }).format(value);
  }

  validateCheckout(checkout = {}) {
    const mode = checkout.deliveryMode === 'delivery' ? 'delivery' : 'pickup';
    const name = (checkout.customerName || '').trim();

    if (!name) {
      return { valid: false, message: 'Ingresa tu nombre para continuar.' };
    }

    if (mode === 'delivery') {
      const address = (checkout.address || '').trim();
      const phone = (checkout.phone || '').trim();
      const city = (checkout.city || '').trim();
      const department = (checkout.department || '').trim();
      const cc = (checkout.idNumber || '').trim();

      if (!address || !phone || !city || !department) {
        return {
          valid: false,
          message: 'Completa dirección, teléfono, ciudad y departamento para el envío.'
        };
      }

      if (checkout.outsideMetroArea) {
        const ccDigits = cc.replace(/\D/g, '');
        if (!cc || ccDigits.length < 5) {
          return {
            valid: false,
            message: 'Ingresa una Cédula / CC válida (obligatoria fuera del Área Metropolitana).'
          };
        }
      }

    return { valid: true, message: '' };
  }

  buildWhatsAppUrl(checkout = {}) {
    if (this.items.length === 0) return null;

    const mode = checkout.deliveryMode === 'delivery' ? 'delivery' : 'pickup';
    const lines = [
      `Hola *${this.store.name}*, quiero realizar el siguiente pedido:`,
      ''
    ];

    this.items.forEach((item, index) => {
      const lineTotal = item.price > 0 ? this.formatCOP(item.price * item.qty) : 'Consultar precio';
      lines.push(
        `${index + 1}. ${item.qty}x ${item.name}${item.size ? ` (${item.size})` : ''} — ${lineTotal}`
      );
    });

    lines.push('');
    lines.push(`*Subtotal estimado:* ${this.getSubtotal() > 0 ? this.formatCOP(this.getSubtotal()) : 'Por confirmar'}`);
    lines.push(`*Unidades:* ${this.getTotalItems()}`);

    if (this.qualifiesForPromo()) {
      const giftText = checkout.giftChoice ? ` (Preferencia: ${checkout.giftChoice})` : '';
      lines.push(`*Promo 4+:* Aplica obsequio${giftText}`);
    }

    lines.push('');
    if (mode === 'pickup') {
      lines.push('*Entrega:* Recoger en tienda (Cr 74 #109-17, Medellín)');
      lines.push(`*Nombre para reserva:* ${(checkout.customerName || '').trim()}`);
    } else {
      lines.push('*Entrega:* A domicilio');
      lines.push(`*Nombre:* ${(checkout.customerName || '').trim()}`);
      lines.push(`*Dirección:* ${(checkout.address || '').trim()}`);
      lines.push(`*Teléfono:* ${(checkout.phone || '').trim()}`);
      lines.push(`*Ciudad:* ${(checkout.city || '').trim()}`);
      lines.push(`*Departamento:* ${(checkout.department || '').trim()}`);

      if ((checkout.email || '').trim()) {
        lines.push(`*Correo:* ${(checkout.email || '').trim()}`);
      }

      if (checkout.outsideMetroArea) {
        lines.push('*Zona:* Fuera del Área Metropolitana');
        lines.push(`*CC:* ${(checkout.idNumber || '').trim()}`);
      } else {
        lines.push('*Zona:* Área Metropolitana');
      }
    }

    if ((checkout.employeeCode || '').trim()) {
      lines.push(`*Código convenio / fondo:* ${(checkout.employeeCode || '').trim()}`);
    }

    const encodedMessage = encodeURIComponent(lines.join('\n'));
    return `https://wa.me/${this.store.whatsappNumber}?text=${encodedMessage}`;
  }
}