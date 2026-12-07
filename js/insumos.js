/* INSUMOS.JS - Catálogo de venta de insumos para negocios.
   Usa los productos de la API que pertenezcan a una categoría cuyo nombre contenga "insumo"
   (se administra desde el admin como cualquier categoría). Las demás categorías de esos
   productos se usan como filtros. */
(function () {
  const state = { productos: [], cat: 'todas', q: '', orden: 'nombre', soloStock: false, vista: 'grid' };
  const esInsumo = c => /insumo/i.test(c.nombre || '');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const $ = id => document.getElementById(id);

  // Necesita opciones/combo: no se puede agregar a ciegas desde una tarjeta compacta
  const consultable = p => p.tiene_opciones || p.es_combo;
  const sinStock = p => p.controla_stock && !(p.stock_cantidad > 0) && !consultable(p);

  function cargarVistaGuardada() {
    state.vista = localStorage.getItem('puchia_insumos_vista') === 'list' ? 'list' : 'grid';
  }

  function categoriasFiltro() {
    const mapa = new Map();
    state.productos.forEach(p => (p.categorias || []).filter(c => !esInsumo(c)).forEach(c => {
      mapa.set(c.nombre, (mapa.get(c.nombre) || 0) + 1);
    }));
    return [...mapa.entries()].sort((a, b) => a[0].localeCompare(b[0], 'es'));
  }

  function renderChips() {
    const cats = categoriasFiltro();
    const box = $('insChips');
    if (!cats.length) { box.innerHTML = ''; return; }
    const chip = (valor, texto, n) => `<button class="ins-chip${state.cat === valor ? ' active' : ''}" data-cat="${esc(valor)}">${esc(texto)}<small>${n}</small></button>`;
    box.innerHTML = chip('todas', 'Todos', state.productos.length) + cats.map(([n, c]) => chip(n, n, c)).join('');
  }

  function filtrados() {
    const q = norm(state.q);
    let lista = state.productos.filter(p => {
      if (state.cat !== 'todas' && !(p.categorias || []).some(c => c.nombre === state.cat)) return false;
      if (q && !norm(p.name).includes(q) && !norm(p.descripcion).includes(q)) return false;
      if (state.soloStock && sinStock(p)) return false;
      return true;
    });
    const cmp = {
      'nombre': (a, b) => a.name.localeCompare(b.name, 'es'),
      'precio-asc': (a, b) => a.price - b.price,
      'precio-desc': (a, b) => b.price - a.price
    }[state.orden];
    return lista.sort(cmp);
  }

  function tarjeta(p) {
    const min = p.compra_minima || 1;
    const agotado = sinStock(p);
    const img = p.portada
      ? `<img src="${esc(resolveMediaUrl(p.portada))}" alt="${esc(p.name)}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{textContent:'${p.icon || '📦'}'}))">`
      : `<span>${p.icon || '📦'}</span>`;
    const badge = agotado ? '<span class="ins-badge ins-badge-off">Sin stock</span>'
      : (p.compra_minima ? `<span class="ins-badge">Mín. ${p.compra_minima} u.</span>` : '');
    let accion;
    if (consultable(p)) {
      const msg = encodeURIComponent(`Hola! Quiero consultar por "${p.name}" (insumos).`);
      accion = `<a class="ins-add ins-add-alt" data-whatsapp data-msg="${esc(decodeURIComponent(msg))}" target="_blank" href="#">Consultar</a>`;
    } else if (agotado) {
      accion = '<button class="ins-add" disabled>Agotado</button>';
    } else {
      accion = `<div class="ins-qty" data-id="${p.id}">
          <button type="button" data-d="-1" aria-label="Menos">−</button>
          <input type="number" min="${min}" value="${min}" inputmode="numeric" aria-label="Cantidad">
          <button type="button" data-d="1" aria-label="Más">+</button>
        </div>
        <button class="ins-add" data-add="${p.id}" title="Agregar al carrito">Agregar</button>`;
    }
    return `<article class="ins-card${agotado ? ' off' : ''}">
        <div class="ins-img">${img}${badge}</div>
        <div class="ins-info">
          <h3 title="${esc(p.name)}">${esc(p.name)}</h3>
          <p class="ins-desc">${esc(p.descripcion === 'Sin descripción disponible' ? '' : p.descripcion)}</p>
          <div class="ins-price">${precioProducto(p)}<small>c/u</small></div>
        </div>
        <div class="ins-actions">${accion}</div>
      </article>`;
  }

  function render() {
    const grid = $('insGrid');
    const lista = filtrados();
    grid.className = 'ins-grid' + (state.vista === 'list' ? ' ins-list' : '');
    $('viewGrid').classList.toggle('active', state.vista === 'grid');
    $('viewList').classList.toggle('active', state.vista === 'list');
    $('insCount').textContent = state.productos.length ? `${lista.length} de ${state.productos.length} productos` : '';
    if (!state.productos.length) {
      grid.innerHTML = `<div class="ins-empty"><div>📦</div><h3>Estamos armando el catálogo de insumos</h3>
        <p>Mientras tanto, escribinos y te pasamos la lista de productos y precios por volumen.</p>
        <a class="ins-btn ins-btn-purple" data-whatsapp data-msg="Hola! Quiero la lista de insumos para mi negocio." target="_blank" href="#">Pedir lista por WhatsApp</a></div>`;
    } else if (!lista.length) {
      grid.innerHTML = '<div class="ins-empty"><div>🔎</div><h3>No encontramos resultados</h3><p>Probá con otra búsqueda o quitá los filtros.</p></div>';
    } else {
      grid.innerHTML = lista.map(tarjeta).join('');
    }
    updateWhatsappLinks();
    aplicarMensajes();
  }

  // Los links de WhatsApp pueden traer un mensaje precargado (data-msg)
  function aplicarMensajes() {
    document.querySelectorAll('a[data-whatsapp][data-msg]').forEach(a => {
      const base = a.href.split('?')[0];
      a.href = `${base}?text=${encodeURIComponent(a.dataset.msg)}`;
    });
  }

  function agregar(id, qty) {
    const p = state.productos.find(x => x.id === id);
    if (!p) return;
    const min = p.compra_minima || 1;
    if (!(qty >= 1)) qty = min;
    if (p.controla_stock && qty > p.stock_cantidad) { showToast(`Solo hay ${p.stock_cantidad} disponible(s) de ${p.name}`, 'error'); return; }
    const cart = getCart();
    const key = claveLinea(p.id);
    const linea = cart.find(i => i.key === key);
    const total = (linea ? linea.qty : 0) + qty;
    if (p.controla_stock && total > p.stock_cantidad) { showToast(`Ya tenés ${linea ? linea.qty : 0} en el carrito: no hay más stock`, 'error'); return; }
    if (total < min) { showToast(`Mínimo de compra ${min} unidades`, 'error'); return; }
    if (linea) linea.qty = total; else cart.push({ ...p, key, qty });
    saveCart(cart);
    updateCartCount();
    renderCartSidebar();
    showToast(`✅ ${qty} × ${p.name} agregado al carrito`, 'success');
  }

  function eventos() {
    let t;
    $('insSearch').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { state.q = e.target.value; render(); }, 150); });
    $('insSort').addEventListener('change', e => { state.orden = e.target.value; render(); });
    $('insStock').addEventListener('change', e => { state.soloStock = e.target.checked; render(); });
    $('viewGrid').addEventListener('click', () => { state.vista = 'grid'; localStorage.setItem('puchia_insumos_vista', 'grid'); render(); });
    $('viewList').addEventListener('click', () => { state.vista = 'list'; localStorage.setItem('puchia_insumos_vista', 'list'); render(); });
    $('insChips').addEventListener('click', e => {
      const b = e.target.closest('[data-cat]');
      if (!b) return;
      state.cat = b.dataset.cat; renderChips(); render();
    });
    $('insGrid').addEventListener('click', e => {
      const d = e.target.closest('[data-d]');
      if (d) {
        const input = d.parentElement.querySelector('input');
        const p = state.productos.find(x => x.id === Number(d.parentElement.dataset.id));
        const min = (p && p.compra_minima) || 1;
        input.value = Math.max(min, (parseInt(input.value, 10) || min) + Number(d.dataset.d));
        return;
      }
      const a = e.target.closest('[data-add]');
      if (a) {
        const input = a.parentElement.querySelector('input');
        agregar(Number(a.dataset.add), parseInt(input.value, 10));
      }
    });
  }

  async function init() {
    cargarVistaGuardada();
    eventos();
    render();
    loadSettingsFromAPI().then(updateWhatsappLinks).then(aplicarMensajes);
    if (typeof updateLogoAndFavicon === 'function') updateLogoAndFavicon();
    await loadProductsFromAPI();
    state.productos = allProducts.concat(promoProducts).filter(p => (p.categorias || []).some(esInsumo));
    if (productsLoadError) $('insGrid').innerHTML = '<div class="ins-empty"><div>⚠️</div><h3>No pudimos cargar el catálogo</h3><p>Revisá tu conexión e intentá de nuevo.</p></div>';
    else { renderChips(); render(); }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
