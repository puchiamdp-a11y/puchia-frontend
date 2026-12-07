/* ADMIN-ESTADISTICAS.JS - Estadísticas de pedidos (solo lectura)
   Datos: GET /admin/estadisticas/pedidos  y  /admin/estadisticas/productos/:id/por-mes
   Cuenta los pedidos ENTREGADOS por su fecha de pedido. Mide lo VENDIDO (suma de totales de pedidos), no lo cobrado:
   el dinero cobrado está en Caja. Reutiliza formatearMonto / cajaEscape de admin-caja.js y Chart.js (ya cargado).

   Filtros: período rápido, año + meses elegidos, o fechas exactas. Se aplican solos al elegir. Los indicadores,
   gráficos y tablas usan siempre el mismo filtro, y el período mirado se muestra arriba.
   "Ventas" de un producto = en cuántos pedidos aparece (30 vasos en un pedido = 1 venta). Las unidades se muestran aparte.
   Las tablas muestran los 10 primeros; al tocar el título de una columna el servidor busca los 10 primeros según esa columna. */

let estGraficos = [];
let estGraficoProducto = null;

const EST_MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const EST_MARCA = '#7f1f6e';
// Filtro aplicado: lo que se ve en pantalla siempre corresponde a esto (aunque después se toquen los campos)
let estFiltro = { modo: 'todo', atajo: 'todo', desde: '', hasta: '', anio: null, meses: [] };
let estOrdProd = { col: 'ventas', dir: 'desc' };
let estOrdCli = { col: 'gasto', dir: 'desc' };
let estOrdMes = { col: 'mes', dir: 'asc' };
let estDatos = null;
let estTimerFechas = null;
// Qué pedidos se cuentan: 'activos' = todos menos los anulados (ventas del período), 'entregados' = solo los ya retirados
let estEstados = 'activos';
const EST_ESTADOS_ACTIVOS = 'pendiente,señado,preparandose,listo_retirar,entregado';
const estTextoEstados = () => estEstados === 'entregados' ? 'solo pedidos entregados' : 'todos los pedidos, sin anulados';
function estCambiarEstados(valor) { estEstados = valor === 'entregados' ? 'entregados' : 'activos'; cargarEstadisticas(); }

function estToken() { return localStorage.getItem('puchia_admin_token'); }

async function estPedir(ruta) {
  const r = await fetch(`${API_BASE_URL}${ruta}`, { headers: { 'Authorization': `Bearer ${estToken()}` } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'No se pudieron cargar las estadísticas');
  return d.data;
}

const estMes = (m) => { const [a, n] = m.split('-'); return `${['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'][+n - 1]} ${a}`; };
const estNum = (n) => Number(n || 0).toLocaleString('es-AR');
const estFechaCorta = (iso) => iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '';
const estMayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// ---------- Selector de año y meses ----------
function estIniciarSelectores() {
  const sel = document.getElementById('estAnio');
  if (!sel || sel.options.length) return;
  const actual = new Date().getFullYear();
  for (let a = actual; a >= 2024; a--) sel.add(new Option(String(a), String(a)));
  document.getElementById('estMesesLista').innerHTML = EST_MESES.map((m, i) =>
    `<label class="est-mes-opcion"><input type="checkbox" class="est-mes-check" value="${i + 1}" onchange="estTextoMeses()"><span>${estMayus(m)}</span></label>`).join('');
  // Cerrar el desplegable al tocar afuera
  document.addEventListener('click', (e) => {
    const panel = document.getElementById('estMesesPanel');
    if (panel && panel.style.display !== 'none' && !panel.contains(e.target) && !document.getElementById('estMesesBtn').contains(e.target)) panel.style.display = 'none';
  });
}
function estAbrirMeses() {
  const p = document.getElementById('estMesesPanel');
  p.style.display = p.style.display === 'none' ? 'block' : 'none';
}
function estMesesMarcados() { return [...document.querySelectorAll('.est-mes-check:checked')].map(c => +c.value); }
function estMarcarMeses(valor) { document.querySelectorAll('.est-mes-check').forEach(c => { c.checked = valor; }); estTextoMeses(); }
function estListaMeses(n) {
  const nom = (v) => EST_MESES[v - 1];
  const seguidos = n.every((v, i) => i === 0 || v === n[i - 1] + 1);
  if (n.length > 2 && seguidos) return `${nom(n[0])} a ${nom(n[n.length - 1])}`;
  return n.map(nom).join(', ');
}
function estTextoMeses() {
  const m = estMesesMarcados();
  document.getElementById('estMesesBtn').textContent = m.length === 0 || m.length === 12 ? 'Todos los meses' : estMayus(estListaMeses(m));
}

// ---------- Aplicar filtros ----------
function estAtajo(tipo) {
  const f = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hoy = new Date();
  const desde = f(tipo === 'anio' ? new Date(hoy.getFullYear(), 0, 1) : new Date(hoy.getFullYear(), hoy.getMonth(), 1));
  const hasta = f(tipo === 'anio' ? new Date(hoy.getFullYear(), 11, 31) : new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0));
  document.getElementById('estDesde').value = desde;
  document.getElementById('estHasta').value = hasta;
  estFiltro = { modo: 'fechas', atajo: tipo, desde, hasta, anio: null, meses: [] };
  cargarEstadisticas();
}
function estFechasCambio() {            // al completar una fecha se aplica solo (con una pausa corta para no consultar de más)
  clearTimeout(estTimerFechas);
  estTimerFechas = setTimeout(estVerFechas, 250);
}
function estVerFechas() {
  const desde = document.getElementById('estDesde').value, hasta = document.getElementById('estHasta').value;
  estFiltro = { modo: desde || hasta ? 'fechas' : 'todo', atajo: desde || hasta ? null : 'todo', desde, hasta, anio: null, meses: [] };
  cargarEstadisticas();
}
function estTodo() {
  document.getElementById('estDesde').value = ''; document.getElementById('estHasta').value = '';
  estFiltro = { modo: 'todo', atajo: 'todo', desde: '', hasta: '', anio: null, meses: [] };
  cargarEstadisticas();
}
function estVerMeses() {
  const anio = +document.getElementById('estAnio').value;
  const marcados = estMesesMarcados();
  const meses = (marcados.length ? marcados : EST_MESES.map((_, i) => i + 1)).map(n => `${anio}-${String(n).padStart(2, '0')}`);
  document.getElementById('estMesesPanel').style.display = 'none';
  document.getElementById('estDesde').value = ''; document.getElementById('estHasta').value = '';
  estFiltro = { modo: 'meses', atajo: null, desde: '', hasta: '', anio, meses };
  cargarEstadisticas();
}

// Resalta qué filtro está en uso, para no dudar de qué se está mirando
function estPintarFiltro() {
  document.querySelectorAll('#estadisticas-page .est-seg').forEach(b => b.classList.toggle('activo', b.dataset.atajo === estFiltro.atajo));
  document.getElementById('estGrupoMeses')?.classList.toggle('activo', estFiltro.modo === 'meses');
  document.getElementById('estGrupoFechas')?.classList.toggle('activo', estFiltro.modo === 'fechas' && !estFiltro.atajo);
  const el = document.getElementById('estPeriodo');
  if (el) el.innerHTML = `Período: <strong>${cajaEscape(estTextoPeriodo())}</strong> · ${estTextoEstados()}`;
  const selEst = document.getElementById('estEstados');
  if (selEst) selEst.value = estEstados;
}
function estTextoPeriodo() {
  const f = estFiltro;
  if (f.modo === 'fechas') {
    if (f.desde && f.hasta) return `del ${estFechaCorta(f.desde)} al ${estFechaCorta(f.hasta)}`;
    return f.desde ? `desde el ${estFechaCorta(f.desde)}` : `hasta el ${estFechaCorta(f.hasta)}`;
  }
  if (f.modo === 'meses') {
    const n = f.meses.map(m => +m.slice(5));
    return n.length === 12 ? `año ${f.anio} completo` : `${estListaMeses(n)} de ${f.anio}`;
  }
  return 'todo el historial';
}

// Parámetros del filtro aplicado + orden elegido. Los usa la pantalla y también la exportación, para que coincidan siempre.
function estQuery(extra) {
  const qs = new URLSearchParams({ ordenProductos: estOrdProd.col, dirProductos: estOrdProd.dir, ordenClientes: estOrdCli.col, dirClientes: estOrdCli.dir, ...extra });
  if (estFiltro.desde) qs.set('desde', estFiltro.desde);
  if (estFiltro.hasta) qs.set('hasta', estFiltro.hasta);
  if (estFiltro.meses.length) qs.set('meses', estFiltro.meses.join(','));
  qs.set('estados', estEstados === 'entregados' ? 'entregado' : EST_ESTADOS_ACTIVOS);
  return qs;
}

async function cargarEstadisticas() {
  const cont = document.getElementById('estadisticasContenido');
  if (!cont) return;
  estIniciarSelectores();
  estPintarFiltro();
  cont.innerHTML = '<p class="est-vacio">Cargando…</p>';
  try {
    const qs = estQuery({ limite: '10' });
    estDatos = await estPedir(`/admin/estadisticas/pedidos?${qs}`);
    estRender(estDatos);
  } catch (e) {
    cont.innerHTML = `<p class="est-vacio" style="color:#c5221f;">❌ ${cajaEscape(e.message)}</p>`;
  }
}

// ---------- Piezas de pantalla ----------
const estKpi = (titulo, valor, principal) => `<div class="est-kpi${principal ? ' principal' : ''}"><span class="est-kpi-label">${titulo}</span><span class="est-kpi-valor">${valor}</span></div>`;

// Título de columna que se puede tocar para ordenar. tabla: 'prod' | 'cli' | 'mes'
function estTh(tabla, col, texto, derecha) {
  const o = tabla === 'prod' ? estOrdProd : tabla === 'cli' ? estOrdCli : estOrdMes;
  const activa = o.col === col;
  const flecha = activa ? (o.dir === 'asc' ? '▲' : '▼') : '↕';
  return `<th class="ord${activa ? ' activa' : ''}${derecha ? ' num' : ''}" onclick="estOrdenar('${tabla}','${col}')" title="Tocá para ordenar">${texto}<span class="est-flecha">${flecha}</span></th>`;
}
const EST_TEXTO = { prod: ['producto'], cli: ['nombre'], mes: ['mes'] };
function estOrdenar(tabla, col) {
  const o = tabla === 'prod' ? estOrdProd : tabla === 'cli' ? estOrdCli : estOrdMes;
  if (o.col === col) o.dir = o.dir === 'asc' ? 'desc' : 'asc';
  else { o.col = col; o.dir = EST_TEXTO[tabla].includes(col) ? 'asc' : 'desc'; }
  if (tabla === 'mes') estRender(estDatos); // pocos meses: se reordena lo que ya está en pantalla
  else cargarEstadisticas();                // top 10: el servidor busca los 10 primeros según la columna elegida
}

// Ejes y globos de los gráficos con el mismo formato que el resto de la pantalla
const estOpcionesGrafico = (dinero) => ({
  responsive: true, maintainAspectRatio: false,
  plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => dinero ? formatearMonto(c.parsed.y) : estNum(c.parsed.y) } } },
  scales: {
    x: { grid: { display: false } },
    y: { beginAtZero: true, grid: { color: '#eef0f5' }, border: { display: false },
         ticks: dinero ? { callback: (v) => '$' + new Intl.NumberFormat('es-AR', { notation: 'compact' }).format(v) } : { precision: 0 } }
  }
});

function estRender(d) {
  const r = d.resumen;
  estGraficos.forEach(g => g.destroy());
  estGraficos = []; estGraficoProducto = null;
  const cont = document.getElementById('estadisticasContenido');

  if (r.pedidos === 0) {
    cont.innerHTML = '<section class="est-seccion"><p class="est-vacio">No hay pedidos en este período. Probá con otro rango de fechas o de meses.</p></section>';
    return;
  }
  const mesesOrd = [...d.por_mes].sort((a, b) => {
    const x = a[estOrdMes.col], y = b[estOrdMes.col];
    const c = typeof x === 'string' ? x.localeCompare(y) : x - y;
    return estOrdMes.dir === 'asc' ? c : -c;
  });
  const filasMes = mesesOrd.map(m => `<tr><td class="fuerte">${estMes(m.mes)}</td><td class="num">${estNum(m.pedidos)}</td><td class="num">${formatearMonto(m.facturacion)}</td><td class="num">${formatearMonto(m.ticket_promedio)}</td><td class="num">${estNum(m.unidades)}</td><td class="num">${estNum(m.clientes)}</td></tr>`).join('');
  const filasProd = d.top_productos.map((p, i) => `<tr class="est-fila-prod" data-id="${p.producto_id}" data-nombre="${cajaEscape(p.producto)}" title="Tocá para ver mes a mes"><td class="rango">${i + 1}</td><td class="fuerte">${cajaEscape(p.producto)}</td><td class="num fuerte">${estNum(p.pedidos)}</td><td class="num">${estNum(p.unidades)}</td><td class="num">${estNum(p.clientes)}</td></tr>`).join('');
  const filasCli = d.top_clientes.map((c, i) => `<tr><td class="rango">${i + 1}</td><td>${cajaEscape(c.codigo)}</td><td class="fuerte">${cajaEscape(c.nombre)}</td><td class="num">${estNum(c.pedidos)}</td><td class="num fuerte">${formatearMonto(c.gasto_total)}</td><td class="num">${formatearMonto(c.ticket_promedio)}</td><td class="num">${estFechaCorta(c.primer_pedido)}</td><td class="num">${estFechaCorta(c.ultimo_pedido)}</td></tr>`).join('');

  cont.innerHTML = `
    <div class="est-kpis">
      ${estKpi('Facturación', formatearMonto(r.facturacion), true)}
      ${estKpi(estEstados === 'entregados' ? 'Pedidos entregados' : 'Pedidos', estNum(r.pedidos))}
      ${estKpi('Ticket promedio', formatearMonto(r.ticket_promedio))}
      ${estKpi('Unidades vendidas', estNum(r.unidades))}
      ${estKpi('Clientes con compras', estNum(r.clientes))}
    </div>
    ${r.pedidos_sin_ficha ? `<div class="est-aviso">⚠️ ${r.pedidos_sin_ficha} pedido(s) no están asociados a la ficha de un cliente: cuentan en facturación y pedidos, pero no en "Clientes".</div>` : ''}

    <div class="est-graficos">
      <section class="est-seccion"><div class="est-seccion-cab"><h3>Facturación por mes</h3></div><div class="est-grafico-caja"><canvas id="estGrafFact"></canvas></div></section>
      <section class="est-seccion"><div class="est-seccion-cab"><h3>Pedidos por mes</h3></div><div class="est-grafico-caja"><canvas id="estGrafPed"></canvas></div></section>
    </div>

    <section class="est-seccion">
      <div class="est-seccion-cab"><h3>Mes a mes</h3></div>
      <div class="est-tabla-wrap"><table class="est-tabla">
        <thead><tr>${estTh('mes', 'mes', 'Mes')}${estTh('mes', 'pedidos', 'Pedidos', true)}${estTh('mes', 'facturacion', 'Facturación', true)}${estTh('mes', 'ticket_promedio', 'Ticket promedio', true)}${estTh('mes', 'unidades', 'Unidades', true)}${estTh('mes', 'clientes', 'Clientes', true)}</tr></thead>
        <tbody>${filasMes}</tbody></table></div>
    </section>

    <section class="est-seccion">
      <div class="est-seccion-cab"><h3>Productos</h3><span class="est-nota">10 primeros · Ventas = pedidos en que aparece · Unidades = piezas sueltas · tocá un producto para verlo mes a mes</span></div>
      <div class="est-tabla-wrap"><table class="est-tabla">
        <thead><tr><th class="rango">#</th>${estTh('prod', 'producto', 'Producto')}${estTh('prod', 'ventas', 'Ventas', true)}${estTh('prod', 'unidades', 'Unidades', true)}${estTh('prod', 'clientes', 'Clientes', true)}</tr></thead>
        <tbody>${filasProd || '<tr><td colspan="5" class="est-vacio">Sin productos asociados.</td></tr>'}</tbody></table></div>
      <div id="estProductoMeses"></div>
    </section>

    <section class="est-seccion">
      <div class="est-seccion-cab"><h3>Clientes</h3><span class="est-nota">10 primeros según la columna elegida</span></div>
      <div class="est-tabla-wrap"><table class="est-tabla">
        <thead><tr><th class="rango">#</th><th>Código</th>${estTh('cli', 'nombre', 'Cliente')}${estTh('cli', 'pedidos', 'Pedidos', true)}${estTh('cli', 'gasto', 'Gasto total', true)}${estTh('cli', 'ticket', 'Ticket promedio', true)}${estTh('cli', 'primero', 'Primer pedido', true)}${estTh('cli', 'ultimo', 'Último pedido', true)}</tr></thead>
        <tbody>${filasCli}</tbody></table></div>
    </section>

    <details class="est-ayuda">
      <summary>Cómo se calculan estos números</summary>
      <ul>
        <li>Se cuentan ${estEstados === 'entregados' ? 'solo los pedidos <strong>entregados</strong>' : 'todos los pedidos <strong>menos los anulados</strong> (pendientes, señados, en preparación, listos y entregados)'}, por su <strong>fecha de pedido</strong>. Se cambia en el selector "Pedidos".</li>
        <li><strong>Facturación</strong> es lo vendido (suma de los totales de los pedidos), no lo cobrado: eso está en Caja.</li>
        <li><strong>Ticket promedio</strong> = facturación ÷ pedidos.</li>
        <li><strong>Ventas</strong> de un producto = en cuántos pedidos aparece (30 vasos en un pedido es 1 venta, igual que 1 topper). <strong>Unidades</strong> = piezas sueltas, útil para calcular stock.</li>
        <li>Los productos que ya no se venden y figuran solo en las notas de un pedido no aparecen en el ranking de productos.</li>
      </ul>
    </details>`;

  const etiquetas = d.por_mes.map(m => estMes(m.mes));
  const barra = (id, datos, dinero) => estGraficos.push(new Chart(document.getElementById(id), {
    type: 'bar', data: { labels: etiquetas, datasets: [{ data: datos, backgroundColor: EST_MARCA, borderRadius: 4, maxBarThickness: 44 }] }, options: estOpcionesGrafico(dinero)
  }));
  barra('estGrafFact', d.por_mes.map(m => m.facturacion), true);
  barra('estGrafPed', d.por_mes.map(m => m.pedidos), false);

  cont.querySelectorAll('.est-fila-prod').forEach(tr => tr.addEventListener('click', () => estProductoPorMes(tr, tr.dataset.id, tr.dataset.nombre)));
}

async function estProductoPorMes(fila, id, nombre) {
  const caja = document.getElementById('estProductoMeses');
  document.querySelectorAll('.est-fila-prod.elegida').forEach(f => f.classList.remove('elegida'));
  fila.classList.add('elegida');
  caja.innerHTML = '<div class="est-detalle-prod"><p class="est-nota">Cargando…</p></div>';
  try {
    const filas = await estPedir(`/admin/estadisticas/productos/${id}/por-mes?estados=${encodeURIComponent(estEstados === 'entregados' ? 'entregado' : EST_ESTADOS_ACTIVOS)}`);
    caja.innerHTML = `<div class="est-detalle-prod"><div class="est-detalle-cab"><div>${nombre}: unidades por mes <span>· todo el historial, sin el filtro de arriba</span></div><button type="button" class="est-cerrar" onclick="estCerrarProducto()">Cerrar ✕</button></div><div class="est-grafico-caja" style="padding:0;height:200px;"><canvas id="estGrafProd"></canvas></div></div>`;
    if (estGraficoProducto) estGraficoProducto.destroy();
    estGraficoProducto = new Chart(document.getElementById('estGrafProd'), {
      type: 'bar', data: { labels: filas.map(f => estMes(f.mes)), datasets: [{ data: filas.map(f => f.unidades), backgroundColor: '#a01f8a', borderRadius: 4, maxBarThickness: 44 }] }, options: estOpcionesGrafico(false)
    });
    estGraficos.push(estGraficoProducto);
    caja.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (e) {
    caja.innerHTML = `<div class="est-detalle-prod"><p class="est-nota" style="color:#c5221f;">❌ ${cajaEscape(e.message)}</p></div>`;
  }
}
function estCerrarProducto() {
  document.getElementById('estProductoMeses').innerHTML = '';
  document.querySelectorAll('.est-fila-prod.elegida').forEach(f => f.classList.remove('elegida'));
  if (estGraficoProducto) { estGraficoProducto.destroy(); estGraficos = estGraficos.filter(g => g !== estGraficoProducto); estGraficoProducto = null; }
}
