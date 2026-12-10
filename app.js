(() => {
  const STORAGE_KEY = 'btsExpressDemoOrdersV1';
  const steps = [
    'Buyurtma qabul qilindi',
    'Kuryer jo‘natmani qabul qildi',
    'Saralash markazida',
    'Yetkazib berish yo‘lida',
    'Yetkazib berildi'
  ];
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const readOrders = () => {
    try {
      const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(value) ? value : [];
    } catch (_) { return []; }
  };
  const saveOrders = (orders) => localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
  const formatDate = (value) => {
    try { return new Intl.DateTimeFormat('uz-UZ', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)); }
    catch (_) { return String(value || ''); }
  };

  // Mobile navigation
  const menuToggle = $('#menuToggle');
  const mainNav = $('#mainNav');
  if (menuToggle && mainNav) {
    menuToggle.addEventListener('click', () => {
      const isOpen = mainNav.classList.toggle('open');
      menuToggle.setAttribute('aria-expanded', String(isOpen));
    });
    mainNav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
      mainNav.classList.remove('open');
      menuToggle.setAttribute('aria-expanded', 'false');
    }));
  }

  // Official images may be served by BTS; fallback remains an official image URL.
  $$('img[data-fallback]').forEach((img) => {
    img.addEventListener('error', () => {
      if (img.dataset.fallback && img.src !== img.dataset.fallback) img.src = img.dataset.fallback;
      else img.classList.add('image-unavailable');
    });
  });

  const orderModal = $('#orderModal');
  const operatorModal = $('#operatorModal');
  const orderForm = $('#orderForm');
  const orderSuccess = $('#orderSuccess');
  const formFields = orderForm ? [...orderForm.querySelectorAll('input,select,button')].filter((el) => el.type !== 'submit') : [];

  function openModal(modal) {
    if (!modal) return;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    const focusable = modal.querySelector('input,select,button');
    if (focusable) setTimeout(() => focusable.focus(), 40);
  }
  function closeModal(modal) {
    if (!modal) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    if (!$('.modal-backdrop.is-open')) document.body.classList.remove('modal-open');
  }
  $$('[data-close-modal]').forEach((button) => button.addEventListener('click', () => closeModal(button.closest('.modal-backdrop'))));
  [orderModal, operatorModal].forEach((modal) => {
    if (modal) modal.addEventListener('click', (event) => { if (event.target === modal) closeModal(modal); });
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') $$('.modal-backdrop.is-open').forEach(closeModal);
  });

  function openOrder(serviceName = '') {
    if (orderForm) orderForm.reset();
    if (orderSuccess) orderSuccess.hidden = true;
    if (orderForm) orderForm.classList.remove('order-complete');
    const serviceSelect = $('#orderService');
    if (serviceSelect && serviceName) {
      const match = [...serviceSelect.options].find((option) => option.textContent.trim().toLowerCase() === serviceName.toLowerCase());
      if (match) serviceSelect.value = match.value;
      else if (/kuryer/i.test(serviceName)) serviceSelect.value = 'Kuryer xizmati';
    }
    openModal(orderModal);
  }
  $$('[data-open-order]').forEach((trigger) => trigger.addEventListener('click', (event) => {
    event.preventDefault();
    const cardTitle = trigger.closest('.service-card')?.querySelector('h3')?.textContent?.trim();
    const serviceName = trigger.dataset.service || cardTitle || '';
    openOrder(serviceName);
  }));
  const accountBtn = $('.account-btn');
  if (accountBtn && !accountBtn.hasAttribute('data-open-order')) {
    accountBtn.addEventListener('click', (event) => { event.preventDefault(); document.querySelector('#track')?.scrollIntoView({ behavior: 'smooth' }); });
  }

  // Create local demo orders
  if (orderForm) {
    orderForm.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!orderForm.reportValidity()) return;
      const data = new FormData(orderForm);
      const now = new Date().toISOString();
      const orderNumber = `BTS${String(Date.now()).slice(-8)}`;
      const order = {
        id: orderNumber,
        service: String(data.get('service') || ''),
        parcel: String(data.get('parcel') || ''),
        weight: String(data.get('weight') || ''),
        sender: String(data.get('sender') || ''),
        senderPhone: String(data.get('senderPhone') || ''),
        fromAddress: String(data.get('fromAddress') || ''),
        receiver: String(data.get('receiver') || ''),
        receiverPhone: String(data.get('receiverPhone') || ''),
        toAddress: String(data.get('toAddress') || ''),
        statusIndex: 0,
        createdAt: now,
        events: [{ statusIndex: 0, at: now }]
      };
      const orders = readOrders();
      orders.unshift(order);
      saveOrders(orders);
      $('#createdOrderNumber').textContent = orderNumber;
      orderSuccess.hidden = false;
      orderForm.classList.add('order-complete');
      const trackingInput = $('#trackingNumber');
      if (trackingInput) trackingInput.value = orderNumber;
    });
  }

  // Tracking - returns only locally saved demo shipments, never fake a live BTS result.
  const trackForm = $('#trackForm');
  const trackInput = $('#trackingNumber');
  const trackResult = $('#trackResult');
  function renderTracking(order) {
    if (!trackResult) return;
    trackResult.replaceChildren();
    trackResult.classList.add('show');
    if (!order) {
      const message = document.createElement('div');
      message.className = 'track-empty';
      message.textContent = 'Bu raqam ushbu brauzerda yaratilgan demo buyurtmalar orasidan topilmadi. Haqiqiy BTS jo‘natmasining holatini ko‘rish uchun kompaniyaning kuzatuv API tizimiga ulanish kerak.';
      trackResult.append(message);
      return;
    }
    const status = document.createElement('div');
    status.className = 'track-status-head';
    const left = document.createElement('div');
    const tiny = document.createElement('small'); tiny.textContent = 'BUYURTMA ' + order.id;
    const strong = document.createElement('strong'); strong.textContent = steps[order.statusIndex] || steps[0];
    left.append(tiny, strong);
    const pill = document.createElement('span'); pill.className = 'status-pill ' + (order.statusIndex === 4 ? 'delivered' : 'in-progress');
    pill.textContent = order.statusIndex === 4 ? 'YETKAZILDI' : 'JARAYONDA';
    status.append(left, pill);
    const meta = document.createElement('p');
    meta.className = 'track-meta';
    meta.textContent = `${order.service} · ${order.parcel} · ${order.weight} kg · Yaratilgan: ${formatDate(order.createdAt)}`;
    const timeline = document.createElement('div'); timeline.className = 'track-timeline';
    steps.forEach((step, index) => {
      const item = document.createElement('div');
      item.className = 'timeline-step ' + (index <= order.statusIndex ? 'done' : '');
      const dot = document.createElement('span'); dot.className = 'timeline-dot'; dot.textContent = index < order.statusIndex ? '✓' : (index + 1);
      const text = document.createElement('div'); text.className = 'timeline-copy';
      const label = document.createElement('b'); label.textContent = step;
      const event = (order.events || []).filter((entry) => entry.statusIndex === index).slice(-1)[0];
      const date = document.createElement('small'); date.textContent = event ? formatDate(event.at) : 'Kutilmoqda';
      text.append(label, date); item.append(dot, text); timeline.append(item);
    });
    const demo = document.createElement('p');
    demo.className = 'workflow-note tracking-disclaimer';
    demo.textContent = 'Demo ma’lumot: status ushbu brauzerdagi operator panelidan o‘zgartiriladi. Haqiqiy BTS jo‘natma statusi emas.';
    trackResult.append(status, meta, timeline, demo);
  }
  if (trackForm && trackInput && trackResult) {
    trackForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const number = trackInput.value.trim().toUpperCase();
      if (!number) { renderTracking(null); return; }
      const order = readOrders().find((item) => item.id.toUpperCase() === number);
      renderTracking(order || null);
    });
  }

  // Local demo operator panel - lets the site owner test status progression on this browser.
  const operatorOpen = $('#operatorOpen');
  const operatorOrders = $('#operatorOrders');
  function renderOperatorOrders() {
    if (!operatorOrders) return;
    operatorOrders.replaceChildren();
    const orders = readOrders();
    if (!orders.length) {
      const empty = document.createElement('div');
      empty.className = 'operator-empty';
      empty.textContent = 'Hozircha buyurtma yo‘q. Avval “Buyurtma berish” orqali test buyurtma yarating.';
      operatorOrders.append(empty);
      return;
    }
    orders.forEach((order) => {
      const row = document.createElement('div'); row.className = 'operator-order';
      const details = document.createElement('div'); details.className = 'operator-order-details';
      const id = document.createElement('b'); id.textContent = order.id;
      const route = document.createElement('span'); route.textContent = `${order.sender} → ${order.receiver}`;
      const status = document.createElement('small'); status.textContent = steps[order.statusIndex] || steps[0];
      details.append(id, route, status);
      const controls = document.createElement('div'); controls.className = 'operator-order-controls';
      const select = document.createElement('select'); select.setAttribute('aria-label', `Status: ${order.id}`);
      steps.forEach((step, index) => {
        const option = document.createElement('option'); option.value = String(index); option.textContent = step;
        if (index === order.statusIndex) option.selected = true;
        select.append(option);
      });
      select.addEventListener('change', () => {
        const fresh = readOrders();
        const target = fresh.find((item) => item.id === order.id);
        if (!target) return;
        target.statusIndex = Number(select.value);
        target.events = target.events || [];
        target.events.push({ statusIndex: target.statusIndex, at: new Date().toISOString() });
        saveOrders(fresh);
        renderOperatorOrders();
        const input = $('#trackingNumber');
        if (input && input.value.trim().toUpperCase() === order.id) {
          renderTracking(fresh.find((item) => item.id === order.id));
        }
      });
      const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'delete-order'; remove.textContent = 'O‘chirish';
      remove.addEventListener('click', () => {
        saveOrders(readOrders().filter((item) => item.id !== order.id));
        renderOperatorOrders();
      });
      controls.append(select, remove);
      row.append(details, controls); operatorOrders.append(row);
    });
  }
  if (operatorOpen) operatorOpen.addEventListener('click', () => { renderOperatorOrders(); openModal(operatorModal); });

  $('#successTrack')?.addEventListener('click', () => {
    const id = $('#createdOrderNumber')?.textContent || '';
    if (trackInput) trackInput.value = id;
    closeModal(orderModal);
    document.querySelector('#track')?.scrollIntoView({ behavior: 'smooth' });
    const found = readOrders().find((item) => item.id === id);
    renderTracking(found);
  });
  $('#anotherOrder')?.addEventListener('click', () => openOrder(''));
})();
