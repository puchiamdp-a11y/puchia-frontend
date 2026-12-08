/* INSUMOS.JS - Puchia Insumos.
   Productos: los de la API con categorías marcadas "Zona Insumos" en el admin (products-data.js los separa en insumosProducts).
   Portadas: una por categoría (diseño en insumos-categorias.js). Usa el carrito de Puchia. */
(function () {
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = id => document.getElementById(id);
  const emojisAdmin = {}; // nombre normalizado -> emoji cargado en el admin
  const st = { prods: [], cat: '', q: '', orden: 'nombre', soloStock: false, vista: localStorage.getItem('puchia_insumos_vista') === 'list' ? 'list' : 'grid' };

  const cats = p => (p.categorias || []).filter(window.esCategoriaInsumos).map(c => c.nombre);
  const consultar = p => p.tiene_opciones || p.es_combo;
  const UMBRAL_ILIMITADO = 10000;
  const stockTxt = p => !p.controla_stock || p.stock_cantidad >= UMBRAL_ILIMITADO ? '' : `${p.stock_cantidad} disponible${p.stock_cantidad === 1 ? '' : 's'}`;
  const agotado = p => p.controla_stock && !consultar(p) && !(p.stock_cantidad > 0);

  /* ---------- Portadas ---------- */
  function renderPortadas() {
    const conf = window.INSUMOS_PORTADAS || [];
    const nombres = [...new Set(st.prods.flatMap(p => p.cats))];
    const orden = n => { const i = conf.findIndex(c => norm(c.nombre) === norm(n)); return i < 0 ? 999 : i; };
    nombres.sort((a, b) => orden(a) - orden(b) || a.localeCompare(b, 'es'));
    const tarjeta = n => {
      const c = conf.find(x => norm(x.nombre) === norm(n)) || {};
      const cant = st.prods.filter(p => p.cats.includes(n)).length;
      const art = c.imagen ? `<img src="${esc(c.imagen)}" alt="${esc(n)}" loading="lazy">` : `<span>${emojisAdmin[norm(n)] || c.emoji || '📦'}</span>`;
      return `<button class="ins-cover${st.cat === n ? ' active' : ''}" data-cat="${esc(n)}"><span class="ins-cover-art">${art}</span><span class="ins-cover-name">${esc(n)}</span><span class="ins-cover-n">${cant} productos</span></button>`;
    };
    $('insCovers').innerHTML = nombres.length
      ? `<button class="ins-cover todos${st.cat ? '' : ' active'}" data-cat=""><span class="ins-cover-art">TODO</span><span class="ins-cover-name">Ver todo</span><span class="ins-cover-n">${st.prods.length} productos</span></button>` + nombres.map(tarjeta).join('')
      : '<div class="ins-msg" style="width:100%"><b>Muy pronto</b>Estamos cargando las categorías de insumos.</div>';
  }

  /* ---------- Productos ---------- */
  function filtrados() {
    const q = norm(st.q);
    const cmp = { nombre: (a, b) => a.name.localeCompare(b.name, 'es'), 'precio-asc': (a, b) => a.price - b.price, 'precio-desc': (a, b) => b.price - a.price }[st.orden];
    return st.prods.filter(p => (!st.cat || p.cats.includes(st.cat)) && (!st.soloStock || !agotado(p)) &&
      (!q || norm(p.name).includes(q) || p.cats.some(c => norm(c).includes(q)))).sort(cmp);
  }
  function tarjeta(p) {
    const ag = agotado(p), min = p.compra_minima || 1;
    const img = p.portada ? `<img src="${esc(resolveMediaUrl(p.portada))}" alt="${esc(p.name)}" loading="lazy" onerror="this.replaceWith(document.createTextNode('${p.icon || '📦'}'))">` : (p.icon || '📦');
    const badge = ag ? '<span class="ins-badge off">Sin stock</span>' : p.compra_minima ? `<span class="ins-badge">Mín. ${p.compra_minima} u.</span>` : '';
    const accion = consultar(p)
      ? `<button class="ins-add ins-add-alt" data-open="${p.id}">${p.es_combo ? 'Armar combo' : 'Elegir opciones'}</button>`
      : ag ? '<button class="ins-add" disabled>Agotado</button>'
      : `<div class="ins-qty" data-id="${p.id}"><button type="button" data-d="-1" aria-label="Menos">−</button><input type="number" min="${min}"${p.controla_stock && p.stock_cantidad < UMBRAL_ILIMITADO ? ` max="${p.stock_cantidad}"` : ''} value="${min}" inputmode="numeric" aria-label="Cantidad"><button type="button" data-d="1" aria-label="Más">+</button></div><button class="ins-add" data-add="${p.id}">Agregar</button>`;
    return `<article class="ins-card${ag ? ' off' : ''}"><div class="ins-img" data-open="${p.id}" style="cursor:pointer">${img}${badge}</div>
      <div class="ins-info"><h3 data-open="${p.id}" style="cursor:pointer" title="${esc(p.name)}">${esc(p.name)}</h3><div class="ins-cat">${esc(p.cats.join(' · '))}</div><div class="ins-price">${formatCurrency(p.price)}<small>c/u</small></div>${!ag && !consultar(p) && stockTxt(p) ? `<div class="ins-stock" style="font-size:12px;color:#6b6b6b;margin-top:2px;">Stock: <b>${stockTxt(p)}</b></div>` : ''}</div>
      <div class="ins-actions">${accion}</div></article>`;
  }
  function aplicarMensajes() {
    updateWhatsappLinks();
    document.querySelectorAll('a[data-whatsapp][data-msg]').forEach(a => { a.href = `${a.href.split('?')[0]}?text=${encodeURIComponent(a.dataset.msg)}`; });
  }
  function renderProductos() {
    const l = filtrados(), g = $('insGrid');
    g.className = 'ins-grid' + (st.vista === 'list' ? ' list' : '');
    $('viewGrid').classList.toggle('active', st.vista === 'grid');
    $('viewList').classList.toggle('active', st.vista === 'list');
    $('insTitulo').textContent = st.cat || 'Todos los insumos';
    $('insCount').textContent = st.prods.length ? `${l.length} producto${l.length === 1 ? '' : 's'}` : '';
    if (!st.prods.length) g.innerHTML = '<div class="ins-msg"><b>Estamos armando el catálogo</b>Escribinos por WhatsApp y te pasamos la lista de productos y precios.</div>';
    else if (!l.length) g.innerHTML = '<div class="ins-msg"><b>No encontramos resultados</b>Probá con otra búsqueda o categoría.</div>';
    else g.innerHTML = l.map(tarjeta).join('');
    aplicarMensajes();
  }

  /* ---------- Carrito (el de Puchia) ---------- */
  function agregar(id, qty) {
    const p = st.prods.find(x => x.id === id); if (!p) return false;
    const min = p.compra_minima || 1; qty = qty >= 1 ? qty : min;
    const cart = getCart(), key = claveLinea(p.id), linea = cart.find(i => i.key === key), total = (linea ? linea.qty : 0) + qty;
    if (total < min) { showToast(`Mínimo de compra ${min} unidades`, 'error'); return false; }
    if (p.controla_stock && total > p.stock_cantidad) { showToast(`Solo hay ${p.stock_cantidad} disponible(s) de ${p.name}`, 'error'); return false; }
    if (linea) linea.qty = total; else cart.push({ ...p, key, qty });
    saveCart(cart); updateCartCount(); renderCartSidebar();
    showToast(`✅ ${qty} × ${p.name} agregado al carrito`, 'success');
    return true;
  }


  /* ---------- Detalle de producto (mismo modal y selector de opciones/combos que la tienda) ---------- */
  function cerrarDetalle() { const m = $('productDetailModal'); if (m) m.remove(); }
  window.closeProductDetail = cerrarDetalle;
  window.stepDetailMedia = d => { const g = window._insGal; if (g && g.fotos.length > 1) irFoto((g.idx + d + g.fotos.length) % g.fotos.length); };
  function irFoto(i) {
    const g = window._insGal; if (!g) return; g.idx = i;
    const m = $('detailMainMedia'); if (m) m.src = resolveMediaUrl(g.fotos[i].url);
    document.querySelectorAll('#productDetailModal .pd-thumb').forEach((t, k) => { t.style.borderColor = k === i ? '#9b2d7d' : 'transparent'; });
  }
  window.openProductDetail = function (id) {
    const p = st.prods.find(x => x.id === id) || insumosProducts.find(x => x.id === id);
    if (!p) return showToast('Producto no encontrado', 'error');
    cerrarDetalle();
    const fotos = (p.media || []).filter(m => m.tipo !== 'video');
    const portada = fotos.find(m => m.es_portada) || fotos[0] || null;
    window._insGal = { fotos, idx: Math.max(0, fotos.indexOf(portada)) };
    const thumbs = fotos.length > 1 ? `<div style="display:flex;gap:6px;overflow-x:auto;padding:8px 0;">${fotos.map((m, i) => `<img src="${esc(resolveMediaUrl(m.url))}" class="pd-thumb" style="width:56px;height:56px;object-fit:cover;border-radius:6px;cursor:pointer;flex:0 0 auto;border:2px solid transparent;" onclick="stepDetailMedia(${i} - window._insGal.idx)">`).join('')}</div>` : '';
    const imagen = portada
      ? `<div class="pd-gallery">${fotos.length > 1 ? '<button type="button" class="pd-arrow pd-arrow-prev" aria-label="Foto anterior" onclick="stepDetailMedia(-1)">‹</button><button type="button" class="pd-arrow pd-arrow-next" aria-label="Foto siguiente" onclick="stepDetailMedia(1)">›</button>' : ''}<img id="detailMainMedia" src="${esc(resolveMediaUrl(portada.url))}" alt="${esc(p.name)}" style="width:100%;max-height:min(72vh,640px);object-fit:contain;border-radius:10px;display:block;"></div>${thumbs}`
      : `<div style="font-size:100px;text-align:center;">${p.icon || '📦'}</div>`;
    const min = p.compra_minima || 1, ag = agotado(p);
    document.body.insertAdjacentHTML('beforeend', `
      <div class="product-detail-modal" id="productDetailModal" style="display:flex">
        <div class="modal-box">
          <button class="modal-box-close" aria-label="Cerrar">✕</button>
          <div class="modal-detail-content">
            <div class="modal-image-wrapper">${imagen}</div>
            <div class="modal-content-wrapper">
              <p class="detail-price">${precioProducto(p)}</p>
              <h2 class="modal-title">${esc(p.name)}</h2>
              ${!consultar(p) && stockTxt(p) ? `<p style="margin:0 0 12px;font-size:14px;color:#6b6b6b;">Stock: <b>${stockTxt(p)}</b></p>` : ''}
              <div class="detail-quantity-wrap"><div class="detail-quantity qty-container-responsive" style="margin-bottom:16px;padding:0 0 16px;border-bottom:1px solid #eee;">
                <button class="qty-decrease qty-button-responsive">−</button><input type="number" class="qty-input qty-input-responsive" value="${min}" min="${min}"><button class="qty-increase qty-button-responsive">+</button>
              </div>${leyendaMinimoCompra(p)}</div>
              <div class="detail-description">${p.descripcion_completa || p.descripcion || '<em>Sin descripción disponible</em>'}</div>
              <button class="btn-add-cart modal-add-cart" ${ag ? 'disabled' : ''}>${ag ? 'Agotado' : etiquetaAgregar(p)}</button>
            </div>
          </div>
        </div>
      </div>`);
    const modal = $('productDetailModal'), qty = modal.querySelector('.qty-input');
    modal.querySelector('.qty-decrease').addEventListener('click', () => { qty.value = Math.max(min, (parseInt(qty.value, 10) || min) - 1); });
    modal.querySelector('.qty-increase').addEventListener('click', () => { qty.value = (parseInt(qty.value, 10) || 0) + 1; });
    modal.querySelector('.modal-box-close').addEventListener('click', cerrarDetalle);
    cerrarAlTocarFuera(modal, cerrarDetalle);
    if (p.es_combo && typeof montarSelectorCombo === 'function') montarSelectorCombo(modal, p);
    else if (p.tiene_opciones && typeof montarSelectorOpciones === 'function') montarSelectorOpciones(modal, p);
    else modal.querySelector('.modal-add-cart').addEventListener('click', () => {
      if (agregar(p.id, parseInt(qty.value, 10) || min)) cerrarDetalle();
    });
  };

  function eventos() {
    let t; $('globalSearch').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { st.q = e.target.value; renderProductos(); if (st.q) $('productos').scrollIntoView({ behavior: 'smooth' }); }, 200); });
    $('insSort').addEventListener('change', e => { st.orden = e.target.value; renderProductos(); });
    $('insStock').addEventListener('change', e => { st.soloStock = e.target.checked; renderProductos(); });
    ['Grid', 'List'].forEach(v => $('view' + v).addEventListener('click', () => { st.vista = v.toLowerCase(); localStorage.setItem('puchia_insumos_vista', st.vista); renderProductos(); }));
    $('insCovers').addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (!b) return; st.cat = b.dataset.cat; renderPortadas(); renderProductos(); $('productos').scrollIntoView({ behavior: 'smooth' }); });
    $('insGrid').addEventListener('click', e => {
      const o = e.target.closest('[data-open]'); if (o) { window.openProductDetail(Number(o.dataset.open)); return; }
      const d = e.target.closest('[data-d]');
      if (d) { const i = d.parentElement.querySelector('input'), p = st.prods.find(x => x.id === Number(d.parentElement.dataset.id)); const tope = p && p.controla_stock && p.stock_cantidad < UMBRAL_ILIMITADO ? p.stock_cantidad : Infinity;
        const nuevo = (parseInt(i.value, 10) || 1) + Number(d.dataset.d);
        if (nuevo > tope) showToast(`Solo hay ${tope} disponible(s)`, 'error');
        i.value = Math.min(tope, Math.max((p && p.compra_minima) || 1, nuevo)); return; }
      const a = e.target.closest('[data-add]'); if (a) agregar(Number(a.dataset.add), parseInt(a.parentElement.querySelector('input').value, 10));
    });
  }

  async function init() {
    eventos(); renderProductos();
    loadSettingsFromAPI().then(aplicarMensajes);
    updateLogoAndFavicon();
    await loadProductsFromAPI();
    if (productsLoadError) { $('insGrid').innerHTML = '<div class="ins-msg"><b>No pudimos cargar los productos</b>Revisá tu conexión e intentá de nuevo.</div>'; return; }
    try {
      const r = await fetch(`${API_BASE_URL}/categorias`, { cache: 'no-store' }), d = await r.json();
      (d.data || []).forEach(c => { if (c.emoji) emojisAdmin[norm(c.nombre)] = c.emoji; });
    } catch (e) { /* sin emojis del admin se usan los de la config */ }
    st.prods = insumosProducts.map(p => ({ ...p, cats: cats(p) }));
    renderPortadas(); renderProductos();
  }
  document.addEventListener('DOMContentLoaded', init);
})();
