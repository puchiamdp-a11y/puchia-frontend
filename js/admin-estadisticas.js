/* ADMIN-ESTADISTICAS.JS - Estadísticas de pedidos (solo lectura)
   Datos: GET /admin/estadisticas/pedidos  y  /admin/estadisticas/productos/:id/por-mes
   Cuenta los pedidos ENTREGADOS por su fecha de pedido. Mide lo VENDIDO (suma de totales de pedidos), no lo cobrado:
   el dinero cobrado está en Caja. Reutiliza formatearMonto / cajaEscape de admin-caja.js y Chart.js (ya cargado).

   Filtros: por fechas exactas, o por año + meses elegidos. Las tarjetas, gráficos y tablas usan siempre el mismo filtro.
   "Ventas" de un producto = en cuántos pedidos aparece (30 vasos en un pedido = 1 venta). Las unidades se muestran aparte.
   Las tablas muestran los 10 primeros; al tocar el título de una columna el servidor vuelve a buscar los 10 primeros según esa columna. */

let estGraficos = [];
const enteros = { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } };

const EST_MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
// Filtro aplicado: lo que se ve en pantalla siempre corresponde a esto (aunque después se toquen los campos sin apretar "Ver")
let estFiltro = { modo: 'todo', desde: '', hasta: '', anio: null, meses: [] };
let estOrdProd = { col: 'ventas', dir: 'desc' };
let estOrdCli = { col: 'gasto', dir: 'desc' };
let estOrdMes = { col: 'mes', dir: 'asc' };
let estDatos = null;

function estToken() { return localStorage.getItem('puchia_admin_token'); }

async function estPedir(ruta) {
  const r = await fetch(`${API_BASE_URL}${ruta}`, { headers: { 'Authorization': `Bearer ${estToken()}` } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'No se pudieron cargar las estadísticas');
  return d.data;
}

const estMes = (m) => { const [a, n] = m.split('-'); return `${['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'][+n - 1]} ${a}`; };
const estNum = (n) => Number(n || 0).toLocaleString('es-AR');
const estFechaCorta = (iso) => iso ? iso.split('-').reverse().join('/') : '';

// ---------- Selector de año y meses ----------
function estIniciarSelectores() {
  const sel = document.getElementById('estAnio');
  if (!sel || sel.options.length) return;
  const actual = new Date().getFullYear();
  for (let a = actual; a >= 2024; a--) sel.add(new Option(String(a), String(a)));
  document.getElementById('estMesesLista').innerHTML = EST_MESES.map((m, i) =>
    `<label style="display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" class="est-mes-check" value="${i + 1}" onchange="estTextoMeses()"> ${m.charAt(0).toUpperCase() + m.slice(1)}</label>`).join('');
  // Cerrar el desplegable al tocar afuera
  document.addEventListener('click', (e) => {
    const panel = document.getElementById('estMesesPanel');
    if (panel && panel.style.display !== 'none' && !panel.contains(e.target) && e.target.id !== 'estMesesBtn') panel.style.display = 'none';
  });
}
function estAbrirMeses() {
  const p = document.getElementById('estMesesPanel');
  p.style.display = p.style.display === 'none' ? 'block' : 'none';
}
function estMesesMarcados() { return [...document.querySelectorAll('.est-mes-check:checked')].map(c => +c.value); }
function estMarcarMeses(valor) { document.querySelectorAll('.est-mes-check').forEach(c => { c.checked = valor; }); estTextoMeses(); }
function estTextoMeses() {
  const m = estMesesMarcados();
  document.getElementById('estMesesBtn').textContent = (m.length === 0 || m.length === 12 ? 'Todos los meses' : m.length === 1 ? EST_MESES[m[0] - 1] : `${m.length} meses elegidos`) + ' ▾';
}

// ---------- Aplicar filtros ----------
function estAtajo(tipo) {
  const f = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hoy = new Date();
  const desde = tipo === 'anio' ? new Date(hoy.getFullYear(), 0, 1) : new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  const hasta = tipo === 'anio' ? new Date(hoy.getFullYear(), 11, 31) : new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);
  document.getElementById('estDesde').value = f(desde);
  document.getElementById('estHasta').value = f(hasta);
  estVerFechas();
}
function estVerFechas() {
  const desde = document.getElementById('estDesde').value, hasta = document.getElementById('estHasta').value;
  estFiltro = { modo: desde || hasta ? 'fechas' : 'todo', desde, hasta, anio: null, meses: [] };
  cargarEstadisticas();
}
function estTodo() {
  document.getElementById('estDesde').value = ''; document.getElementById('estHasta').value = '';
  estFiltro = { modo: 'todo', desde: '', hasta: '', anio: null, meses: [] };
  cargarEstadisticas();
}
function estVerMeses() {
  const anio = +document.getElementById('estAnio').value;
  const marcados = estMesesMarcados();
  const meses = (marcados.length ? marcados : EST_MESES.map((_, i) => i + 1)).map(n => `${anio}-${String(n).padStart(2, '0')}`);
  document.getElementById('estMesesPanel').style.display = 'none';
  document.getElementById('estDesde').value = ''; document.getElementById('estHasta').value = '';
  estFiltro = { modo: 'meses', desde: '', hasta: '', anio, meses };
  cargarEstadisticas();
}

// Texto del período, para saber siempre qué se está mirando
function estTextoPeriodo() {
  const f = estFiltro;
  if (f.modo === 'fechas') {
    if (f.desde && f.hasta) return `del ${estFechaCorta(f.desde)} al ${estFechaCorta(f.hasta)}`;
    return f.desde ? `desde el ${estFechaCorta(f.desde)}` : `hasta el ${estFechaCorta(f.hasta)}`;
  }
  if (f.modo === 'meses') {
    const n = f.meses.map(m => +m.slice(5));
    if (n.length === 12) return `año ${f.anio} completo`;
    const seguidos = n.every((v, i) => i === 0 || v === n[i - 1] + 1);
    const nom = (v) => EST_MESES[v - 1];
    return (n.length > 2 && seguidos ? `${nom(n[0])} a ${nom(n[n.length - 1])}` : n.map(nom).join(', ')) + ` de ${f.anio}`;
  }
  return 'todo el historial';
}

async function cargarEstadisticas() {
  const cont = document.getElementById('estadisticasContenido');
  if (!cont) return;
  estIniciarSelectores();
  cont.innerHTML = '<p style="color:#666;">Cargando…</p>';
  try {
    const qs = new URLSearchParams({
      limite: '10', ordenProductos: estOrdProd.col, dirProductos: estOrdProd.dir, ordenClientes: estOrdCli.col, dirClientes: estOrdCli.dir
    });
    if (estFiltro.desde) qs.set('desde', estFiltro.desde);
    if (estFiltro.hasta) qs.set('hasta', estFiltro.hasta);
    if (estFiltro.meses.length) qs.set('meses', estFiltro.meses.join(','));
    estDatos = await estPedir(`/admin/estadisticas/pedidos?${qs}`);
    estRender(estDatos);
  } catch (e) {
    cont.innerHTML = `<p style="color:#c5221f;">❌ ${cajaEscape(e.message)}</p>`;
  }
}

function estTarjeta(titulo, valor, color) {
  return `<div class="stat-card"><div class="stat-label">${titulo}</div><div class="stat-value" style="color:${color};">${valor}</div></div>`;
}

// Título de columna que se puede tocar para ordenar. tabla: 'prod' | 'cli' | 'mes'
function estTh(tabla, col, texto, derecha) {
  const o = tabla === 'prod' ? estOrdProd : tabla === 'cli' ? estOrdCli : estOrdMes;
  const flecha = o.col === col ? (o.dir === 'asc' ? ' ▲' : ' ▼') : ' <span style="color:#bbb;">↕</span>';
  return `<th style="cursor:pointer;user-select:none;white-space:nowrap;${derecha ? 'text-align:right;' : ''}" onclick="estOrdenar('${tabla}','${col}')" title="Tocá para ordenar">${texto}${flecha}</th>`;
}
const EST_TEXTO = { prod: ['producto'], cli: ['nombre'], mes: ['mes'] };
function estOrdenar(tabla, col) {
  const o = tabla === 'prod' ? estOrdProd : tabla === 'cli' ? estOrdCli : estOrdMes;
  if (o.col === col) o.dir = o.dir === 'asc' ? 'desc' : 'asc';
  else { o.col = col; o.dir = EST_TEXTO[tabla].includes(col) ? 'asc' : 'desc'; }
  if (tabla === 'mes') estRender(estDatos); // pocos meses: se reordena lo que ya está en pantalla
  else cargarEstadisticas();                // top 10: el servidor busca los 10 primeros según la columna elegida
}

function estRender(d) {
  const r = d.resumen;
  estGraficos.forEach(g => g.destroy());
  estGraficos = [];
  const cont = document.getElementById('estadisticasContenido');
  const periodo = `<p style="margin:0 0 10px;font-size:14px;color:#333;">📅 Período: <strong>${cajaEscape(estTextoPeriodo())}</strong> · solo pedidos entregados</p>`;

  if (r.pedidos === 0) {
    cont.innerHTML = periodo + '<div class="card" style="padding:24px;color:#666;">No hay pedidos entregados en este período.</div>';
    return;
  }
  const mesesOrd = [...d.por_mes].sort((a, b) => {
    const x = a[estOrdMes.col], y = b[estOrdMes.col];
    const c = typeof x === 'string' ? x.localeCompare(y) : x - y;
    return estOrdMes.dir === 'asc' ? c : -c;
  });
  const filasMes = mesesOrd.map(m => `<tr><td>${estMes(m.mes)}</td><td style="text-align:right;">${m.pedidos}</td><td style="text-align:right;">${formatearMonto(m.facturacion)}</td><td style="text-align:right;">${formatearMonto(m.ticket_promedio)}</td><td style="text-align:right;">${estNum(m.unidades)}</td><td style="text-align:right;">${m.clientes}</td></tr>`).join('');
  const filasProd = d.top_productos.map((p, i) => `<tr class="est-fila-prod" data-id="${p.producto_id}" data-nombre="${cajaEscape(p.producto)}" style="cursor:pointer;" title="Ver mes a mes"><td>${i + 1}</td><td>${cajaEscape(p.producto)}</td><td style="text-align:right;"><strong>${estNum(p.pedidos)}</strong></td><td style="text-align:right;">${estNum(p.unidades)}</td><td style="text-align:right;">${p.clientes}</td></tr>`).join('');
  const filasCli = d.top_clientes.map((c, i) => `<tr><td>${i + 1}</td><td>${cajaEscape(c.codigo)}</td><td>${cajaEscape(c.nombre)}</td><td style="text-align:right;">${c.pedidos}</td><td style="text-align:right;"><strong>${formatearMonto(c.gasto_total)}</strong></td><td style="text-align:right;">${formatearMonto(c.ticket_promedio)}</td><td>${cajaEscape(String(c.primer_pedido).slice(0, 10))}</td><td>${cajaEscape(String(c.ultimo_pedido).slice(0, 10))}</td></tr>`).join('');

  cont.innerHTML = periodo + `
    <div class="caja-resumen-grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));margin-bottom:8px;">
      ${estTarjeta('Pedidos entregados', estNum(r.pedidos), '#1565c0')}
      ${estTarjeta('Facturación', formatearMonto(r.facturacion), '#4caf50')}
      ${estTarjeta('Ticket promedio', formatearMonto(r.ticket_promedio), '#7f1f6e')}
      ${estTarjeta('Unidades vendidas', estNum(r.unidades), '#f57f17')}
      ${estTarjeta('Clientes con compras', estNum(r.clientes), '#00838f')}
    </div>
    <p style="font-size:12px;color:#777;margin:0 0 16px;">Todo lo de esta pantalla (tarjetas, gráficos y tablas) usa el período de arriba. Cuenta pedidos entregados por su <strong>fecha de pedido</strong>.
      Mide lo <strong>vendido</strong> (suma de totales), no lo cobrado: eso está en Caja.
      <strong>Ticket promedio</strong> = facturación ÷ pedidos. <strong>Unidades</strong> = piezas sueltas (30 vasos suman 30).
      ${r.pedidos_sin_ficha ? `<br>⚠️ ${r.pedidos_sin_ficha} pedido(s) no están asociados a la ficha de un cliente y no entran en "Clientes".` : ''}</p>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px;margin-bottom:20px;">
      <div style="background:#fff;border-radius:10px;padding:14px;"><h3 style="margin:0 0 8px;font-size:15px;">Facturación por mes</h3><canvas id="estGrafFact" height="200"></canvas></div>
      <div style="background:#fff;border-radius:10px;padding:14px;"><h3 style="margin:0 0 8px;font-size:15px;">Pedidos por mes</h3><canvas id="estGrafPed" height="200"></canvas></div>
    </div>

    <h3>Mes a mes</h3>
    <div style="overflow-x:auto;background:#fff;border-radius:10px;margin-bottom:24px;"><table class="admin-table" style="width:100%;">
      <thead><tr>${estTh('mes', 'mes', 'Mes')}${estTh('mes', 'pedidos', 'Pedidos', true)}${estTh('mes', 'facturacion', 'Facturación', true)}${estTh('mes', 'ticket_promedio', 'Ticket promedio', true)}${estTh('mes', 'unidades', 'Unidades', true)}${estTh('mes', 'clientes', 'Clientes', true)}</tr></thead>
      <tbody>${filasMes}</tbody></table></div>

    <h3>Productos <span style="font-weight:400;font-size:12px;color:#777;">(los 10 primeros según la columna elegida · tocá un producto para verlo mes a mes)</span></h3>
    <div style="overflow-x:auto;background:#fff;border-radius:10px;margin-bottom:8px;"><table class="admin-table" style="width:100%;">
      <thead><tr><th>#</th>${estTh('prod', 'producto', 'Producto')}${estTh('prod', 'ventas', 'Ventas', true)}${estTh('prod', 'unidades', 'Unidades', true)}${estTh('prod', 'clientes', 'Clientes', true)}</tr></thead>
      <tbody>${filasProd || '<tr><td colspan="5" style="color:#666;">Sin productos asociados.</td></tr>'}</tbody></table></div>
    <p style="font-size:12px;color:#777;margin:0 0 24px;"><strong>Ventas</strong> = en cuántos pedidos aparece el producto (un pedido de 30 vasos es 1 venta, igual que un pedido de 1 topper), para poder compararlos. <strong>Unidades</strong> = piezas sueltas, útil para calcular stock.
      Los productos que ya no se venden y están solo en las notas del pedido no figuran acá.</p>
    <div id="estProductoMeses" style="margin-bottom:24px;"></div>

    <h3>Clientes <span style="font-weight:400;font-size:12px;color:#777;">(los 10 primeros según la columna elegida)</span></h3>
    <div style="overflow-x:auto;background:#fff;border-radius:10px;"><table class="admin-table" style="width:100%;">
      <thead><tr><th>#</th><th>Código</th>${estTh('cli', 'nombre', 'Cliente')}${estTh('cli', 'pedidos', 'Pedidos', true)}${estTh('cli', 'gasto', 'Gasto total', true)}${estTh('cli', 'ticket', 'Ticket promedio', true)}${estTh('cli', 'primero', 'Primer pedido')}${estTh('cli', 'ultimo', 'Último pedido')}</tr></thead>
      <tbody>${filasCli}</tbody></table></div>`;

  const etiquetas = d.por_mes.map(m => estMes(m.mes));
  const opciones = { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } };
  estGraficos.push(new Chart(document.getElementById('estGrafFact'), { type: 'bar', data: { labels: etiquetas, datasets: [{ data: d.por_mes.map(m => m.facturacion), backgroundColor: '#4caf50' }] }, options: opciones }));
  estGraficos.push(new Chart(document.getElementById('estGrafPed'), { type: 'bar', data: { labels: etiquetas, datasets: [{ data: d.por_mes.map(m => m.pedidos), backgroundColor: '#1565c0' }] }, options: enteros }));

  cont.querySelectorAll('.est-fila-prod').forEach(tr => tr.addEventListener('click', () => estProductoPorMes(tr.dataset.id, tr.dataset.nombre)));
}

async function estProductoPorMes(id, nombre) {
  const caja = document.getElementById('estProductoMeses');
  caja.innerHTML = '<p style="color:#666;">Cargando…</p>';
  try {
    const filas = await estPedir(`/admin/estadisticas/productos/${id}/por-mes`);
    caja.innerHTML = `<div style="background:#fff;border-radius:10px;padding:14px;"><h3 style="margin:0 0 8px;font-size:15px;">${nombre}: unidades por mes <span style="font-weight:400;font-size:12px;color:#777;">(todo el historial, sin el filtro de arriba)</span></h3><canvas id="estGrafProd" height="160"></canvas></div>`;
    estGraficos.push(new Chart(document.getElementById('estGrafProd'), { type: 'bar', data: { labels: filas.map(f => estMes(f.mes)), datasets: [{ data: filas.map(f => f.unidades), backgroundColor: '#f57f17' }] }, options: enteros }));
    caja.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (e) {
    caja.innerHTML = `<p style="color:#c5221f;">❌ ${cajaEscape(e.message)}</p>`;
  }
}
