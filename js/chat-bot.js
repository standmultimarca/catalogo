function escapeText(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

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

  const replyFor = (rawQuery) => {
    const q = rawQuery.toLowerCase().trim();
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
      const names = data.brands.slice(0, 8).map((b) => escapeText(b.name)).join(', ');
      return `Algunas marcas del catálogo: ${names}. También puedes usar el filtro de marcas arriba.`;
    }

    const matches = (data?.products || [])
      .filter((p) => p.name?.toLowerCase().includes(q))
      .slice(0, 3);

    if (matches.length) {
      const list = matches
        .map((p) => `• ${escapeText(p.name)} (${p.price > 0 ? `$${Number(p.price).toLocaleString('es-CO')}` : 'Consultar'})`)
        .join('<br/>');
      return (
        `Encontré esto en el catálogo:<br/>${list}` +
        `<br/><a class="chat-wa-btn" href="${waUrl}" target="_blank" rel="noopener noreferrer">Consultar disponibilidad en WhatsApp</a>`
      );
    }

    return (
      'No tengo ese dato exacto aquí. Puedes enviarnos tu pregunta directa:' +
      `<br/><a class="chat-wa-btn" href="${waUrl}" target="_blank" rel="noopener noreferrer">Enviar pregunta a WhatsApp</a>`
    );
  };

    const matches = (data?.products || [])
      .filter((p) => p.name?.toLowerCase().includes(q))
      .slice(0, 3);

    if (matches.length) {
      const list = matches
        .map((p) => `• ${escapeText(p.name)} (${p.price > 0 ? `$${Number(p.price).toLocaleString('es-CO')}` : 'Consultar'})`)
        .join('<br/>');
      return `Encontré esto en el catálogo:<br/>${list}`;
    }

    return `No tengo ese dato exacto aquí. Puedes escribirnos por <a href="https://wa.me/${escapeText(wa)}" target="_blank" rel="noopener noreferrer">WhatsApp</a> para asesoría directa.`;
  };

  const handleQuery = (text) => {
    const clean = text.trim();
    if (!clean) return;
    appendMsg(clean, 'user');
    const answer = replyFor(clean);
    appendMsg(answer, 'bot', answer.includes('<a ') || answer.includes('<br/>'));
  };

  appendMsg('¡Hola! Pregúntame por envíos, obsequio desde $250.000, ubicación o algún producto.');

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