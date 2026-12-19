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
    return (
      this.store.promoRule?.enabled &&
      this.getTotalItems() >= (this.store.promoRule.minItems || 4)
    );
  }

  formatCOP(value) {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0
    }).format(value);
  }

  buildWhatsAppUrl({ customerName = '', employeeCode = '', giftChoice = '' } = {}) {
    if (this.items.length === 0) return null;

    const lines = [
      `Hola *${this.store.name}*, quiero realizar el siguiente pedido:`,
      ''
    ];

    this.items.forEach((item, index) => {
      const lineTotal = this.formatCOP(item.price * item.qty);
      lines.push(
        `${index + 1}. ${item.qty}x ${item.name} (${item.size}) — ${lineTotal}`
      );
    });

    lines.push('');
    lines.push(`*Subtotal:* ${this.formatCOP(this.getSubtotal())}`);
    lines.push(`*Unidades:* ${this.getTotalItems()}`);

    if (this.qualifiesForPromo()) {
      const giftText = giftChoice ? ` (Preferencia: ${giftChoice})` : '';
      lines.push(`*Promo 4+:* Aplica obsequio${giftText}`);
    }

    if (customerName.trim()) {
      lines.push(`*Nombre:* ${customerName.trim()}`);
    }

    if (employeeCode.trim()) {
      lines.push(`*Código convenio / fondo:* ${employeeCode.trim()}`);
    }

    lines.push('');
    lines.push(`Envío / entrega: por confirmar. Quedo atento(a) para finalizar.`);

    const encodedMessage = encodeURIComponent(lines.join('\n'));
    return `https://wa.me/${this.store.whatsappNumber}?text=${encodedMessage}`;
  }
}