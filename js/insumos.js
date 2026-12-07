/* INSUMOS.JS - Puchia Insumos.
   Productos: los de la API con una categoría "Insumos - X" (products-data.js los separa en insumosProducts).
   Portadas: una por categoría (diseño en insumos-categorias.js). Usa el carrito de Puchia. */
(function () {
  const esInsumosCat = n => window.esCategoriaInsumos(n);
  const limpiar = n => String(n).replace(/^insumos\s*[-–:·]\s*/i, '').trim();
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = id => document.getElementById(id);
  const st = { prods: [], cat: '', q: '', orden: 'nombre', soloStock: false, vista: localStorage.getItem('puchia_insumos_vista') === 'list' ? 'list' : 'grid' };

  const cats = p => (p.categorias || []).filter(c => esInsumosCat(c.nombre)).map(c => limpiar(c.nombre));
  const consultar = p => p.tiene_opciones || p.es_combo;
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
      const art = c.imagen ? `<img src="${esc(c.imagen)}" alt="${esc(n)}" loading="lazy">` : `<span>${c.emoji || '📦'}</span>`;
      return `<button class="ins-cover forma-${esc(c.forma || 'circulo')}${st.cat === n ? ' active' : ''}" data-cat="${esc(n)}"><span class="ins-cover-art">${art}</span><span class="ins-cover-name">${esc(n)}</span><span class="ins-cover-n">${cant} productos</span></button>`;
    };
    $('insCovers').innerHTML = nombres.length
      ? `<button class="ins-cover todos forma-circulo${st.cat ? '' : ' active'}" data-cat=""><span class="ins-cover-art">TODO</span><span class="ins-cover-name">Ver todo</span><span class="ins-cover-n">${st.prods.length} productos</span></button>` + nombres.map(tarjeta).join('')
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
      ? `<a class="ins-add ins-add-alt" data-whatsapp data-msg="Hola! Quiero consultar por &quot;${esc(p.name)}&quot; (insumos)." target="_blank" href="#">Consultar</a>`
      : ag ? '<button class="ins-add" disabled>Agotado</button>'
      : `<div class="ins-qty" data-id="${p.id}"><button type="button" data-d="-1" aria-label="Menos">−</button><input type="number" min="${min}" value="${min}" inputmode="numeric" aria-label="Cantidad"><button type="button" data-d="1" aria-label="Más">+</button></div><button class="ins-add" data-add="${p.id}">Agregar</button>`;
    return `<article class="ins-card${ag ? ' off' : ''}"><div class="ins-img">${img}${badge}</div>
      <div class="ins-info"><h3 title="${esc(p.name)}">${esc(p.name)}</h3><div class="ins-cat">${esc(p.cats.join(' · '))}</div><div class="ins-price">${formatCurrency(p.price)}<small>c/u</small></div></div>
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
    const p = st.prods.find(x => x.id === id); if (!p) return;
    const min = p.compra_minima || 1; qty = qty >= 1 ? qty : min;
    const cart = getCart(), key = claveLinea(p.id), linea = cart.find(i => i.key === key), total = (linea ? linea.qty : 0) + qty;
    if (total < min) return showToast(`Mínimo de compra ${min} unidades`, 'error');
    if (p.controla_stock && total > p.stock_cantidad) return showToast(`Solo hay ${p.stock_cantidad} disponible(s) de ${p.name}`, 'error');
    if (linea) linea.qty = total; else cart.push({ ...p, key, qty });
    saveCart(cart); updateCartCount(); renderCartSidebar();
    showToast(`✅ ${qty} × ${p.name} agregado al carrito`, 'success');
  }

  function eventos() {
    let t; $('globalSearch').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { st.q = e.target.value; renderProductos(); if (st.q) $('productos').scrollIntoView({ behavior: 'smooth' }); }, 200); });
    $('insSort').addEventListener('change', e => { st.orden = e.target.value; renderProductos(); });
    $('insStock').addEventListener('change', e => { st.soloStock = e.target.checked; renderProductos(); });
    ['Grid', 'List'].forEach(v => $('view' + v).addEventListener('click', () => { st.vista = v.toLowerCase(); localStorage.setItem('puchia_insumos_vista', st.vista); renderProductos(); }));
    $('insCovers').addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (!b) return; st.cat = b.dataset.cat; renderPortadas(); renderProductos(); $('productos').scrollIntoView({ behavior: 'smooth' }); });
    $('insGrid').addEventListener('click', e => {
      const d = e.target.closest('[data-d]');
      if (d) { const i = d.parentElement.querySelector('input'), p = st.prods.find(x => x.id === Number(d.parentElement.dataset.id)); i.value = Math.max((p && p.compra_minima) || 1, (parseInt(i.value, 10) || 1) + Number(d.dataset.d)); return; }
      const a = e.target.closest('[data-add]'); if (a) agregar(Number(a.dataset.add), parseInt(a.parentElement.querySelector('input').value, 10));
    });
  }

  async function init() {
    eventos(); renderProductos();
    loadSettingsFromAPI().then(aplicarMensajes);
    updateLogoAndFavicon();
    await loadProductsFromAPI();
    if (productsLoadError) { $('insGrid').innerHTML = '<div class="ins-msg"><b>No pudimos cargar los productos</b>Revisá tu conexión e intentá de nuevo.</div>'; return; }
    st.prods = insumosProducts.map(p => ({ ...p, cats: cats(p) }));
    renderPortadas(); renderProductos();
  }
  document.addEventListener('DOMContentLoaded', init);
})();
