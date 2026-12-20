function escapeText(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeText(value = '') {
  return String(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

const STOP_WORDS = new Set([
  'que', 'qué', 'de', 'del', 'la', 'el', 'los', 'las', 'un', 'una', 'unos', 'unas',
  'tienes', 'tenes', 'hay', 'disponible', 'disponibles', 'precio', 'precios',
  'cuanto', 'cuánto', 'cuesta', 'cuestan', 'vale', 'valen', 'por', 'para', 'en',
  'me', 'mostrar', 'muestra', 'busco', 'quiero', 'catalogo', 'catálogo'
]);

export function initQuickChat(getCatalogData) {
  const fabBtn = document.getElementById('chatFabBtn');
  const widget = document.getElementById('chatWidget');
  const closeBtn = document.getElementById('closeChatBtn');
  const chipsBox = document.getElementById('chatQuickChips');
  const messagesBox = document.getElementById('chatMessages');
  const form = document.getElementById('chatForm');
  const input = document.getElementById('chatInput');

  if (!fabBtn || !widget || !messagesBox || !form || !input) return;

  const appendMsg = (text, sender = 'bot', allowHtml = false) => {
    const div = document.createElement('div');
    div.className = `chat-msg ${sender}`;
    if (allowHtml) {
      div.innerHTML = text;
    } else {
      div.textContent = text;
    }
    messagesBox.appendChild(div);
    messagesBox.scrollTop = messagesBox.scrollHeight;
  };

  const buildWaLink = (waNumber, storeName, question) => {
    const text = `Hola *${storeName || 'Stand Multimarca'}*, tengo esta consulta: ${question}`;
    return `https://wa.me/${escapeText(waNumber)}?text=${encodeURIComponent(text)}`;
  };

  const formatCOP = (price) => {
    if (!price || Number(price) <= 0) return 'Consultar precio';
    return `$${Number(price).toLocaleString('es-CO')}`;
  };

  const replyFor = (rawQuery) => {
    const q = normalizeText(rawQuery).trim();
    const data = getCatalogData?.();
    const store = data?.store || {};
    const wa = store.whatsappNumber || '573007120384';
    const waUrl = buildWaLink(wa, store.name, rawQuery.trim());

    if (q === 'obsequio' || q.includes('regalo') || q.includes('250') || q.includes('promo')) {
      return (
        'Por compras desde $250.000 COP puedes elegir obsequio: cosmetiquera, termo o llavero (sujeto a disponibilidad).' +
        `<br/><a class="chat-wa-btn" href="${waUrl}" target="_blank" rel="noopener noreferrer">Consultar promo por WhatsApp</a>`
      );
    }

    if (q === 'envio' || q.includes('domicilio') || q.includes('cedula') || q.includes('cc')) {
      return (
        'Hacemos envíos a todo el país y recogida en tienda. Si el envío es fuera del Área Metropolitana, te pediremos Cédula / CC en el carrito.' +
        `<br/><a class="chat-wa-btn" href="${waUrl}" target="_blank" rel="noopener noreferrer">Preguntar por envío en WhatsApp</a>`
      );
    }

    if (q === 'ubicacion' || q.includes('direccion') || q.includes('donde') || q.includes('maps')) {
      return (
        'Estamos en Cr 74 #109-17, Medellín. Ver en <a href="https://maps.app.goo.gl/czYKjSdHZrvoQ76i6?g_st=ac" target="_blank" rel="noopener noreferrer">Google Maps</a>.' +
        `<br/><a class="chat-wa-btn" href="${waUrl}" target="_blank" rel="noopener noreferrer">Pedir ubicación por WhatsApp</a>`
      );
    }

    if (q === 'marcas' && Array.isArray(data?.brands) && data.brands.length) {
      const names = data.brands.slice(0, 12).map((b) => escapeText(b.name)).join(', ');
      return `Marcas en el catálogo: ${names}. Escribe el nombre de una marca para ver referencias y precios.`;
    }

    const brands = Array.isArray(data?.brands) ? data.brands : [];
    const brandMap = new Map(
      brands.map((b) => [String(b.id).toLowerCase(), b.name])
    );

    const tokens = q
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

    const matchedBrand = brands.find((b) => {
      const bn = normalizeText(b.name);
      const bi = normalizeText(b.id);
      return q.includes(bn) || tokens.some((t) => bn.includes(t) || bi.includes(t));
    });

    const products = Array.isArray(data?.products) ? data.products : [];
    const matches = products.filter((p) => {
      const brandName = brandMap.get(String(p.brandId || '').toLowerCase()) || p.brandId || '';
      const haystack = normalizeText(
        `${p.name || ''} ${brandName} ${p.categoryId || ''} ${p.size || ''} ${p.description || ''}`
      );
      if (matchedBrand && normalizeText(p.brandId) === normalizeText(matchedBrand.id)) {
        if (tokens.length <= 1) return true;
      }
      return tokens.length > 0 && tokens.every((t) => haystack.includes(t));
    });

    if (matches.length) {
      const preview = matches.slice(0, 6);
      const list = preview
        .map((p) => {
          const brandName = brandMap.get(String(p.brandId || '').toLowerCase()) || p.brandId || '';
          const sizeTxt = p.size ? ` · ${escapeText(p.size)}` : '';
          return `• <strong>${escapeText(p.name)}</strong> (${escapeText(brandName)}${sizeTxt}) — ${escapeText(formatCOP(p.price))}`;
        })
        .join('<br/>');

      const extraNote =
        matches.length > preview.length
          ? `<br/><small>Mostrando ${preview.length} de ${matches.length} referencias disponibles.</small>`
          : '';

      return (
        `Disponibles en catálogo (${matches.length}):<br/>${list}${extraNote}` +
        `<br/><a class="chat-wa-btn" href="${waUrl}" target="_blank" rel="noopener noreferrer">Confirmar stock / pedir por WhatsApp</a>`
      );
    }

    if (!data?.products?.length) {
      return (
        'El catálogo aún está cargando o no respondió. Intenta de nuevo en unos segundos o escríbenos:' +
        `<br/><a class="chat-wa-btn" href="${waUrl}" target="_blank" rel="noopener noreferrer">Enviar pregunta a WhatsApp</a>`
      );
    }

    return (
      'No encontré coincidencias exactas en el catálogo local. Puedes escribir una marca (ej. Milagros) o enviar la consulta:' +
      `<br/><a class="chat-wa-btn" href="${waUrl}" target="_blank" rel="noopener noreferrer">Enviar pregunta a WhatsApp</a>`
    );
  };

  const handleQuery = (text) => {
    const clean = text.trim();
    if (!clean) return;
    appendMsg(clean, 'user');
    const answer = replyFor(clean);
    appendMsg(answer, 'bot', answer.includes('<a ') || answer.includes('<br/>') || answer.includes('<strong>'));
  };

  appendMsg('¡Hola! Pregúntame por marcas (ej. Milagros), precios, disponibilidad, envíos o el obsequio desde $250.000.');

  const toggleWidget = (open) => {
    widget.classList.toggle('hidden', !open);
    fabBtn.setAttribute('aria-expanded', String(open));
    if (open) input.focus();
  };

  fabBtn.addEventListener('click', () => toggleWidget(widget.classList.contains('hidden')));
  closeBtn?.addEventListener('click', () => {
    toggleWidget(false);
    fabBtn.focus();
  });

  chipsBox?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-q]');
    if (!btn) return;
    handleQuery(btn.dataset.q);
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    handleQuery(input.value);
    input.value = '';
  });
}