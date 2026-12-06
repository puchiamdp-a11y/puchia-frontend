/* ADMIN-PEDIDOS-HISTORICOS.JS - Plantilla e importación de pedidos HISTÓRICOS (ya entregados)
   Una fila por pedido. Los productos se vinculan con el catálogo de la web (para las estadísticas), pero NO se
   mueve stock, ni insumos, ni caja: todos se cargan como ENTREGADOS.
   Primero se SIMULA (el servidor valida todo y muestra un resumen); recién después de confirmar se guarda.
   Reutiliza ayudantes de admin-caja.js y admin-ordenes-io.js (se carga después de esos archivos). */

const HIST_COLUMNAS = [
  'Código cliente', 'Fecha pedido (DD-MM-AA)', 'Nombre completo', 'WhatsApp', 'Productos',
  'Productos que ya no vendo', 'Nota del pedido', 'Seña', 'Pago restante', 'Total'
];
const HIST_OBLIGATORIAS = ['Código cliente', 'Fecha pedido (DD-MM-AA)', 'Nombre completo', 'WhatsApp', 'Seña', 'Pago restante', 'Total'];
let histPendiente = null;

function histExportarPlantilla() {
  const hoja = XLSX.utils.aoa_to_sheet([HIST_COLUMNAS]);
  hoja['!cols'] = [14, 22, 26, 14, 60, 34, 26, 10, 14, 10].map(wch => ({ wch }));
  const ejemplo = XLSX.utils.aoa_to_sheet([HIST_COLUMNAS,
    ['J0001', '15-03-24', 'Ana Pérez', '2235551234', '1 Cuadro 20x30 NEGRO', '', 'SOLO IMPRIMIR', 5000, 5000, 10000],
    ['J0002', '02-06-24', 'Luis Gómez', '2234445555', '20 Bolsitas con Solapa + 30 Impresiones a obra a color + 17 Fotos Props', '', 'REVELACION', 12000, 8000, 20000],
    ['J0001', '30-04-25', 'Ana Pérez', '2235551234', '2 Planchas A4 Filmilo', '3 Taza vieja modelo 2023', 'DISEÑO', 4000, 4000, 8000]]);
  ejemplo['!cols'] = hoja['!cols'];
  const ayuda = XLSX.utils.aoa_to_sheet([
    ['CÓMO COMPLETAR LA HOJA "Pedidos" (una fila por pedido, todos ENTREGADOS)'], [''],
    ['Código cliente', 'Código del cliente en la web (J0001, K0010, P0003…). El cliente tiene que existir: cargá primero los clientes.'],
    ['Fecha pedido', 'DD-MM-AA, ej: 15-03-24 (se lee como 2024). También acepta DD/MM/AAAA o una celda de fecha de Excel.'],
    ['Nombre completo', 'Se compara con el nombre de la ficha para detectar códigos mal puestos.'],
    ['WhatsApp', '10 dígitos: código de área SIN 0 y SIN 15 (ej: 2235551234). Sin +54, espacios ni guiones. Debe ser el mismo que el de la ficha.'],
    ['Productos', 'Cantidad + nombre EXACTO del producto como figura en la web, separados con +. Ej: 20 Bolsitas con Solapa + 30 Impresiones a obra a color'],
    ['', 'Si el producto tiene opción (color, marco…), escribila después del nombre como figura en la web. El motivo (REVELACION…) va en "Nota del pedido".'],
    ['Productos que ya no vendo', 'Texto libre para productos que ya no existen. Va a las notas y NO cuenta en "más vendidos".'],
    ['Nota del pedido', 'Texto libre: motivo o aclaración.'],
    ['Seña / Pago restante / Total', 'Números sin $ ni puntos de miles. El Total debe ser igual a Seña + Pago restante.'],
    [''], ['Qué hace la importación'],
    ['Estado', 'Todos se cargan ENTREGADOS (no quedan pendientes). No se carga fecha de entrega.'],
    ['Stock, insumos y caja', 'No se tocan: ni se descuentan ni se generan movimientos.'],
    ['Antes de guardar', 'Se simula: se muestran errores fila por fila y un resumen. No se guarda hasta que confirmes. Es todo o nada.'],
    ['Duplicados', 'Si un pedido ya está cargado (mismo cliente, día y total) se avisa.'],
    ['Deshacer', 'El menú tiene "Deshacer históricos": borra solo estos pedidos, sin tocar clientes ni caja.']
  ]);
  ayuda['!cols'] = [{ wch: 28 }, { wch: 120 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, hoja, 'Pedidos');
  XLSX.utils.book_append_sheet(wb, ejemplo, 'Ejemplo');
  XLSX.utils.book_append_sheet(wb, ayuda, 'Ayuda');
  XLSX.writeFile(wb, 'plantilla_pedidos_historicos.xlsx');
}

function histImportar() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.xlsx,.xls';
  input.onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const wb = XLSX.read(ev.target.result, { type: 'array' });
        const hoja = wb.Sheets['Pedidos'] || wb.Sheets[wb.SheetNames[0]];
        const filas = XLSX.utils.sheet_to_json(hoja, { header: 1, defval: '', blankrows: true, raw: true });
        histProcesar(filas);
      } catch (error) {
        console.error('❌ Error leyendo Excel de pedidos históricos:', error);
        mostrarErroresImportacionCaja(['No se pudo leer el archivo. Verificá que sea un Excel (.xlsx) válido.']);
      }
    };
    reader.readAsArrayBuffer(file);
  };
  input.click();
}

// Devuelve 'AAAA-MM-DD' o null. Acepta DD-MM-AA, DD/MM/AAAA, AAAA-MM-DD y la celda de fecha de Excel (número).
function histParsearFecha(valor) {
  let y, m, d;
  if (typeof valor === 'number') {
    const f = XLSX.SSF.parse_date_code(valor);
    if (!f) return null;
    ({ y, m, d } = f);
  } else {
    const txt = String(valor ?? '').trim();
    let r = txt.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2}|\d{4})$/);
    if (r) { d = +r[1]; m = +r[2]; y = r[3].length === 2 ? 2000 + +r[3] : +r[3]; }
    else if ((r = txt.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) { y = +r[1]; m = +r[2]; d = +r[3]; }
    else return null;
  }
  const f = new Date(Date.UTC(y, m - 1, d));
  if (f.getUTCFullYear() !== y || f.getUTCMonth() !== m - 1 || f.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

// El WhatsApp se envía TAL CUAL: si Excel lo guardó como número, se pasa a texto sin tocar los dígitos.
function histTexto(v) {
  return typeof v === 'number' ? String(v) : String(v ?? '').trim();
}

function histProcesar(filas) {
  if (filas.length === 0) { mostrarErroresImportacionCaja(['El archivo está vacío.']); return; }

  const encabezado = filas[0].map(cajaNormalizar);
  const indice = {};
  HIST_COLUMNAS.forEach(col => { indice[col] = encabezado.indexOf(cajaNormalizar(col)); });
  const faltantes = HIST_OBLIGATORIAS.filter(col => indice[col] === -1);
  if (faltantes.length > 0) {
    mostrarErroresImportacionCaja([`Faltan columnas en el encabezado: ${faltantes.join(', ')}.`, 'Usá "Plantilla histórico" para obtener el formato correcto.']);
    return;
  }

  const datos = filas.slice(1).map((celdas, i) => ({ celdas, numFila: i + 2 }))
    .filter(({ celdas }) => celdas.some(c => String(c ?? '').trim() !== ''));
  if (datos.length === 0) { mostrarErroresImportacionCaja(['El archivo no tiene filas para importar.']); return; }

  const celda = (celdas, col) => indice[col] >= 0 ? celdas[indice[col]] : '';
  const errores = [];
  const pedidos = [];

  datos.forEach(({ celdas, numFila }) => {
    const fallas = [];
    const fecha = histParsearFecha(celda(celdas, 'Fecha pedido (DD-MM-AA)'));
    if (!fecha) fallas.push('fecha inválida (usá DD-MM-AA, ej: 15-03-24)');

    const sena = cajaParsearMonto(celda(celdas, 'Seña'));
    const resto = cajaParsearMonto(celda(celdas, 'Pago restante'));
    const total = cajaParsearMonto(celda(celdas, 'Total'));
    if (!Number.isFinite(sena)) fallas.push('seña inválida');
    if (!Number.isFinite(resto)) fallas.push('pago restante inválido');
    if (!Number.isFinite(total)) fallas.push('total inválido');

    if (fallas.length > 0) { errores.push(`Fila ${numFila}: ${fallas.join(', ')}`); return; }
    pedidos.push({
      fila: numFila,
      codigo: histTexto(celda(celdas, 'Código cliente')),
      fecha,
      nombre: histTexto(celda(celdas, 'Nombre completo')),
      whatsapp: histTexto(celda(celdas, 'WhatsApp')),
      productos: histTexto(celda(celdas, 'Productos')),
      productos_discontinuados: histTexto(celda(celdas, 'Productos que ya no vendo')),
      nota: histTexto(celda(celdas, 'Nota del pedido')),
      sena, resto, total
    });
  });

  if (errores.length > 0) { mostrarErroresImportacionCaja(errores); return; }
  histPendiente = pedidos;
  histSimular();
}

async function histLlamar(ruta, cuerpo) {
  const response = await fetch(`${API_BASE_URL}${ruta}`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${localStorage.getItem('puchia_admin_token')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpo || {})
  });
  const data = await response.json().catch(() => ({}));
  return { response, data };
}

// Se simula en un solo envío (el servidor valida TODO junto y no guarda nada)
async function histSimular() {
  cajaAbrirModal('<p style="margin:0;">Validando el archivo…</p>');
  try {
    const { response, data } = await histLlamar('/admin/ordenes/historicas/importar', { pedidos: histPendiente, simular: true });
    if (!response.ok) {
      mostrarErroresImportacionCaja(Array.isArray(data.detalles) ? data.detalles : [data.error || 'No se pudo validar el archivo']);
      return;
    }
    histMostrarResumen(data.data);
  } catch (error) {
    console.error('❌ Error validando pedidos históricos:', error);
    cerrarModalImportacionCaja();
    alert('Error al conectar con el servidor. No se importó nada.');
  }
}

function histMostrarResumen(r) {
  histNoReconocidos = r.lineas_no_reconocidas || [];
  histRepetidos = r.duplicadas_detalle || [];
  const anios = Object.entries(r.por_anio).sort().map(([a, n]) => `<strong>${n}</strong> en ${a}`).join(' · ');
  const top = (r.top_productos || []).slice(0, 5).map(p => `<li>${cajaEscape(p.producto)}: <strong>${p.unidades}</strong> u.</li>`).join('');
  const muestra = (r.muestra || []).map(m => `
    <div style="padding:6px 0; border-top:1px solid #eee;">
      <strong>Fila ${m.fila}</strong> · ${cajaEscape(m.fecha)} · ${cajaEscape(m.cliente)} · ${formatearMonto(m.total)}<br>
      <span style="color:#555;">${m.productos.length ? m.productos.map(cajaEscape).join('<br>') : '(sin productos del catálogo)'}</span>
    </div>`).join('');
  const dup = r.duplicadas + r.duplicadas_en_archivo;
  const nuevos = `<div style="background:#eef7ee;border:1px solid #cfe8cf;border-radius:8px;padding:10px 14px;margin-bottom:14px;font-size:13px;">
      👤 <strong>${r.clientes_nuevos || 0}</strong> cliente(s) <strong>nuevo(s)</strong> se van a crear con este archivo y <strong>${r.clientes_existentes || 0}</strong> ya existen (el pedido se suma a su historial por teléfono).
      ${(r.ejemplos_clientes_nuevos || []).length ? `<div style="color:#555;margin-top:4px;">Ej.: ${r.ejemplos_clientes_nuevos.map(cajaEscape).join(' · ')}</div>` : ''}</div>`;
  const notas = r.lineas_a_notas > 0 ? `<details open style="background:#fff8e6;border:1px solid #ffe3a3;border-radius:8px;padding:10px 14px;margin-bottom:14px;font-size:13px;">
      <summary style="cursor:pointer;"><strong>${r.lineas_a_notas}</strong> línea(s) no coinciden con un producto de la web y van a las <strong>notas</strong> (${r.total_no_reconocidos_distintos} texto(s) distinto(s)). <strong>Revisá que no haya errores de tipeo:</strong> un producto mal escrito no suma a las estadísticas.</summary>
      <button class="btn btn-secondary" style="margin-top:8px;" onclick="histExportarNoReconocidos()">📥 Descargar en Excel (con la fila de tu archivo)</button>
      <div style="max-height:200px;overflow:auto;margin-top:8px;">${(r.no_reconocidos || []).map(x => `<div style="padding:3px 0;border-top:1px solid #f0e2bd;"><strong>${x.veces}×</strong> ${cajaEscape(x.texto)} <span style="color:#777;">— ${cajaEscape(x.motivo)}</span>${x.sugerencia ? ` <span style="color:#a05a00;">¿Será "${cajaEscape(x.sugerencia)}"?</span>` : ''}</div>`).join('')}</div></details>` : '';
  const avisosHtml = r.total_avisos > 0 ? `<details style="background:#f5f5f5;border-radius:8px;padding:10px 14px;margin-bottom:14px;font-size:12px;">
      <summary style="cursor:pointer;"><strong>${r.total_avisos}</strong> aviso(s) para revisar (no frenan la carga)</summary>
      <div style="max-height:160px;overflow:auto;margin-top:6px;">${(r.avisos || []).map(a => `<div style="padding:2px 0;">${cajaEscape(a)}</div>`).join('')}${r.total_avisos > (r.avisos || []).length ? `<div>… y ${r.total_avisos - r.avisos.length} más</div>` : ''}</div></details>` : '';
  const aviso = dup > 0 ? `<details open style="background:#fff3cd;border:1px solid #ffe69c;border-radius:8px;padding:10px 14px;margin-bottom:14px;font-size:13px;">
      <summary style="cursor:pointer;">⚠️ <strong>${r.duplicadas}</strong> pedido(s) ya están cargados y <strong>${r.duplicadas_en_archivo}</strong> se repiten dentro del archivo (mismo cliente, día y total). Si confirmás, se van a <strong>duplicar</strong>. Puede ser un error de copiado o dos pedidos iguales de verdad: revisalos.</summary>
      <button class="btn btn-secondary" style="margin-top:8px;" onclick="histExportarRepetidos()">📥 Descargar la lista en Excel</button>
      <div style="max-height:200px;overflow:auto;margin-top:8px;">${(r.duplicadas_detalle || []).map(x => `<div style="padding:3px 0;border-top:1px solid #f0e2bd;"><strong>Fila ${x.fila}</strong> · ${cajaEscape(x.cliente)} · ${cajaEscape(x.fecha)} · ${formatearMonto(x.total)} <span style="color:#777;">— ${cajaEscape(x.motivo)}</span></div>`).join('')}${(r.duplicadas_detalle || []).length < dup ? '<div style="color:#777;">… hay más; descargá el Excel.</div>' : ''}</div></details>` : '';

  cajaAbrirModal(`
    <h2 style="margin:0 0 14px; color:#7f1f6e;">Confirmar importación de pedidos históricos</h2>
    <div style="display:flex; gap:10px; margin-bottom:14px;">
      <div style="flex:1; background:#f5f5f5; border-radius:8px; padding:12px; text-align:center;"><div style="font-size:26px;font-weight:700;color:#7f1f6e;">${r.pedidos}</div><div style="color:#666;font-size:12px;">pedidos</div></div>
      <div style="flex:1; background:#f5f5f5; border-radius:8px; padding:12px; text-align:center;"><div style="font-size:18px;font-weight:700;color:#7f1f6e;padding-top:5px;">${formatearMonto(r.total)}</div><div style="color:#666;font-size:12px;padding-top:3px;">suma de totales</div></div>
      <div style="flex:1; background:#f5f5f5; border-radius:8px; padding:12px; text-align:center;"><div style="font-size:26px;font-weight:700;color:#7f1f6e;">${r.clientes}</div><div style="color:#666;font-size:12px;">clientes</div></div>
    </div>
    <div style="background:#f9f9f9;border-radius:8px;padding:12px 14px;margin-bottom:14px;font-size:13px;line-height:1.7;">
      📅 ${anios}<br>
      📦 <strong>${r.unidades}</strong> unidades en <strong>${r.lineas_de_producto}</strong> líneas · <strong>${r.productos_distintos}</strong> productos distintos<br>
      🗒️ <strong>${r.pedidos_con_productos_discontinuados}</strong> pedido(s) con productos que no están en la web (quedan en las notas)${r.pedidos_solo_discontinuados ? ` · <strong>${r.pedidos_solo_discontinuados}</strong> solo con esos productos` : ''}
      ${top ? `<br><br>Más vendidos en este archivo:<ul style="margin:4px 0 0;padding-left:20px;">${top}</ul>` : ''}
    </div>
    <details style="margin-bottom:14px;font-size:12px;"><summary style="cursor:pointer;">Cómo se entendieron las primeras filas (revisalas)</summary>${muestra}</details>
    ${nuevos}
    ${notas}
    ${avisosHtml}
    ${aviso}
    <p style="font-size:12px;color:#666;margin:0 0 14px;">Se cargan como <strong>ENTREGADOS</strong>. No descuentan stock ni insumos y no generan movimientos de caja.</p>
    <div style="display:flex;gap:12px;">
      <button class="btn btn-secondary" style="flex:1;" onclick="histCancelar()">Cancelar</button>
      <button id="btnConfirmarHist" class="btn btn-primary" style="flex:1;" onclick="histEjecutar(${dup > 0})">${dup > 0 ? 'Importar igual' : 'Confirmar importación'}</button>
    </div>`);
}

let histNoReconocidos = [];
let histRepetidos = [];
function histExportarNoReconocidos() {
  const filas = histNoReconocidos.map(x => ({ 'Fila de tu Excel': x.fila, 'Código cliente': x.codigo, 'Nombre': x.nombre, 'Fecha': x.fecha, 'Texto que no se reconoció': x.texto, 'Motivo': x.motivo, '¿Será?': x.sugerencia || '' }));
  const ws = XLSX.utils.json_to_sheet(filas);
  ws['!cols'] = [{ wch: 14 }, { wch: 14 }, { wch: 26 }, { wch: 12 }, { wch: 60 }, { wch: 40 }, { wch: 40 }];
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'No reconocidos');
  XLSX.writeFile(wb, `pedidos_no_reconocidos_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

function histExportarRepetidos() {
  const filas = histRepetidos.map(x => ({ 'Fila de tu Excel': x.fila, 'Es igual a la fila': x.repetida_de_fila || '(ya cargado en el sistema)', 'Cliente': x.cliente, 'Fecha': x.fecha, 'Total': x.total, 'Motivo': x.motivo }));
  const ws = XLSX.utils.json_to_sheet(filas);
  ws['!cols'] = [{ wch: 14 }, { wch: 22 }, { wch: 36 }, { wch: 12 }, { wch: 12 }, { wch: 40 }];
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Pedidos repetidos');
  XLSX.writeFile(wb, `pedidos_repetidos_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

function histCancelar() { histPendiente = null; cerrarModalImportacionCaja(); }

async function histEjecutar(confirmarDuplicados) {
  if (!histPendiente) return;
  const boton = document.getElementById('btnConfirmarHist');
  if (boton) { boton.disabled = true; boton.textContent = 'Importando…'; }
  try {
    // Un solo envío = todo o nada (el servidor guarda en una única transacción)
    const { response, data } = await histLlamar('/admin/ordenes/historicas/importar', { pedidos: histPendiente, confirmar_duplicados: confirmarDuplicados });
    if (!response.ok) {
      mostrarErroresImportacionCaja(Array.isArray(data.detalles) ? data.detalles : [data.error || 'Error al importar']);
      return;
    }
    histPendiente = null;
    cerrarModalImportacionCaja();
    alert(`✅ ${data.data.insertadas} pedidos históricos importados.\nNo se tocó stock, insumos ni caja.`);
    if (typeof loadAllOrders === 'function') loadAllOrders();
    if (typeof listarClientes === 'function') listarClientes();
  } catch (error) {
    console.error('❌ Error importando pedidos históricos:', error);
    if (boton) { boton.disabled = false; boton.textContent = confirmarDuplicados ? 'Importar igual' : 'Confirmar importación'; }
    alert('Error al conectar con el servidor. No se importó nada.');
  }
}

// ==================== DESHACER (solo pedidos históricos HIS-) ====================
async function histDeshacer() {
  try {
    const { response, data } = await histLlamar('/admin/ordenes/historicas/deshacer', { simular: true });
    if (!response.ok) { alert(data.error || 'No se pudo consultar'); return; }
    const r = data.data;
    if (r.pedidos === 0) { alert('No hay pedidos históricos cargados para deshacer.'); return; }
    cajaAbrirModal(`
      <h2 style="margin:0 0 12px;color:#c5221f;">Deshacer pedidos históricos</h2>
      <p style="font-size:13px;color:#555;margin:0 0 12px;">Se van a borrar <strong>definitivamente ${r.pedidos}</strong> pedido(s) históricos (código HIS-).</p>
      <div style="background:#f9f9f9;border-radius:8px;padding:10px 14px;margin-bottom:14px;font-size:12px;color:#555;line-height:1.6;">
        ✅ No se tocan los clientes, la caja, el stock ni los insumos.<br>
        ${r.omitidos_por_caja ? `✅ ${r.omitidos_por_caja} pedido(s) se conservan porque tienen movimientos de caja.<br>` : ''}
      </div>
      <label style="font-size:12px;color:#555;">Para confirmar, escribí <strong>BORRAR</strong>:</label>
      <input id="inputConfirmarHist" type="text" autocomplete="off" style="width:100%;margin:6px 0 16px;">
      <div style="display:flex;gap:12px;">
        <button class="btn btn-secondary" style="flex:1;" onclick="cerrarModalImportacionCaja()">Cancelar</button>
        <button id="btnDeshacerHist" class="btn btn-danger" style="flex:1;" disabled onclick="histEjecutarDeshacer()">Borrar definitivamente</button>
      </div>`);
    document.getElementById('inputConfirmarHist').addEventListener('input', (e) => {
      document.getElementById('btnDeshacerHist').disabled = e.target.value.trim().toUpperCase() !== 'BORRAR';
    });
  } catch (error) {
    console.error('❌ Error consultando pedidos históricos:', error);
    alert('Error al conectar con el servidor.');
  }
}

async function histEjecutarDeshacer() {
  const boton = document.getElementById('btnDeshacerHist');
  if (boton) { boton.disabled = true; boton.textContent = 'Borrando…'; }
  try {
    const { response, data } = await histLlamar('/admin/ordenes/historicas/deshacer', { confirmar: true });
    cerrarModalImportacionCaja();
    if (!response.ok) { alert(data.error || 'No se pudo deshacer'); return; }
    alert(`✅ ${data.message}`);
    if (typeof loadAllOrders === 'function') loadAllOrders();
  } catch (error) {
    console.error('❌ Error deshaciendo pedidos históricos:', error);
    alert('Error al conectar con el servidor.');
  }
}
