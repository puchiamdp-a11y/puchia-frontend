/* ADMIN-ESTADISTICAS-EXPORT.JS - Exporta las estadísticas a PDF o Excel
   Usa el MISMO filtro aplicado en pantalla (estFiltro) y el mismo orden de las tablas, pero trae TODAS las filas
   (la pantalla muestra solo los 10 primeros). Los gráficos se dibujan con Chart.js y los mismos colores de la web.
   Las librerías (jsPDF + AutoTable y ExcelJS) se bajan recién al exportar, para no cargar de más el panel. */

const EXP_LIBS = {
  pdf: ['https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js'],
  excel: ['https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js']
};
const EXP_C = { marca: '#7f1f6e', marca2: '#a01f8a', texto: '#2c3e50', suave: '#8a93a6', borde: '#e6e8ef', fondo: '#fafbfd', fila: '#f0f1f6', lila: '#f5f0f4' };
const EXP_COL_PROD = { ventas: 'Ventas', unidades: 'Unidades', clientes: 'Clientes', producto: 'Producto' };
const EXP_COL_CLI = { gasto: 'Gasto total', pedidos: 'Pedidos', ticket: 'Ticket promedio', primero: 'Primer pedido', ultimo: 'Último pedido', nombre: 'Cliente' };
const EXP_COL_MES = { mes: 'Mes', pedidos: 'Pedidos', facturacion: 'Facturación', ticket_promedio: 'Ticket promedio', unidades: 'Unidades', clientes: 'Clientes' };
let expOcupado = false;
const expLibsCargadas = {};

// ---------- Menú ----------
function estAbrirExportar() {
  const m = document.getElementById('estExportarMenu');
  m.style.display = m.style.display === 'none' ? 'block' : 'none';
}
document.addEventListener('click', (e) => {
  const m = document.getElementById('estExportarMenu');
  if (m && m.style.display !== 'none' && !m.contains(e.target) && !document.getElementById('estExportarBtn').contains(e.target)) m.style.display = 'none';
});

function expAviso(texto, error) {
  document.querySelector('#estadisticas-page .est-exportar-aviso')?.remove();
  const el = document.createElement('div');
  el.className = 'est-exportar-aviso' + (error ? ' error' : '');
  el.textContent = texto;
  document.getElementById('estadisticas-page').appendChild(el);
  setTimeout(() => el.remove(), error ? 6000 : 3500);
}

function expCargarScript(url) {
  if (!expLibsCargadas[url]) {
    expLibsCargadas[url] = new Promise((ok, mal) => {
      const s = document.createElement('script');
      s.src = url; s.onload = ok;
      s.onerror = () => { delete expLibsCargadas[url]; mal(new Error('No se pudo cargar una librería de exportación. Revisá la conexión y probá de nuevo.')); };
      document.head.appendChild(s);
    });
  }
  return expLibsCargadas[url];
}
async function expCargarLibs(tipo) {
  for (const u of EXP_LIBS[tipo]) await expCargarScript(u);   // en orden: AutoTable necesita jsPDF
}

async function estExportar(tipo) {
  if (expOcupado) return;
  document.getElementById('estExportarMenu').style.display = 'none';
  const btn = document.getElementById('estExportarBtn');
  expOcupado = true; btn.disabled = true; btn.textContent = '⏳ Generando…';
  try {
    const [datos] = await Promise.all([expTraerDatos(), expCargarLibs(tipo)]);
    if (!datos.resumen.pedidos) throw new Error('No hay pedidos en este período para exportar.');
    const logo = await expLogo();
    const ctx = { d: datos, logo, periodo: estTextoPeriodo(), filtro: expDescripcionFiltro(), generado: new Date(), ordProd: { ...estOrdProd }, ordCli: { ...estOrdCli }, ordMes: { ...estOrdMes } };
    ctx.graficos = expGraficos(datos);
    const nombre = expNombreArchivo(tipo === 'pdf' ? 'pdf' : 'xlsx');
    if (tipo === 'pdf') expDescargar(expArmarPdf(ctx), nombre);
    else expDescargar(await expArmarExcel(ctx), nombre);
    expAviso(`✅ ${tipo === 'pdf' ? 'PDF' : 'Excel'} generado: ${nombre}`);
  } catch (e) {
    console.error('Exportar estadísticas:', e);
    expAviso(`❌ ${e.message || 'No se pudo exportar'}`, true);
  } finally {
    expOcupado = false; btn.disabled = false; btn.textContent = '⬇ Exportar';
  }
}

// ---------- Datos ----------
async function expTraerDatos() {
  const d = await estPedir(`/admin/estadisticas/pedidos?${estQuery({ limite: '5000', detalle: '1' })}`);
  d.por_mes = [...d.por_mes].sort((a, b) => {
    const x = a[estOrdMes.col], y = b[estOrdMes.col];
    const c = typeof x === 'string' ? x.localeCompare(y) : x - y;
    return estOrdMes.dir === 'asc' ? c : -c;
  });
  return d;
}
function expDescripcionFiltro() {
  const f = estFiltro;
  if (f.modo === 'meses') return 'Año y meses elegidos';
  if (f.modo === 'fechas') return f.atajo === 'mes' ? 'Período rápido: mes actual' : f.atajo === 'anio' ? 'Período rápido: año actual' : 'Rango de fechas';
  return 'Sin filtro de fechas';
}
function expNombreArchivo(ext) {
  const f = estFiltro, hoy = new Date().toISOString().slice(0, 10);
  let per = 'historial';
  if (f.modo === 'fechas') per = `${f.desde || 'inicio'}_a_${f.hasta || 'hoy'}`;
  else if (f.modo === 'meses') per = f.meses.length === 12 ? `${f.anio}` : `${f.meses[0]}_a_${f.meses[f.meses.length - 1]}`;
  return `Puchia_Estadisticas_${per}_(${hoy}).${ext}`;
}
function expDescargar(blobOData, nombre) {
  const blob = blobOData instanceof Blob ? blobOData : new Blob([blobOData], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
const expFechaHora = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const expDir = (o) => (o.dir === 'asc' ? 'menor a mayor' : 'mayor a menor');
const expPeso = (n) => '$ ' + Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Logo en tamaño chico (el original pesa casi 300 KB) como imagen PNG en base64
async function expLogo() {
  try {
    const img = await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = '../assets/logo.png'; });
    const c = document.createElement('canvas'); c.width = c.height = 360;
    c.getContext('2d').drawImage(img, 0, 0, 360, 360);
    return c.toDataURL('image/png');
  } catch { return null; }   // sin logo el informe se genera igual
}

// Gráficos fuera de pantalla, con los mismos colores y formatos que la web, en alta resolución
function expGraficos(d) {
  const etiquetas = d.por_mes.length ? [...d.por_mes].sort((a, b) => a.mes.localeCompare(b.mes)) : [];
  const hacer = (datos, dinero) => {
    const cv = document.createElement('canvas'); cv.width = 1100; cv.height = 460;
    const op = estOpcionesGrafico(dinero);
    const ch = new Chart(cv, {
      type: 'bar',
      data: { labels: etiquetas.map(m => estMes(m.mes)), datasets: [{ data: datos(etiquetas), backgroundColor: EST_MARCA, borderRadius: 6, maxBarThickness: 60 }] },
      options: { ...op, responsive: false, maintainAspectRatio: false, animation: false, devicePixelRatio: 1,
        layout: { padding: { top: 10, right: 12, bottom: 4, left: 4 } },
        scales: { x: { ...op.scales.x, ticks: { font: { size: 21 }, color: EXP_C.texto } }, y: { ...op.scales.y, ticks: { ...op.scales.y.ticks, font: { size: 21 }, color: EXP_C.suave } } } }
    });
    const img = cv.toDataURL('image/png'); ch.destroy();
    return img;
  };
  return { facturacion: hacer(l => l.map(m => m.facturacion), true), pedidos: hacer(l => l.map(m => m.pedidos), false) };
}

function expKpis(r) {
  return [['Facturación', formatearMonto(r.facturacion)], [estEstados === 'entregados' ? 'Pedidos entregados' : 'Pedidos', estNum(r.pedidos)], ['Ticket promedio', formatearMonto(r.ticket_promedio)],
          ['Unidades vendidas', estNum(r.unidades)], ['Clientes con compras', estNum(r.clientes)]];
}
const EXP_NOTAS = [
  `Se cuentan ${estEstados === 'entregados' ? 'solo los pedidos entregados' : 'todos los pedidos menos los anulados'}, por su fecha de pedido.`,
  'Facturación es lo vendido (suma de los totales de los pedidos), no lo cobrado: eso está en Caja.',
  'Ticket promedio = facturación ÷ pedidos.',
  'Ventas de un producto = en cuántos pedidos aparece (30 vasos en un pedido es 1 venta). Unidades = piezas sueltas, útil para calcular stock.',
  'Los productos que ya no se venden y figuran solo en las notas de un pedido no aparecen en el ranking de productos.'
];

// =====================================================================  PDF
function expArmarPdf(x) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const d = x.d, r = d.resumen, W = 297, H = 210, M = 14, TOP = 32, PIE = 14;
  const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  const color = (hex, tipo = 'Text') => doc[`set${tipo}Color`](...rgb(hex));
  const texto = (t, px, py, o = {}) => { doc.setFont('helvetica', o.b ? 'bold' : 'normal'); doc.setFontSize(o.s || 10); color(o.c || EXP_C.texto); doc.text(String(t), px, py, { align: o.a || 'left', maxWidth: o.w }); };
  let y = TOP;
  const asegurar = (alto) => { if (y + alto > H - PIE) { doc.addPage(); y = TOP; } };
  const titulo = (t, nota) => {
    asegurar(24);
    texto(t, M, y + 4, { b: true, s: 13 });
    if (nota) texto(nota, W - M, y + 4, { s: 8, c: EXP_C.suave, a: 'right' });
    doc.setDrawColor(...rgb(EXP_C.borde)); doc.setLineWidth(0.3); doc.line(M, y + 7, W - M, y + 7);
    y += 10;
  };

  // --- Portada del informe: período + filtro
  doc.setFillColor(...rgb(EXP_C.lila)); doc.roundedRect(M, y, W - 2 * M, 16, 2, 2, 'F');
  doc.setFillColor(...rgb(EXP_C.marca)); doc.rect(M, y, 1.6, 16, 'F');
  texto('PERÍODO', M + 6, y + 6, { s: 7, b: true, c: EXP_C.suave });
  texto(estMayus(x.periodo), M + 6, y + 12, { s: 12, b: true, c: EXP_C.marca });
  texto('FILTRO APLICADO', 120, y + 6, { s: 7, b: true, c: EXP_C.suave });
  texto(`${x.filtro} · ${estTextoEstados()}`, 120, y + 12, { s: 9.5 });
  texto('ORDEN DE LAS TABLAS', 215, y + 6, { s: 7, b: true, c: EXP_C.suave });
  texto(`Productos: ${EXP_COL_PROD[x.ordProd.col]} (${expDir(x.ordProd)})`, 215, y + 10.2, { s: 7.5 });
  texto(`Clientes: ${EXP_COL_CLI[x.ordCli.col]} (${expDir(x.ordCli)})`, 215, y + 13.8, { s: 7.5 });
  y += 22;

  // --- Indicadores (misma jerarquía que la web: el primero destacado)
  const k = expKpis(r), gap = 4, kw = (W - 2 * M - gap * 4) / 5;
  k.forEach(([lab, val], i) => {
    const kx = M + i * (kw + gap), prin = i === 0;
    if (prin) { doc.setFillColor(...rgb(EXP_C.marca)); doc.roundedRect(kx, y, kw, 22, 2.5, 2.5, 'F'); }
    else { doc.setFillColor(255, 255, 255); doc.setDrawColor(...rgb(EXP_C.borde)); doc.setLineWidth(0.3); doc.roundedRect(kx, y, kw, 22, 2.5, 2.5, 'FD'); }
    texto(lab, kx + 4, y + 7, { s: 8, c: prin ? '#ecd5e8' : EXP_C.suave });
    let fs = 15; doc.setFont('helvetica', 'bold'); doc.setFontSize(fs);
    while (doc.getTextWidth(val) > kw - 8 && fs > 8) { fs -= 0.5; doc.setFontSize(fs); }
    texto(val, kx + 4, y + 16.5, { s: fs, b: true, c: prin ? '#ffffff' : EXP_C.texto });
  });
  y += 28;
  if (r.pedidos_sin_ficha) {
    doc.setFillColor(255, 248, 230); doc.setDrawColor(243, 225, 166); doc.roundedRect(M, y, W - 2 * M, 8, 2, 2, 'FD');
    texto(`Atención: ${r.pedidos_sin_ficha} pedido(s) no están asociados a la ficha de un cliente: cuentan en facturación y pedidos, pero no en "Clientes".`, M + 4, y + 5.2, { s: 8.5, c: '#7a5b00' });
    y += 13;
  }

  // --- Gráficos lado a lado
  const gw = (W - 2 * M - 6) / 2, gh = gw * 460 / 1100 + 10;
  asegurar(gh + 4);
  [['Facturación por mes', x.graficos.facturacion], ['Pedidos por mes', x.graficos.pedidos]].forEach(([t, img], i) => {
    const gx = M + i * (gw + 6);
    doc.setDrawColor(...rgb(EXP_C.borde)); doc.setFillColor(255, 255, 255); doc.setLineWidth(0.3); doc.roundedRect(gx, y, gw, gh, 2.5, 2.5, 'FD');
    texto(t, gx + 5, y + 7, { b: true, s: 11 });
    doc.addImage(img, 'PNG', gx + 3, y + 10, gw - 6, (gw - 6) * 460 / 1100);
  });
  y += gh + 8;

  // --- Tablas
  const cab = (col, mapa, o) => ({ content: mapa[col.k], styles: { halign: col.n ? 'right' : 'left', textColor: o && o.col === col.k ? rgb(EXP_C.marca) : rgb(EXP_C.suave) } });
  const tabla = (columnas, mapa, orden, filas, anchoCols, pie) => {
    doc.autoTable({
      startY: y, margin: { left: M, right: M, top: TOP, bottom: PIE }, theme: 'plain',
      head: [columnas.map(c => c.k === '#' ? { content: '#', styles: { halign: 'left', textColor: rgb(EXP_C.suave) } } : cab(c, mapa, orden))],
      body: filas,
      ...(pie ? { foot: [pie], showFoot: 'lastPage', footStyles: { fillColor: rgb(EXP_C.lila), textColor: rgb(EXP_C.marca), fontStyle: 'bold', lineColor: rgb(EXP_C.marca), lineWidth: { top: 0.3 } } } : {}),
      styles: { font: 'helvetica', fontSize: 8.5, cellPadding: { top: 2.4, bottom: 2.4, left: 3, right: 3 }, textColor: rgb(EXP_C.texto), lineColor: rgb(EXP_C.fila), lineWidth: { bottom: 0.2 }, overflow: 'ellipsize' },
      headStyles: { fillColor: rgb(EXP_C.fondo), fontSize: 7.5, fontStyle: 'bold', lineColor: rgb(EXP_C.borde), lineWidth: { top: 0.3, bottom: 0.3 } },
      alternateRowStyles: { fillColor: [253, 252, 253] },
      columnStyles: anchoCols,
      showHead: 'everyPage', rowPageBreak: 'avoid'
    });
    y = doc.lastAutoTable.finalY + 9;
  };
  const num = (c) => ({ content: c, styles: { halign: 'right' } });
  const fuerte = (c, a) => ({ content: c, styles: { fontStyle: 'bold', halign: a || 'left' } });

  asegurar(40); titulo('Mes a mes', `${d.por_mes.length} mes(es)`);
  tabla([{ k: 'mes' }, { k: 'pedidos', n: 1 }, { k: 'facturacion', n: 1 }, { k: 'ticket_promedio', n: 1 }, { k: 'unidades', n: 1 }, { k: 'clientes', n: 1 }], EXP_COL_MES, x.ordMes,
    d.por_mes.map(m => [fuerte(estMes(m.mes)), num(estNum(m.pedidos)), num(formatearMonto(m.facturacion)), num(formatearMonto(m.ticket_promedio)), num(estNum(m.unidades)), num(estNum(m.clientes))]),
    {}, ['TOTAL', num(estNum(r.pedidos)), num(formatearMonto(r.facturacion)), num(formatearMonto(r.ticket_promedio)), num(estNum(r.unidades)), num(estNum(r.clientes))]);

  asegurar(40); titulo('Productos', `${d.top_productos.length} producto(s) · Ventas = pedidos en que aparece · Unidades = piezas sueltas`);
  tabla([{ k: '#' }, { k: 'producto' }, { k: 'ventas', n: 1 }, { k: 'unidades', n: 1 }, { k: 'clientes', n: 1 }], EXP_COL_PROD, x.ordProd,
    d.top_productos.length ? d.top_productos.map((p, i) => [{ content: String(i + 1), styles: { textColor: rgb(EXP_C.suave) } }, fuerte(p.producto), fuerte(estNum(p.pedidos), 'right'), num(estNum(p.unidades)), num(estNum(p.clientes))])
      : [[{ content: 'Sin productos asociados.', colSpan: 5 }]],
    { 0: { cellWidth: 14 }, 1: { cellWidth: 'auto' }, 2: { cellWidth: 32 }, 3: { cellWidth: 32 }, 4: { cellWidth: 32 } });

  asegurar(40); titulo('Clientes', `${d.top_clientes.length} cliente(s)`);
  tabla([{ k: '#' }, { k: 'codigo' }, { k: 'nombre' }, { k: 'pedidos', n: 1 }, { k: 'gasto', n: 1 }, { k: 'ticket', n: 1 }, { k: 'primero', n: 1 }, { k: 'ultimo', n: 1 }],
    { ...EXP_COL_CLI, codigo: 'Código' }, x.ordCli,
    d.top_clientes.map((c, i) => [{ content: String(i + 1), styles: { textColor: rgb(EXP_C.suave) } }, c.codigo || '', fuerte(c.nombre), num(estNum(c.pedidos)), fuerte(formatearMonto(c.gasto_total), 'right'), num(formatearMonto(c.ticket_promedio)), num(estFechaCorta(c.primer_pedido)), num(estFechaCorta(c.ultimo_pedido))]),
    { 0: { cellWidth: 12 }, 1: { cellWidth: 24 }, 3: { cellWidth: 22 }, 4: { cellWidth: 34 }, 5: { cellWidth: 34 }, 6: { cellWidth: 28 }, 7: { cellWidth: 28 } });

  // --- Cómo se calculan
  asegurar(14 + EXP_NOTAS.length * 5); titulo('Cómo se calculan estos números');
  EXP_NOTAS.forEach(n => { asegurar(7); texto('•', M + 1, y + 3, { s: 9, c: EXP_C.marca, b: true }); texto(n, M + 6, y + 3, { s: 8.5, w: W - 2 * M - 8, c: '#5b6478' }); y += 5.2; });

  // --- Membrete y pie en todas las páginas
  const n = doc.getNumberOfPages();
  for (let p = 1; p <= n; p++) {
    doc.setPage(p);
    doc.setFillColor(255, 255, 255); doc.rect(0, 0, W, 26, 'F');
    if (x.logo) doc.addImage(x.logo, 'PNG', M, 4, 17, 17);
    texto('PUCHIA', M + 21, 11.5, { s: 17, b: true, c: EXP_C.marca });
    texto('Cumpleaños y regalos personalizados · Mar del Plata', M + 21, 17, { s: 8, c: EXP_C.suave });
    texto('Estadísticas de pedidos', W - M, 11.5, { s: 15, b: true, a: 'right' });
    texto(`Generado el ${expFechaHora(x.generado)}`, W - M, 17, { s: 8, c: EXP_C.suave, a: 'right' });
    doc.setFillColor(...rgb(EXP_C.marca)); doc.rect(0, 23.2, W, 1.6, 'F');
    doc.setFillColor(...rgb(EXP_C.marca2)); doc.rect(W * 0.62, 23.2, W * 0.38, 1.6, 'F');
    doc.setDrawColor(...rgb(EXP_C.borde)); doc.setLineWidth(0.3); doc.line(M, H - 10, W - M, H - 10);
    texto(`Período: ${x.periodo} · ${estTextoEstados()}`, M, H - 5.5, { s: 7.5, c: EXP_C.suave });
    texto(`Página ${p} de ${n}`, W - M, H - 5.5, { s: 7.5, c: EXP_C.suave, a: 'right' });
  }
  doc.setProperties({ title: `Puchia - Estadísticas de pedidos (${x.periodo})`, author: 'Puchia', subject: 'Estadísticas de pedidos' });
  return doc.output('blob');
}

// =====================================================================  EXCEL
async function expArmarExcel(x) {
  const d = x.d, r = d.resumen;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Puchia'; wb.created = x.generado; wb.title = 'Estadísticas de pedidos';
  const argb = (hex) => 'FF' + hex.slice(1).toUpperCase();
  const fill = (hex) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: argb(hex) } });
  const linea = (hex) => ({ style: 'thin', color: { argb: argb(hex) } });
  const FUENTE = 'Calibri';
  const FMT_PESO = '"$" #,##0.00', FMT_NUM = '#,##0';
  const idLogo = x.logo ? wb.addImage({ base64: x.logo, extension: 'png' }) : null;
  const idFact = wb.addImage({ base64: x.graficos.facturacion, extension: 'png' });
  const idPed = wb.addImage({ base64: x.graficos.pedidos, extension: 'png' });

  // Hoja con membrete (logo + título + período) en las filas 1 a 4
  const hoja = (nombre, anchos, subtitulo) => {
    const ws = wb.addWorksheet(nombre, { views: [{ showGridLines: false }], properties: { tabColor: { argb: argb(EXP_C.marca) } },
      pageSetup: { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: .4, right: .4, top: .5, bottom: .6, header: .3, footer: .3 } },
      headerFooter: { oddFooter: `&L&8Puchia · Estadísticas de pedidos · ${x.periodo}&R&8Página &P de &N` } });
    ws.columns = anchos.map(w => ({ width: w }));
    const n = anchos.length;
    ws.getRow(1).height = 22; ws.getRow(2).height = 22; ws.getRow(3).height = 8; ws.getRow(4).height = 20;
    for (let c = 1; c <= n; c++) { for (const f of [1, 2]) ws.getCell(f, c).fill = fill('#ffffff'); ws.getCell(3, c).fill = fill(EXP_C.marca); }
    if (idLogo !== null) ws.addImage(idLogo, { tl: { col: 0.15, row: 0.1 }, ext: { width: 54, height: 54 } });
    const t = ws.getCell(1, 2); t.value = 'PUCHIA'; t.font = { name: FUENTE, size: 20, bold: true, color: { argb: argb(EXP_C.marca) } }; t.alignment = { vertical: 'middle', indent: 1 };
    const s = ws.getCell(2, 2); s.value = subtitulo; s.font = { name: FUENTE, size: 11, color: { argb: argb(EXP_C.suave) } }; s.alignment = { vertical: 'middle', indent: 1 };
    const g = ws.getCell(1, n); g.value = 'Estadísticas de pedidos'; g.font = { name: FUENTE, size: 15, bold: true, color: { argb: argb(EXP_C.texto) } }; g.alignment = { horizontal: 'right', vertical: 'middle' };
    const h = ws.getCell(2, n); h.value = `Generado el ${expFechaHora(x.generado)}`; h.font = { name: FUENTE, size: 10, color: { argb: argb(EXP_C.suave) } }; h.alignment = { horizontal: 'right', vertical: 'middle' };
    const p = ws.getCell(4, 1); p.value = `Período: ${estMayus(x.periodo)}  ·  ${x.filtro}  ·  ${estTextoEstados()}`;
    p.font = { name: FUENTE, size: 11, bold: true, color: { argb: argb(EXP_C.marca) } }; p.alignment = { vertical: 'middle' };
    return ws;
  };
  const encabezado = (ws, fila, titulos, derechas, activa) => {
    const row = ws.getRow(fila); row.height = 24;
    titulos.forEach((tx, i) => {
      const c = row.getCell(i + 1); c.value = tx.toUpperCase();
      c.font = { name: FUENTE, size: 9, bold: true, color: { argb: argb(i === activa ? EXP_C.marca : EXP_C.suave) } };
      c.fill = fill(EXP_C.fondo); c.alignment = { vertical: 'middle', horizontal: derechas.includes(i) ? 'right' : 'left', indent: 1 };
      c.border = { top: linea(EXP_C.borde), bottom: linea(EXP_C.borde) };
    });
  };
  const cuerpo = (ws, fila, valores, fmts, derechas, fuertes) => {
    const row = ws.getRow(fila); row.height = 20;
    valores.forEach((v, i) => {
      const c = row.getCell(i + 1); c.value = v;
      if (fmts[i]) c.numFmt = fmts[i];
      c.font = { name: FUENTE, size: 10.5, bold: fuertes.includes(i), color: { argb: argb(EXP_C.texto) } };
      c.alignment = { vertical: 'middle', horizontal: derechas.includes(i) ? 'right' : 'left', indent: 1 };
      c.border = { bottom: linea(EXP_C.fila) };
      if (fila % 2 === 0) c.fill = fill('#fdfcfd');
    });
  };
  const tabla = (ws, titulos, derechas, activa, filas, fmts, fuertes) => {
    encabezado(ws, 6, titulos, derechas, activa);
    filas.forEach((f, i) => cuerpo(ws, 7 + i, f, fmts, derechas, fuertes));
    ws.views = [{ showGridLines: false, state: 'frozen', ySplit: 6 }];
    ws.autoFilter = { from: { row: 6, column: 1 }, to: { row: 6 + Math.max(filas.length, 1), column: titulos.length } };
    ws.pageSetup.printTitlesRow = '1:6';
    return 7 + filas.length;
  };
  const dp = d.por_mes.length;
  const flecha = (o, mapa, col) => (o.col === col ? `${mapa[col]} ${o.dir === 'asc' ? '▲' : '▼'}` : mapa[col]);

  // ---------- Resumen
  const wr = hoja('Resumen', [11, 24, 24, 24, 24, 24, 24, 3], 'Cumpleaños y regalos personalizados · Mar del Plata');
  wr.mergeCells('A4:H4'); wr.pageSetup.fitToHeight = 1;
  let f = 6;
  const kpis = expKpis(r), numK = [r.facturacion, r.pedidos, r.ticket_promedio, r.unidades, r.clientes], fmtK = [FMT_PESO, FMT_NUM, FMT_PESO, FMT_NUM, FMT_NUM];
  wr.getRow(f).height = 20; wr.getRow(f + 1).height = 38;
  kpis.forEach(([lab], i) => {
    const prin = i === 0, a = wr.getCell(f, i + 2), b = wr.getCell(f + 1, i + 2);
    a.value = lab; a.font = { name: FUENTE, size: 10, color: { argb: argb(prin ? '#ecd5e8' : EXP_C.suave) } };
    b.value = numK[i]; b.numFmt = fmtK[i]; b.font = { name: FUENTE, size: 20, bold: true, color: { argb: argb(prin ? '#ffffff' : EXP_C.texto) } };
    for (const c of [a, b]) {
      c.fill = fill(prin ? EXP_C.marca : '#ffffff');
      c.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
      c.border = prin ? {} : { left: linea(EXP_C.borde), right: linea(EXP_C.borde), top: c === a ? linea(EXP_C.borde) : undefined, bottom: c === b ? linea(EXP_C.borde) : undefined };
    }
  });
  f += 3;
  if (r.pedidos_sin_ficha) {
    wr.mergeCells(f, 2, f, 7);
    const c = wr.getCell(f, 2); c.value = `⚠ ${r.pedidos_sin_ficha} pedido(s) no están asociados a la ficha de un cliente: cuentan en facturación y pedidos, pero no en "Clientes".`;
    c.font = { name: FUENTE, size: 10, color: { argb: argb('#7a5b00') } }; c.fill = fill('#fff8e6'); c.alignment = { vertical: 'middle', indent: 1, wrapText: true }; wr.getRow(f).height = 30;
    f += 2;
  }
  const secTit = (txt) => { const c = wr.getCell(f, 2); c.value = txt; c.font = { name: FUENTE, size: 13, bold: true, color: { argb: argb(EXP_C.texto) } }; for (let i = 2; i <= 7; i++) wr.getCell(f, i).border = { bottom: linea(EXP_C.borde) }; wr.getRow(f).height = 24; f++; };
  secTit('Facturación y pedidos por mes');
  wr.addImage(idFact, { tl: { col: 1, row: f - 1 }, br: { col: 4, row: f + 10 }, editAs: 'oneCell' });
  wr.addImage(idPed, { tl: { col: 4, row: f - 1 }, br: { col: 7, row: f + 10 }, editAs: 'oneCell' });
  f += 12;
  secTit('Filtro aplicado');
  const datosFiltro = [['Período', estMayus(x.periodo)], ['Tipo de filtro', x.filtro], ['Pedidos considerados', `${estEstados === 'entregados' ? 'Solo entregados' : 'Todos menos anulados'}, por fecha de pedido (hora Argentina)`],
    ['Orden de productos', `${EXP_COL_PROD[x.ordProd.col]} (${expDir(x.ordProd)})`], ['Orden de clientes', `${EXP_COL_CLI[x.ordCli.col]} (${expDir(x.ordCli)})`], ['Orden mes a mes', `${EXP_COL_MES[x.ordMes.col]} (${expDir(x.ordMes)})`]];
  datosFiltro.forEach(([a, b]) => {
    const ca = wr.getCell(f, 2), cb = wr.getCell(f, 3); wr.mergeCells(f, 3, f, 7);
    ca.value = a; ca.font = { name: FUENTE, size: 10, bold: true, color: { argb: argb(EXP_C.suave) } }; cb.value = b; cb.font = { name: FUENTE, size: 10.5, color: { argb: argb(EXP_C.texto) } };
    wr.getRow(f).height = 18; f++;
  });
  f++;
  secTit('Cómo se calculan estos números');
  EXP_NOTAS.forEach(n => { wr.mergeCells(f, 2, f, 7); const c = wr.getCell(f, 2); c.value = '•  ' + n; c.font = { name: FUENTE, size: 10, color: { argb: argb('#5b6478') } }; c.alignment = { wrapText: true, vertical: 'top' }; wr.getRow(f).height = n.length > 120 ? 30 : 18; f++; });

  // ---------- Mes a mes (con fila de totales)
  const wm = hoja('Mes a mes', [14, 14, 20, 20, 14, 14], `${dp} mes(es) en el período`);
  const tM = ['mes', 'pedidos', 'facturacion', 'ticket_promedio', 'unidades', 'clientes'];
  const finM = tabla(wm, tM.map(c => flecha(x.ordMes, EXP_COL_MES, c)), [1, 2, 3, 4, 5], tM.indexOf(x.ordMes.col),
    d.por_mes.map(m => [estMes(m.mes), m.pedidos, m.facturacion, m.ticket_promedio, m.unidades, m.clientes]), [null, FMT_NUM, FMT_PESO, FMT_PESO, FMT_NUM, FMT_NUM], [0]);
  const tot = wm.getRow(finM); tot.height = 24;
  ['TOTAL', r.pedidos, r.facturacion, r.ticket_promedio, r.unidades, r.clientes].forEach((v, i) => {
    const c = tot.getCell(i + 1); c.value = v; c.numFmt = [null, FMT_NUM, FMT_PESO, FMT_PESO, FMT_NUM, FMT_NUM][i] || undefined;
    c.font = { name: FUENTE, size: 10.5, bold: true, color: { argb: argb(EXP_C.marca) } }; c.fill = fill(EXP_C.lila);
    c.alignment = { vertical: 'middle', horizontal: i ? 'right' : 'left', indent: 1 }; c.border = { top: linea(EXP_C.marca) };
  });

  // ---------- Productos (todos)
  const wp = hoja('Productos', [11, 46, 14, 14, 14], `${d.top_productos.length} producto(s) · Ventas = pedidos en que aparece · Unidades = piezas sueltas`);
  const tP = ['producto', 'ventas', 'unidades', 'clientes'];
  tabla(wp, ['#', ...tP.map(c => flecha(x.ordProd, EXP_COL_PROD, c))], [0, 2, 3, 4], 1 + tP.indexOf(x.ordProd.col),
    d.top_productos.map((p, i) => [i + 1, p.producto, p.pedidos, p.unidades, p.clientes]), [FMT_NUM, null, FMT_NUM, FMT_NUM, FMT_NUM], [1, 2]);

  // ---------- Clientes (todos)
  const wc = hoja('Clientes', [11, 16, 40, 12, 20, 20, 15, 15], `${d.top_clientes.length} cliente(s)`);
  const tC = ['pedidos', 'gasto', 'ticket', 'primero', 'ultimo'];
  const aFecha = (iso) => (iso ? new Date(String(iso).slice(0, 10) + 'T00:00:00Z') : null);
  tabla(wc, ['#', 'Código', flecha(x.ordCli, EXP_COL_CLI, 'nombre'), ...tC.map(c => flecha(x.ordCli, EXP_COL_CLI, c))], [0, 3, 4, 5, 6, 7], x.ordCli.col === 'nombre' ? 2 : 3 + tC.indexOf(x.ordCli.col),
    d.top_clientes.map((c, i) => [i + 1, c.codigo || '', c.nombre, c.pedidos, c.gasto_total, c.ticket_promedio, aFecha(c.primer_pedido), aFecha(c.ultimo_pedido)]),
    [FMT_NUM, null, null, FMT_NUM, FMT_PESO, FMT_PESO, 'dd/mm/yyyy', 'dd/mm/yyyy'], [2, 4]);

  // ---------- Productos por mes (unidades de cada producto, mes a mes, dentro del filtro)
  if (d.productos_por_mes && d.productos_por_mes.length) {
    const meses = [...new Set(d.productos_por_mes.map(r => r.mes))].sort();
    const idx = new Map(d.productos_por_mes.map(r => [`${r.producto_id}|${r.mes}`, r.unidades]));
    const wx = hoja('Productos por mes', [11, 46, ...meses.map(() => 11), 13], 'Unidades de cada producto, mes a mes, dentro del período');
    const filas = d.top_productos.map((p, i) => {
      const u = meses.map(m => idx.get(`${p.producto_id}|${m}`) || 0);
      return [i + 1, p.producto, ...u, u.reduce((a, b) => a + b, 0)];
    });
    tabla(wx, ['#', 'Producto', ...meses.map(estMes), 'Total'], [0, ...meses.map((_, i) => i + 2), meses.length + 2], -1, filas, [FMT_NUM, null, ...meses.map(() => '#,##0;-#,##0;"·"'), FMT_NUM], [1, meses.length + 2]);
    wx.views = [{ showGridLines: false, state: 'frozen', xSplit: 2, ySplit: 6 }];
  }

  return new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
