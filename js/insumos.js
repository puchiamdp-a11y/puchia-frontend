/* INSUMOS.JS - Zona de insumos (independiente de la tienda Puchia).
   - Productos: los de la API con una categoría "Insumos - X".
   - Portadas: una por categoría (diseño en insumos-categorias.js).
   - Pedido: se arma acá y se envía por WhatsApp (no usa el carrito de la tienda). */
(function () {
  const API = 'https://puchia-backend-production.up.railway.app/api/v1';
  const ORDER_KEY = 'insumos_pedido';
  const esInsumosCat = n => /^insumos\s*[-–:·]/i.test(String(n || ''));
  const limpiar = n => String(n).replace(/^insumos\s*[-–:·]\s*/i, '').trim();
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => '$' + Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const $ = id => document.getElementById(id);
  const media = u => !u ? '' : /^(https?:)?\/\/|^data:|^blob:/i.test(u) ? u : API.replace(/\/api\/v1$/, '') + (u.startsWith('/') ? '' : '/') + u;

  const st = { prods: [], cat: null, q: '', orden: 'nombre', vista: localStorage.getItem('insumos_vista') === 'list' ? 'list' : 'grid', wa: '5492235847353' };

  const leer = () => { try { const a = JSON.parse(localStorage.getItem(ORDER_KEY)); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const guardar = a => { localStorage.setItem(ORDER_KEY, JSON.stringify(a)); renderPedido(); };
  function toast(msg) { const t = $('ziToast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2400); }

  function normalizar(p) {
    const cats = (p.categorias || []).filter(c => esInsumosCat(c.nombre)).map(c => limpiar(c.nombre));
    const portada = (p.media || []).find(m => m.es_portada) || (p.media || [])[0];
    return {
      id: p.id, nombre: p.nombre, precio: parseFloat(p.precio) || 0, cats,
      stock: p.stock_disponible || 0, controla: p.controla_stock !== false,
      min: p.compra_minima || 0, consultar: p.tiene_opciones === true || p.es_combo === true,
      img: portada && portada.tipo !== 'video' ? portada.url : null
    };
  }
  const agotado = p => p.controla && !p.consultar && !(p.stock > 0);

  /* ---------- Portadas ---------- */
  function portadas() {
    const conf = window.INSUMOS_PORTADAS || [];
    const nombres = [...new Set(st.prods.flatMap(p => p.cats))];
    const orden = n => { const i = conf.findIndex(c => norm(c.nombre) === norm(n)); return i < 0 ? 999 : i; };
    return nombres.sort((a, b) => orden(a) - orden(b) || a.localeCompare(b, 'es')).map(n => {
      const c = conf.find(x => norm(x.nombre) === norm(n)) || {};
      return { nombre: n, imagen: c.imagen, forma: c.forma || 'circulo', emoji: c.emoji || '📦', n: st.prods.filter(p => p.cats.includes(n)).length };
    });
  }
  function renderPortadas() {
    const lista = portadas();
    const art = c => c.imagen ? `<img src="${esc(c.imagen)}" alt="${esc(c.nombre)}" loading="lazy">` : `<span>${c.emoji}</span>`;
    $('ziCovers').innerHTML = `<button class="zi-cover todos forma-circulo${st.cat ? '' : ' active'}" data-cat="">
        <span class="zi-cover-art">TODO</span><span class="zi-cover-name">Ver todo</span><span class="zi-cover-n">${st.prods.length} productos</span></button>` +
      lista.map(c => `<button class="zi-cover forma-${esc(c.forma)}${st.cat === c.nombre ? ' active' : ''}" data-cat="${esc(c.nombre)}">
        <span class="zi-cover-art">${art(c)}</span><span class="zi-cover-name">${esc(c.nombre)}</span><span class="zi-cover-n">${c.n} productos</span></button>`).join('');
  }

  /* ---------- Productos ---------- */
  function filtrados() {
    const q = norm(st.q);
    const cmp = { nombre: (a, b) => a.nombre.localeCompare(b.nombre, 'es'), 'precio-asc': (a, b) => a.precio - b.precio, 'precio-desc': (a, b) => b.precio - a.precio }[st.orden];
    return st.prods.filter(p => (!st.cat || p.cats.includes(st.cat)) && (!q || norm(p.nombre).includes(q) || p.cats.some(c => norm(c).includes(q)))).sort(cmp);
  }
  function tarjeta(p) {
    const ag = agotado(p);
    const img = p.img ? `<img src="${esc(media(p.img))}" alt="${esc(p.nombre)}" loading="lazy">` : '📦';
    const badge = ag ? '<span class="zi-badge off">Sin stock</span>' : p.min ? `<span class="zi-badge">Mín. ${p.min} u.</span>` : '';
    const accion = p.consultar
      ? `<a class="zi-add" target="_blank" rel="noopener" href="${waLink(`Hola! Quiero consultar por "${p.nombre}".`)}">Consultar</a>`
      : ag ? '<button class="zi-add" disabled>Agotado</button>'
      : `<div class="zi-qty" data-id="${p.id}"><button data-d="-1" aria-label="Menos">−</button><input type="number" min="${p.min || 1}" value="${p.min || 1}" inputmode="numeric" aria-label="Cantidad"><button data-d="1" aria-label="Más">+</button></div><button class="zi-add" data-add="${p.id}">Agregar</button>`;
    return `<article class="zi-card${ag ? ' off' : ''}"><div class="zi-img">${img}${badge}</div>
      <div class="zi-info"><h4 title="${esc(p.nombre)}">${esc(p.nombre)}</h4><div class="zi-cat">${esc(p.cats.join(' · '))}</div>
      <div class="zi-price">${money(p.precio)}<small>c/u</small></div></div><div class="zi-actions">${accion}</div></article>`;
  }
  function renderProductos() {
    const l = filtrados(), g = $('ziGrid');
    g.className = 'zi-grid' + (st.vista === 'list' ? ' list' : '');
    $('ziViewGrid').classList.toggle('active', st.vista === 'grid');
    $('ziViewList').classList.toggle('active', st.vista === 'list');
    $('ziTitulo').textContent = st.cat || 'Todos los insumos';
    $('ziCount').textContent = st.prods.length ? `${l.length} productos` : '';
    if (!st.prods.length) g.innerHTML = `<div class="zi-msg"><b>Estamos cargando el catálogo</b>Escribinos por WhatsApp y te pasamos la lista de productos y precios.</div>`;
    else if (!l.length) g.innerHTML = '<div class="zi-msg"><b>Sin resultados</b>Probá con otra búsqueda o categoría.</div>';
    else g.innerHTML = l.map(tarjeta).join('');
  }

  /* ---------- Pedido ---------- */
  function agregar(id, qty) {
    const p = st.prods.find(x => x.id === id); if (!p) return;
    const min = p.min || 1; qty = qty >= 1 ? qty : min;
    const ped = leer(), l = ped.find(x => x.id === id), total = (l ? l.qty : 0) + qty;
    if (total < min) return toast(`Mínimo de compra: ${min} unidades`);
    if (p.controla && total > p.stock) return toast(`Solo hay ${p.stock} disponible(s)`);
    if (l) l.qty = total; else ped.push({ id, qty });
    guardar(ped); toast(`${qty} × ${p.nombre} agregado a tu pedido`);
  }
  function lineas() { return leer().map(l => ({ ...l, p: st.prods.find(x => x.id === l.id) })).filter(l => l.p); }
  function renderPedido() {
    const ls = lineas(), cant = ls.reduce((s, l) => s + l.qty, 0);
    $('ziOrderCount').textContent = cant;
    $('ziTotal').textContent = money(ls.reduce((s, l) => s + l.qty * l.p.precio, 0));
    $('ziSend').disabled = !ls.length;
    $('ziOrderList').innerHTML = ls.length ? ls.map(l => `<div class="zi-line"><div class="zi-line-n">${esc(l.p.nombre)}<small>${money(l.p.precio)} c/u · ${money(l.p.precio * l.qty)}</small></div>
      <div class="zi-qty" data-line="${l.id}"><button data-ld="-1">−</button><input type="number" value="${l.qty}" min="1" data-lq="${l.id}"><button data-ld="1">+</button></div>
      <button class="zi-line-x" data-del="${l.id}" aria-label="Quitar">✕</button></div>`).join('') : '<div class="zi-empty">Todavía no agregaste productos.</div>';
  }
  function setLinea(id, qty) {
    const p = st.prods.find(x => x.id === id), min = (p && p.min) || 1;
    if (qty < min) { toast(`Mínimo de compra: ${min} unidades`); qty = min; }
    if (p && p.controla && qty > p.stock) { toast(`Solo hay ${p.stock} disponible(s)`); qty = p.stock; }
    guardar(leer().map(l => l.id === id ? { ...l, qty } : l));
  }
  function waLink(texto) { return `https://wa.me/${st.wa}?text=${encodeURIComponent(texto)}`; }
  function enviar() {
    const ls = lineas(); if (!ls.length) return;
    const nombre = $('ziNombre').value.trim();
    const txt = `Hola! Quiero hacer este pedido de insumos${nombre ? ` (${nombre})` : ''}:\n\n` +
      ls.map(l => `• ${l.qty} × ${l.p.nombre} — ${money(l.p.precio * l.qty)}`).join('\n') +
      `\n\nTotal estimado: ${$('ziTotal').textContent}\n¿Me confirman stock y forma de entrega?`;
    window.open(waLink(txt), '_blank', 'noopener');
  }
  const drawer = abrir => { $('ziDrawer').classList.toggle('open', abrir); $('ziOverlay').classList.toggle('open', abrir); };

  function eventos() {
    let t; $('ziSearch').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { st.q = e.target.value; renderProductos(); if (st.q) $('ziCatalogo').scrollIntoView({ behavior: 'smooth' }); }, 200); });
    $('ziSort').addEventListener('change', e => { st.orden = e.target.value; renderProductos(); });
    ['Grid', 'List'].forEach(v => $('ziView' + v).addEventListener('click', () => { st.vista = v.toLowerCase(); localStorage.setItem('insumos_vista', st.vista); renderProductos(); }));
    $('ziCovers').addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (!b) return; st.cat = b.dataset.cat || null; renderPortadas(); renderProductos(); $('ziCatalogo').scrollIntoView({ behavior: 'smooth' }); });
    $('ziGrid').addEventListener('click', e => {
      const d = e.target.closest('[data-d]');
      if (d) { const i = d.parentElement.querySelector('input'), p = st.prods.find(x => x.id === Number(d.parentElement.dataset.id)); i.value = Math.max((p && p.min) || 1, (parseInt(i.value, 10) || 1) + Number(d.dataset.d)); return; }
      const a = e.target.closest('[data-add]'); if (a) agregar(Number(a.dataset.add), parseInt(a.parentElement.querySelector('input').value, 10));
    });
    $('ziOrderBtn').addEventListener('click', () => drawer(true));
    $('ziClose').addEventListener('click', () => drawer(false));
    $('ziOverlay').addEventListener('click', () => drawer(false));
    $('ziSend').addEventListener('click', enviar);
    $('ziOrderList').addEventListener('click', e => {
      const x = e.target.closest('[data-del]'); if (x) return guardar(leer().filter(l => l.id !== Number(x.dataset.del)));
      const b = e.target.closest('[data-ld]'); if (b) { const id = Number(b.parentElement.dataset.line), l = leer().find(z => z.id === id); if (l) setLinea(id, l.qty + Number(b.dataset.ld)); }
    });
    $('ziOrderList').addEventListener('change', e => { if (e.target.dataset.lq) setLinea(Number(e.target.dataset.lq), parseInt(e.target.value, 10) || 1); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') drawer(false); });
  }

  async function init() {
    eventos(); renderPedido(); renderProductos();
    fetch(`${API}/settings`).then(r => r.json()).then(d => { if (d.success && d.data && d.data.whatsapp_number) st.wa = d.data.whatsapp_number; }).catch(() => {}).finally(() => { $('ziWhats').href = waLink('Hola! Tengo una consulta sobre insumos.'); renderProductos(); });
    try {
      const r = await fetch(`${API}/productos?limite=1000`), d = await r.json();
      st.prods = (d.data || []).filter(p => p.habilitado !== false).map(normalizar).filter(p => p.cats.length);
    } catch (e) { $('ziGrid').innerHTML = '<div class="zi-msg"><b>No pudimos cargar el catálogo</b>Revisá tu conexión e intentá de nuevo.</div>'; return; }
    // Si algo del pedido ya no existe, se descarta
    guardar(leer().filter(l => st.prods.some(p => p.id === l.id)));
    renderPortadas(); renderProductos();
  }
  document.addEventListener('DOMContentLoaded', init);
})();
