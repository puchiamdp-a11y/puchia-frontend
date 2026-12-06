/* ADMIN-ESTADISTICAS.JS - Estadísticas de pedidos (solo lectura)
   Datos: GET /admin/estadisticas/pedidos  y  /admin/estadisticas/productos/:id/por-mes
   Cuenta los pedidos ENTREGADOS por su fecha de pedido. Mide lo VENDIDO (suma de totales de pedidos), no lo cobrado:
   el dinero cobrado está en Caja. Reutiliza formatearMonto / cajaEscape de admin-caja.js y Chart.js (ya cargado). */

let estGraficos = [];
const enteros = { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } };

function estToken() { return localStorage.getItem('puchia_admin_token'); }

async function estPedir(ruta) {
  const r = await fetch(`${API_BASE_URL}${ruta}`, { headers: { 'Authorization': `Bearer ${estToken()}` } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'No se pudieron cargar las estadísticas');
  return d.data;
}

const estMes = (m) => { const [a, n] = m.split('-'); return `${['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'][+n - 1]} ${a}`; };
const estNum = (n) => Number(n || 0).toLocaleString('es-AR');

// Atajos de fechas: usan el día de la computadora (no UTC) para que no se corra un día
function estAtajo(tipo) {
  const f = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hoy = new Date();
  const desde = tipo === 'anio' ? new Date(hoy.getFullYear(), 0, 1) : new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  const hasta = tipo === 'anio' ? new Date(hoy.getFullYear(), 11, 31) : new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);
  document.getElementById('estDesde').value = f(desde);
  document.getElementById('estHasta').value = f(hasta);
  cargarEstadisticas();
}

async function cargarEstadisticas() {
  const cont = document.getElementById('estadisticasContenido');
  if (!cont) return;
  const desde = document.getElementById('estDesde')?.value || '';
  const hasta = document.getElementById('estHasta')?.value || '';
  cont.innerHTML = '<p style="color:#666;">Cargando…</p>';
  try {
    const qs = new URLSearchParams({ limite: '100' });
    if (desde) qs.set('desde', desde);
    if (hasta) qs.set('hasta', hasta);
    const d = await estPedir(`/admin/estadisticas/pedidos?${qs}`);
    estRender(d);
  } catch (e) {
    cont.innerHTML = `<p style="color:#c5221f;">❌ ${cajaEscape(e.message)}</p>`;
  }
}

function estTarjeta(titulo, valor, color) {
  return `<div class="stat-card"><div class="stat-label">${titulo}</div><div class="stat-value" style="color:${color};">${valor}</div></div>`;
}

function estRender(d) {
  const r = d.resumen;
  estGraficos.forEach(g => g.destroy());
  estGraficos = [];
  const cont = document.getElementById('estadisticasContenido');

  if (r.pedidos === 0) {
    cont.innerHTML = '<div class="card" style="padding:24px;color:#666;">Todavía no hay pedidos entregados en este período.</div>';
    return;
  }
  const filasMes = d.por_mes.map(m => `<tr><td>${estMes(m.mes)}</td><td style="text-align:right;">${m.pedidos}</td><td style="text-align:right;">${formatearMonto(m.facturacion)}</td><td style="text-align:right;">${formatearMonto(m.ticket_promedio)}</td><td style="text-align:right;">${estNum(m.unidades)}</td><td style="text-align:right;">${m.clientes}</td></tr>`).join('');
  const filasProd = d.top_productos.map((p, i) => `<tr class="est-fila-prod" data-id="${p.producto_id}" data-nombre="${cajaEscape(p.producto)}" style="cursor:pointer;" title="Ver mes a mes"><td>${i + 1}</td><td>${cajaEscape(p.producto)}</td><td style="text-align:right;"><strong>${estNum(p.unidades)}</strong></td><td style="text-align:right;">${p.pedidos}</td><td style="text-align:right;">${p.clientes}</td></tr>`).join('');
  const filasCli = d.top_clientes.map((c, i) => `<tr><td>${i + 1}</td><td>${cajaEscape(c.codigo)}</td><td>${cajaEscape(c.nombre)}</td><td style="text-align:right;">${c.pedidos}</td><td style="text-align:right;"><strong>${formatearMonto(c.gasto_total)}</strong></td><td style="text-align:right;">${formatearMonto(c.ticket_promedio)}</td><td>${cajaEscape(String(c.primer_pedido).slice(0, 10))}</td><td>${cajaEscape(String(c.ultimo_pedido).slice(0, 10))}</td></tr>`).join('');

  cont.innerHTML = `
    <div class="caja-resumen-grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));margin-bottom:8px;">
      ${estTarjeta('Pedidos entregados', estNum(r.pedidos), '#1565c0')}
      ${estTarjeta('Facturación', formatearMonto(r.facturacion), '#4caf50')}
      ${estTarjeta('Ticket promedio', formatearMonto(r.ticket_promedio), '#7f1f6e')}
      ${estTarjeta('Unidades vendidas', estNum(r.unidades), '#f57f17')}
      ${estTarjeta('Clientes con compras', estNum(r.clientes), '#00838f')}
    </div>
    <p style="font-size:12px;color:#777;margin:0 0 16px;">Cuenta pedidos entregados por su <strong>fecha de pedido</strong>. Mide lo <strong>vendido</strong> (suma de totales), no lo cobrado: eso está en Caja.
      ${r.pedidos_sin_ficha ? `<br>⚠️ ${r.pedidos_sin_ficha} pedido(s) no están asociados a la ficha de un cliente y no entran en "Clientes".` : ''}</p>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px;margin-bottom:20px;">
      <div style="background:#fff;border-radius:10px;padding:14px;"><h3 style="margin:0 0 8px;font-size:15px;">Facturación por mes</h3><canvas id="estGrafFact" height="200"></canvas></div>
      <div style="background:#fff;border-radius:10px;padding:14px;"><h3 style="margin:0 0 8px;font-size:15px;">Pedidos por mes</h3><canvas id="estGrafPed" height="200"></canvas></div>
    </div>

    <h3>Mes a mes</h3>
    <div style="overflow-x:auto;background:#fff;border-radius:10px;margin-bottom:24px;"><table class="admin-table" style="width:100%;">
      <thead><tr><th>Mes</th><th style="text-align:right;">Pedidos</th><th style="text-align:right;">Facturación</th><th style="text-align:right;">Ticket promedio</th><th style="text-align:right;">Unidades</th><th style="text-align:right;">Clientes</th></tr></thead>
      <tbody>${filasMes}</tbody></table></div>

    <h3>Productos más vendidos <span style="font-weight:400;font-size:12px;color:#777;">(por unidades · tocá uno para verlo mes a mes)</span></h3>
    <div style="overflow-x:auto;background:#fff;border-radius:10px;max-height:420px;overflow-y:auto;margin-bottom:8px;"><table class="admin-table" style="width:100%;">
      <thead><tr><th>#</th><th>Producto</th><th style="text-align:right;">Unidades</th><th style="text-align:right;">Pedidos</th><th style="text-align:right;">Clientes</th></tr></thead>
      <tbody>${filasProd || '<tr><td colspan="5" style="color:#666;">Sin productos asociados.</td></tr>'}</tbody></table></div>
    <p style="font-size:12px;color:#777;margin:0 0 24px;">Los productos que ya no se venden y están solo en las notas del pedido no figuran en este ranking.</p>
    <div id="estProductoMeses" style="margin-bottom:24px;"></div>

    <h3>Clientes que más gastaron</h3>
    <div style="overflow-x:auto;background:#fff;border-radius:10px;max-height:420px;overflow-y:auto;"><table class="admin-table" style="width:100%;">
      <thead><tr><th>#</th><th>Código</th><th>Cliente</th><th style="text-align:right;">Pedidos</th><th style="text-align:right;">Gasto total</th><th style="text-align:right;">Ticket promedio</th><th>Primer pedido</th><th>Último pedido</th></tr></thead>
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
    caja.innerHTML = `<div style="background:#fff;border-radius:10px;padding:14px;"><h3 style="margin:0 0 8px;font-size:15px;">${nombre}: unidades por mes</h3><canvas id="estGrafProd" height="160"></canvas></div>`;
    estGraficos.push(new Chart(document.getElementById('estGrafProd'), { type: 'bar', data: { labels: filas.map(f => estMes(f.mes)), datasets: [{ data: filas.map(f => f.unidades), backgroundColor: '#f57f17' }] }, options: enteros }));
    caja.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (e) {
    caja.innerHTML = `<p style="color:#c5221f;">❌ ${cajaEscape(e.message)}</p>`;
  }
}
