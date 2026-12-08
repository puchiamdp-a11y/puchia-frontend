// Ícono de carrito simple (línea) para los botones "Agregar al Carrito"
window.ICONO_CARRITO = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-4px;margin-left:8px"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2.5 3.5h2.7l2.2 11.2a1.5 1.5 0 0 0 1.5 1.2h8.2a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6.1"/></svg>';

/* ═════════════════════════════════════════════════════════════════
   COMMON.JS - Funciones Compartidas Globales
   ═════════════════════════════════════════════════════════════════ */

// API Base URL - Constante Global
window.API_BASE_URL = 'https://puchia-backend-production.up.railway.app/api/v1';

// Las categorías marcadas "Zona Insumos" en el admin pertenecen a insumos.html y no se muestran en la tienda Puchia
window.esCategoriaInsumos = cat => !!(cat && cat.es_insumos === true);
window.esProductoInsumos = p => !!(p && (p.categorias || []).some(window.esCategoriaInsumos));

function getSettings() {
    const defaults = {
        logo: 'P',
        logoText: 'Puchia',
        announceText: 'Envío gratis en compras mayores a $2.000 🎉',
        announceBgColor: '#bd0cd4',
        announceTextColor: '#ffffff',
        announceScrollSpeed: 50,
        whatsappNumber: '5492235847353',
    };
    const saved = localStorage.getItem('puchia_settings');
    return saved ? { ...defaults, ...JSON.parse(saved) } : defaults;
}

async function loadSettingsFromAPI() {
    try {
        const response = await fetch(`${API_BASE_URL}/settings`);
        if (!response.ok) throw new Error(`API Error: ${response.status}`);
        const data = await response.json();

        if (data.success && data.data) {
            const settings = {
                logo: 'P',
                logoText: data.data.logo_text || 'Puchia',
                announceText: data.data.announcement_text || 'Envío gratis en compras mayores a $2.000 🎉',
                announceBgColor: data.data.announcement_bg_color || '#bd0cd4',
                announceTextColor: data.data.announcement_text_color || '#ffffff',
                announceScrollSpeed: data.data.announcement_scroll_speed || 50,
                whatsappNumber: data.data.whatsapp_number || '5492235847353'
            };
            saveSettings(settings);
            return settings;
        }
    } catch (error) {
        console.warn('No se pudieron cargar settings de API, usando valores locales:', error);
    }
    return getSettings();
}

function saveSettings(settings) {
    localStorage.setItem('puchia_settings', JSON.stringify(settings));
}

function updateWhatsappLinks() {
    const whatsappNumber = getSettings().whatsappNumber || '5492235847353';
    document.querySelectorAll('a[data-whatsapp]').forEach(link => {
        link.href = `https://wa.me/${whatsappNumber}`;
    });
}

async function updateLogoAndFavicon() {
    try {
        const response = await fetch(`${API_BASE_URL}/home-branding`);
        if (!response.ok) return;
        const data = await response.json();

        if (!data.success || !data.data) return;

        // Actualizar logo (header y footer)
        if (data.data.logo_url) {
            const logos = document.querySelectorAll('.logo, .footer-logo');
            logos.forEach(logo => {
                logo.style.backgroundImage = `url('${data.data.logo_url}')`;
            });
        }

        // Actualizar favicon
        if (data.data.favicon_url) {
            let faviconLink = document.querySelector("link[rel='icon']");
            if (!faviconLink) {
                faviconLink = document.createElement('link');
                faviconLink.rel = 'icon';
                faviconLink.type = 'image/png';
                document.head.appendChild(faviconLink);
            }
            faviconLink.href = data.data.favicon_url;
        }
    } catch (error) {
        console.warn('No se pudo cargar logo/favicon:', error);
    }
}

function showToast(message, type = 'info', duration = 3000) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    if (type === 'error') toast.style.background = '#e74c3c';
    if (type === 'success') toast.style.background = '#27ae60';
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), duration);
}

/**
 * 🎨 Modal Elegante Puchia - Reemplaza alert()
 * @param {string} titulo - Título del modal
 * @param {string} mensaje - Mensaje a mostrar
 * @param {array} botones - [{texto: "...", clase: "primary|secondary", callback: () => {}}]
 */
function showPuchiaModal(titulo, mensaje, botones = []) {
    // Remover modal anterior si existe
    const modalAnterior = document.getElementById('puchiaModal');
    if (modalAnterior) modalAnterior.remove();

    const modalId = 'puchiaModal';
    const botonesHTML = botones.map((btn, idx) => `
        <button
            class="modal-btn ${btn.clase || 'secondary'} modal-button-responsive"
            onclick="document.getElementById('${modalId}')?.remove(); ${btn.callback || ''}"
        >
            ${btn.texto}
        </button>
    `).join('');

    const modalHTML = `
        <div id="${modalId}" style="
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.6);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 9999;
            animation: fadeIn 0.3s ease;
        ">
            <div style="
                background: white;
                border-radius: 16px;
                box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
                max-width: 500px;
                width: 90%;
                padding: 32px;
                text-align: center;
                animation: slideUp 0.3s ease;
            ">
                <h2 class="modal-header-responsive">
                    ${titulo}
                </h2>
                <p style="color: #555; font-size: 16px; line-height: 1.6; margin: 0 0 28px;">
                    ${mensaje}
                </p>
                <div style="display: flex; gap: 12px; justify-content: center;">
                    ${botonesHTML}
                </div>
            </div>
            <style>
                @keyframes fadeIn {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }
                @keyframes slideUp {
                    from { transform: translateY(30px); opacity: 0; }
                    to { transform: translateY(0); opacity: 1; }
                }
                .modal-btn.primary {
                    background: #9b2d7d;
                    color: white;
                }
                .modal-btn.primary:hover {
                    background: #7a2062;
                    transform: scale(1.05);
                }
                .modal-btn.secondary {
                    background: #f0f0f0;
                    color: #333;
                    border: 1px solid #ddd;
                }
                .modal-btn.secondary:hover {
                    background: #e8e8e8;
                    transform: scale(1.05);
                }
                .modal-btn:active {
                    transform: scale(0.98);
                }
            </style>
        </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHTML);

    // Cerrar al clickear fuera del modal
    const backdrop = document.getElementById(modalId);
    backdrop?.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.remove();
    });
}

async function apiGet(endpoint) {
    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            method: 'GET',
            headers: { 'Content-Type': 'application/json' }
        });
        if (!response.ok) throw new Error(`API Error: ${response.status}`);
        return await response.json();
    } catch (error) {
        console.error('API Error:', error);
        throw error;
    }
}

async function apiPost(endpoint, data) {
    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        if (!response.ok) throw new Error(`API Error: ${response.status}`);
        return await response.json();
    } catch (error) {
        console.error('API Error:', error);
        throw error;
    }
}

// Cada línea del carrito es producto + opción (key). Los carritos viejos, sin key, son líneas sin opción.
const claveLinea = (productoId, opcionId) => opcionId ? `${productoId}:${opcionId}` : String(productoId);

function getCart() {
    const saved = localStorage.getItem('puchia_cart');
    let cart;
    try { cart = saved ? JSON.parse(saved) : []; } catch { cart = []; }
    if (!Array.isArray(cart)) return [];
    cart.forEach(item => { if (!item.key) item.key = claveLinea(item.id, item.opcion_id); });
    return cart;
}

function saveCart(cart) {
    localStorage.setItem('puchia_cart', JSON.stringify(cart));
}

// Mínimo de compra de un producto simple: cuenta lo que ya hay en el carrito más lo que se quiere agregar
function errorMinimoCompra(product, cantidad) {
    const minimo = product && product.compra_minima;
    if (!minimo) return '';
    const yaEnCarrito = getCart().filter(l => l.id === product.id).reduce((s, l) => s + l.qty, 0);
    if (yaEnCarrito + cantidad >= minimo) return '';
    return `Mínimo de compra ${minimo} unidades`;
}

// Leyenda chiquita debajo del selector de cantidad (vacía si el producto no tiene mínimo)
function leyendaMinimoCompra(product) {
    const minimo = product && product.compra_minima;
    if (!minimo) return '';
    return `<div class="minimo-compra-leyenda" style="font-size: 12px; color: #777; margin-top: 6px;">El mínimo de compra es de ${minimo} unidades</div>`;
}

// Cierra el modal de producto al tocar fuera de la caja. Solo cuenta si el clic empieza y termina fuera,
// así arrastrar desde adentro hacia afuera (por ejemplo para seleccionar texto) no lo cierra.
function cerrarAlTocarFuera(modal, cerrar) {
    let empezoAfuera = false;
    modal.addEventListener('mousedown', e => { empezoAfuera = !e.target.closest('.modal-box'); });
    modal.addEventListener('click', e => {
        if (empezoAfuera && !e.target.closest('.modal-box')) cerrar();
    });
}

function getOrders() {
    const saved = localStorage.getItem('puchia_orders');
    return saved ? JSON.parse(saved) : [];
}

function saveOrders(orders) {
    localStorage.setItem('puchia_orders', JSON.stringify(orders));
}

function getAdminToken() {
    return localStorage.getItem('puchia_admin_token');
}

function saveAdminToken(token) {
    localStorage.setItem('puchia_admin_token', token);
}

function clearAdminToken() {
    localStorage.removeItem('puchia_admin_token');
}

function formatCurrency(amount) {
    if (!amount || isNaN(amount)) return '$0.00';
    return '$' + parseFloat(amount).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('es-AR');
}

function generateId(prefix = 'ORD') {
    return prefix + '-' + Date.now();
}

/**
 * ➕ Agregar producto al carrito forzadamente (último disponible)
 */
function addToCartForced(productId) {
    const allProds = [...(allProducts || []), ...(promoProducts || []), ...(typeof insumosProducts !== 'undefined' ? insumosProducts : [])];
    const product = allProds.find(p => p.id === productId);
    if (!product) {
        showToast('Producto no encontrado', 'error');
        return;
    }
    if (product.tiene_opciones || product.es_combo) { abrirDetalleParaOpciones(product); return; }

    let cart = getCart();
    const existingItem = cart.find(item => item.key === claveLinea(product.id));

    if (existingItem) {
        existingItem.qty++;
    } else {
        cart.push({ ...product, key: claveLinea(product.id), qty: 1 });
    }

    saveCart(cart);
    updateCartCount();
    renderCartSidebar();
    showToast(`✅ ${product.name} agregado al carrito`, 'success');
}

// Un producto con opciones no se agrega "a ciegas": hay que elegir cuántas de cada una
function abrirDetalleParaOpciones(product) {
    showToast(product.es_combo ? `Armá tu ${product.name}` : `Elegí las opciones de ${product.name}`, 'info');
    if (typeof window.openProductDetail === 'function') window.openProductDetail(product.id);
}

// Texto del botón de las tarjetas y precio ("Desde $X" cuando las opciones tienen precios distintos)
function etiquetaAgregar(product) {
    return product && product.es_combo ? 'Armar combo' : product && product.tiene_opciones ? 'Elegir opciones' : `Agregar al Carrito${window.ICONO_CARRITO || ''}`;
}

function precioProducto(product) {
    const lista = (product.opciones || []).filter(o => o.disponibles > 0);
    if (!product.tiene_opciones || lista.length === 0) return formatCurrency(product.price);
    const precios = lista.map(o => (o.precio === null || o.precio === undefined ? product.price : o.precio));
    const min = Math.min(...precios);
    return Math.max(...precios) > min ? `Desde ${formatCurrency(min)}` : formatCurrency(min);
}

function addToCart(product) {
    if (product && (product.tiene_opciones || product.es_combo)) {
        abrirDetalleParaOpciones(product);
        return null;
    }
    // Validar stock disponible
    if (!product.stock_cantidad || product.stock_cantidad <= 0) {
        showPuchiaModal(
            '⚠️ Producto Agotado',
            `Lamentablemente <strong>${product.name}</strong> no tiene stock disponible en este momento.`,
            [
                { texto: 'Cerrar', clase: 'secondary', callback: '' }
            ]
        );
        return null;
    }

    let cart = getCart();
    const key = claveLinea(product.id);
    const existingItem = cart.find(item => item.key === key);

    // Validar que no se agregue más cantidad que stock disponible
    const cantidadActual = existingItem ? existingItem.qty : 0;
    if (cantidadActual + 1 > product.stock_cantidad) {
        showPuchiaModal(
            '⚠️ Stock Limitado',
            `Ya tenés ${cantidadActual} en el carrito y no hay más stock disponible de <strong>${product.name}</strong>.`,
            [
                { texto: 'Entendido', clase: 'secondary', callback: '' }
            ]
        );
        return cart;
    }

    if (existingItem) {
        existingItem.qty++;
    } else {
        cart.push({ ...product, key, qty: 1 });
    }

    saveCart(cart);
    updateCartCount();
    renderCartSidebar();
    return cart;
}

/** Agrega un combo armado al carrito: cada combo armado es su propia línea (detalle = [{ componente_id, producto, cantidad, selecciones? }]). */
function addComboToCart(product, detalle, texto) {
    const cart = getCart();
    const key = `combo:${product.id}:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    cart.push({ ...product, key, qty: 1, price: product.price, combo_detalle: detalle, opcion_nombre: texto });
    saveCart(cart);
    updateCartCount();
    renderCartSidebar();
}

/** Agrega al carrito una línea de un producto con opciones (opcion = { id, nombre, precio, disponibles }). */
function addOpcionToCart(product, opcion, cantidad) {
    const cart = getCart();
    const key = claveLinea(product.id, opcion.id);
    const precio = opcion.precio === null || opcion.precio === undefined ? product.price : opcion.precio;
    const existente = cart.find(i => i.key === key);
    if (existente) {
        existente.qty += cantidad;
        existente.price = precio;
        existente.tope = opcion.disponibles;
    } else {
        cart.push({ ...product, key, qty: cantidad, price: precio, opcion_id: opcion.id, opcion_nombre: opcion.nombre, tope: opcion.disponibles });
    }
    saveCart(cart);
    updateCartCount();
    renderCartSidebar();
}

function removeFromCart(key) {
    let cart = getCart();
    cart = cart.filter(item => item.key !== String(key));
    saveCart(cart);
    updateCartCount();
    renderCartSidebar();
    return cart;
}

function topeDeLinea(item) {
    // Líneas con opción: lo que quedaba al agregarlas; el servidor vuelve a validar (incluidos insumos compartidos) al confirmar
    const tope = item.opcion_id ? Number(item.tope) : Number(item.stock_cantidad);
    return tope > 0 && tope < 10000 ? tope : Infinity;
}

function updateCartQty(key, qty) {
    let cart = getCart();
    const item = cart.find(item => item.key === String(key));
    if (item) {
        let nueva = Math.max(1, parseInt(qty) || 1);
        const tope = topeDeLinea(item);
        if (nueva > tope) {
            nueva = tope;
            showToast(`Solo hay ${tope} disponible(s) de ${item.name}`, 'error');
        }
        item.qty = nueva;
        saveCart(cart);
        updateCartCount();
        renderCartSidebar();
    }
    return cart;
}

function updateCartCount() {
    const cart = getCart();
    const count = cart.reduce((sum, item) => sum + item.qty, 0);
    const elements = document.querySelectorAll('#cartCount');
    elements.forEach(el => el.textContent = count);
}

function getCartTotal() {
    const cart = getCart();
    return cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
}

function clearCart() {
    localStorage.removeItem('puchia_cart');
    updateCartCount();
    renderCartSidebar();
}

function toggleCart(event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    const sidebar = document.getElementById('cartSidebar');
    const overlay = document.getElementById('cartOverlay');
    if (sidebar && overlay) {
        sidebar.classList.toggle('open');
        overlay.classList.toggle('open');
        renderCartSidebar();
    }
}

function closeCart() {
    const sidebar = document.getElementById('cartSidebar');
    const overlay = document.getElementById('cartOverlay');
    if (sidebar) sidebar.classList.remove('open');
    if (overlay) overlay.classList.remove('open');
}

function renderCartSidebar() {
    const cart = getCart();
    const container = document.getElementById('cartItemsContainer');
    const checkoutBtn = document.getElementById('checkoutBtn');
    const totalElement = document.getElementById('cartTotal');
    
    if (!container) return;
    
    if (cart.length === 0) {
        container.innerHTML = '<div class="empty-cart"><p>Tu carrito está vacío</p></div>';
        if (checkoutBtn) checkoutBtn.disabled = true;
    } else {
        if (checkoutBtn) checkoutBtn.disabled = false;
        const html = cart.map(item => `
            <div class="cart-item">
                <div class="cart-item-icon">${item.icon || '🎁'}</div>
                <div class="cart-item-info">
                    <div class="cart-item-name" style="cursor: pointer; color: #9b2d7d; font-weight: 600;" onclick="openProductFromCart(${item.id})">${item.name}</div>
                    ${item.opcion_nombre ? `<div class="cart-item-option" style="font-size:13px;color:#666;">${String(item.opcion_nombre).replace(/</g, '&lt;')}</div>` : ''}
                    <div class="cart-item-price">${formatCurrency(item.price)}</div>
                    <div class="cart-item-qty">
                        <button class="qty-btn" onclick="changeQty('${item.key}', -1)">−</button>
                        <span style="min-width: 30px; text-align: center; font-weight: 600;">${item.qty}</span>
                        <button class="qty-btn" onclick="changeQty('${item.key}', 1)">+</button>
                        <button class="remove-item" onclick="removeItem('${item.key}')">🗑️</button>
                    </div>
                </div>
            </div>
        `).join('');
        container.innerHTML = html;
    }
    
    if (totalElement) {
        totalElement.textContent = formatCurrency(getCartTotal());
    }
}

function changeQty(key, delta) {
    let cart = getCart();
    const item = cart.find(i => i.key === String(key));
    if (item && item.combo_detalle && delta > 0 && typeof consultarDisponibilidad === 'function') {
        // Otro combo igual: se consulta si alcanza con lo que ya hay en el resto del carrito
        const resto = carritoParaServidor(cart.filter(l => l.key !== item.key).concat([{ ...item, qty: item.qty }]));
        consultarDisponibilidad(item.id, resto).then(info => {
            if (info && info.disponibles < 1) { showToast(`No hay stock para otro "${item.name}" igual`, 'error'); return; }
            aplicarCambioQty(item.key, delta);
        }).catch(() => aplicarCambioQty(item.key, delta));
        return;
    }
    aplicarCambioQty(key, delta);
}

function aplicarCambioQty(key, delta) {
    let cart = getCart();
    const item = cart.find(i => i.key === String(key));
    if (item) {
        const tope = topeDeLinea(item);
        if (delta > 0 && item.qty + delta > tope) {
            showToast(`Solo hay ${tope} disponible(s) de ${item.name}`, 'error');
            return;
        }
        item.qty += delta;
        if (item.qty < 1) item.qty = 1;
        saveCart(cart);
        updateCartCount();
        renderCartSidebar();
    }
}

function removeItem(key) {
    removeFromCart(key);
    showToast('Producto removido del carrito');
}

function openProductFromCart(productId) {
    closeCart();
    // Buscar el producto en los datos disponibles
    const product = allProducts?.find(p => p.id === productId) || promoProducts?.find(p => p.id === productId) || (typeof insumosProducts !== 'undefined' && insumosProducts.find(p => p.id === productId));
    if (product && window.openProductDetail) {
        window.openProductDetail(productId);
    } else {
        showToast('Producto no encontrado', 'error');
    }
}

function goToCheckout() {
    const cart = getCart();
    if (cart.length === 0) {
        showToast('Agrega productos al carrito primero');
        return;
    }
    const checkoutModal = document.getElementById('checkoutModal');
    if (checkoutModal) {
        closeCart();
        checkoutModal.classList.add('active');
        prefillCheckoutFromUser();
    } else {
        localStorage.setItem('openCheckout', 'true');
        window.location.href = 'proceso-compra.html';
    }
}

function getLoggedCliente() {
    const saved = localStorage.getItem('puchia_cliente_user');
    if (!saved) return null;
    try { return JSON.parse(saved); } catch { return null; }
}

function prefillCheckoutFromUser() {
    const user = getLoggedCliente();
    if (!user) return;

    const fields = {
        checkoutName:     user.nombre,
        checkoutEmail:    user.email,
        checkoutPhone:    user.whatsapp || user.telefono,
        checkoutDNI:      user.dni,
        checkoutAddress:  user.direccion,
        checkoutProvince: user.provincia || user.ciudad,
    };

    Object.entries(fields).forEach(([id, value]) => {
        const el = document.getElementById(id);
        if (el && value) el.value = value;
    });

    // Banner indicando que los datos fueron pre-cargados
    const form = document.getElementById('checkoutForm');
    if (form && !document.getElementById('prefillBanner')) {
        const banner = document.createElement('div');
        banner.id = 'prefillBanner';
        banner.className = 'banner-prefill-responsive';
        banner.innerHTML = `✓ Hola <strong>${user.nombre || ''}</strong>, pre-cargamos tus datos. Podés editarlos si necesitás.`;
        form.insertBefore(banner, form.firstChild);
    }
}

function injectCartSidebar() {
    if (document.getElementById('cartSidebar')) return;
    
    const sidebarHTML = `
        <div class="cart-overlay" id="cartOverlay" onclick="closeCart()"></div>
        <div class="cart-sidebar" id="cartSidebar">
            <div class="cart-header">
                <h2>Tu Carrito</h2>
                <button class="close-cart" onclick="closeCart()">✕</button>
            </div>
            <div class="cart-items" id="cartItemsContainer">
                <div class="empty-cart" id="emptyCartMessage">
                    <p>Tu carrito está vacío</p>
                </div>
            </div>
            <div class="cart-footer">
                <div class="cart-total">
                    <span>Total:</span>
                    <span id="cartTotal">$0</span>
                </div>
                <button class="checkout-btn" onclick="goToCheckout()" id="checkoutBtn" disabled>
                    Ir a Checkout
                </button>
            </div>
        </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', sidebarHTML);
}

function isAdminLoggedIn() {
    return !!getAdminToken();
}

function adminLogout() {
    clearAdminToken();
    window.location.href = '/admin/login.html';
}

window.addEventListener('load', () => {
    // No inyectar carrito en páginas públicas como seguimiento
    if (!window.location.pathname.includes('seguimiento.html')) {
        injectCartSidebar();
        updateCartCount();
        renderCartSidebar();
    }
});

window.addEventListener('storage', (e) => {
    if (e.key === 'puchia_cart') {
        updateCartCount();
        renderCartSidebar();
    }
});

/* ═════════════════════════════════════════════════════════════════
   HAMBURGER MENU - Mobile Navigation
   ═════════════════════════════════════════════════════════════════ */

document.addEventListener('DOMContentLoaded', () => {
    const hamburgerBtn = document.getElementById('hamburgerBtn');
    const mobileNav = document.getElementById('mobileNav');
    const navLinks = document.querySelectorAll('.mobile-nav-sidebar a');

    if (!hamburgerBtn || !mobileNav) return;

    // Close mobile nav on page load
    mobileNav.classList.remove('open');

    hamburgerBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        mobileNav.classList.toggle('open');
    });

    mobileNav.addEventListener('click', (e) => {
        if (e.target === mobileNav) {
            mobileNav.classList.remove('open');
        }
    });

    navLinks.forEach(link => {
        link.addEventListener('click', () => {
            mobileNav.classList.remove('open');
        });
    });

    document.addEventListener('click', (e) => {
        if (!hamburgerBtn.contains(e.target) && !mobileNav.contains(e.target)) {
            mobileNav.classList.remove('open');
        }
    });

    // Close menu on window resize
    window.addEventListener('resize', () => {
        if (window.innerWidth > 768) {
            mobileNav.classList.remove('open');
        }
    });
});

// ═══════════════════════════════════════════════════════════════
// Función para animar números en la sección de estadísticas
// ═══════════════════════════════════════════════════════════════
function animateStats() {
    const statNumbers = document.querySelectorAll('.stat-number');

    statNumbers.forEach(stat => {
        const target = parseInt(stat.getAttribute('data-target'));
        const suffix = stat.textContent.replace(/[0-9]/g, '');
        let current = 0;

        const increment = Math.ceil(target / 30);
        const timer = setInterval(() => {
            current += increment;
            if (current >= target) {
                current = target;
                clearInterval(timer);
            }
            stat.textContent = current + suffix;
        }, 50);
    });
}

// Función global para mostrar cartel de error de CMS
function showCMSErrorPage(message = 'No pudimos cargar correctamente el sitio') {
  // Si existe un loader screen (index.html), úsalo
  const loadingScreen = document.getElementById('cms-loading-screen');
  if (loadingScreen) {
    loadingScreen.innerHTML = `
      <div style="text-align: center; color: white; max-width: 500px; padding: 40px;">
        <div style="font-size: 60px; margin-bottom: 20px;">⚠️</div>
        <h2 style="margin: 0 0 15px 0; font-size: 24px;">Página en Mantenimiento</h2>
        <p style="margin: 0 0 20px 0; font-size: 16px; line-height: 1.6;">
          ${message}. Estamos trabajando para resolverlo lo antes posible.
        </p>
        <p style="margin: 0; font-size: 14px; opacity: 0.9;">Disculpas por las molestias 🙏</p>
      </div>
    `;
    loadingScreen.classList.remove('hidden');
  } else {
    // Si no hay loader screen (otras páginas), crear uno
    const errorScreen = document.createElement('div');
    errorScreen.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: linear-gradient(135deg, #7b2d8e, #9d4cb8);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 9999;
    `;
    errorScreen.innerHTML = `
      <div style="text-align: center; color: white; max-width: 500px; padding: 40px;">
        <div style="font-size: 60px; margin-bottom: 20px;">⚠️</div>
        <h2 style="margin: 0 0 15px 0; font-size: 24px;">Página en Mantenimiento</h2>
        <p style="margin: 0 0 20px 0; font-size: 16px; line-height: 1.6;">
          ${message}. Estamos trabajando para resolverlo lo antes posible.
        </p>
        <p style="margin: 0; font-size: 14px; opacity: 0.9;">Disculpas por las molestias 🙏</p>
      </div>
    `;
    document.body.appendChild(errorScreen);
  }
}

// Flechas del teclado para pasar de foto en el detalle del producto (si el modal está abierto)
document.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  if (!document.getElementById('productDetailModal')) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) return;
  const dir = e.key === 'ArrowRight' ? 1 : -1;
  if (typeof stepDetailMedia === 'function' && window._currentDetailMedia) stepDetailMedia(dir);
  else if (typeof homeGalleryStep === 'function') homeGalleryStep(dir);
});
