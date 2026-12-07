// admin-planilla-stock.js — Planilla imprimible para controlar el stock físico.
// Lista materiales, insumos (con sus variantes: color, tamaño...) y productos con stock propio.
// Cada fila trae lo que figura en el sistema y un casillero vacío para anotar lo que se cuenta a mano.

function escPl(t) { return String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
const ordenEs = (a, b) => String(a).localeCompare(String(b), 'es', { sensitivity: 'base' });

async function planillaFetch(path) {
  const res = await fetch(`${API_BASE_URL}${path}`, { headers: { 'Authorization': `Bearer ${localStorage.getItem('puchia_admin_token')}` } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) throw new Error(data.error || data.message || `Error ${res.status}`);
  return data.data || [];
}

// Agrupa [{grupo, ...fila}] en [{titulo, filas}] ordenado por título y, dentro, por nombre
function planillaAgrupar(items) {
  const mapa = new Map();
  items.forEach(it => { if (!mapa.has(it.grupo)) mapa.set(it.grupo, []); mapa.get(it.grupo).push(it); });
  return [...mapa.entries()]
    .sort((a, b) => (a[0] === 'Sin clasificar') - (b[0] === 'Sin clasificar') || ordenEs(a[0], b[0]))
    .map(([titulo, filas]) => ({ titulo, filas: filas.sort((a, b) => ordenEs(a.item, b.item) || ordenEs(a.detalle, b.detalle)) }));
}

async function planillaArmarDatos(incluir) {
  const secciones = [];

  if (incluir.materiales) {
    const mats = await planillaFetch('/admin/materiales');
    secciones.push({
      titulo: 'Materiales', colItem: 'Material', colDetalle: 'Proveedor',
      grupos: planillaAgrupar(mats.map(m => ({ grupo: m.tipo || 'Sin clasificar', item: m.nombre, detalle: m.proveedor || '', sistema: Number(m.cantidad) || 0 })))
    });
  }

  if (incluir.insumos) {
    const insumos = await planillaFetch('/insumos');
    const filas = [];
    insumos.forEach(i => {
      const vars = i.insumo_variants || [];
      if (i.sin_variantes || !vars.length) {
        filas.push({ grupo: 'Sin variantes', item: i.nombre, detalle: '', sistema: Number(vars[0]?.cantidad_en_stock) || 0 });
      } else {
        vars.forEach(v => filas.push({ grupo: i.nombre + (i.tipo_variante ? ` (${i.tipo_variante})` : ''), item: i.nombre, detalle: v.nombre || '—', sistema: Number(v.cantidad_en_stock) || 0 }));
      }
    });
    // Los insumos con variantes van agrupados por insumo; los que no tienen, juntos al final
    const conVariantes = planillaAgrupar(filas.filter(f => f.grupo !== 'Sin variantes')).map(g => ({ ...g, filas: g.filas.sort((a, b) => ordenEs(a.detalle, b.detalle)) }));
    const sin = planillaAgrupar(filas.filter(f => f.grupo === 'Sin variantes'));
    secciones.push({ titulo: 'Insumos', colItem: 'Insumo', colDetalle: 'Variante (color, tamaño…)', grupos: [...conVariantes, ...sin.map(g => ({ ...g, titulo: 'Insumos sin variantes' }))] });
  }

  if (incluir.productos) {
    const prods = await planillaFetch('/admin/productos?limite=1000');
    const contables = prods.filter(p => p.stock_type === 'simple' && !p.es_combo && !p.tiene_opciones && p.controla_stock !== false && !(Number(p.stock_cantidad) >= 999999));
    secciones.push({
      titulo: 'Productos con stock propio', colItem: 'Producto', colDetalle: 'Zona',
      grupos: planillaAgrupar(contables.map(p => {
        const cats = p.categorias || [];
        return {
          grupo: cats[0]?.nombre || 'Sin clasificar',
          item: p.nombre,
          detalle: (typeof window.esProductoInsumos === 'function' && window.esProductoInsumos(p)) ? 'Insumos (negocios)' : '',
          sistema: Number(p.stock_cantidad) || 0
        };
      })),
      nota: 'Los productos que descuentan de un insumo, los que tienen opciones y los combos no figuran acá: su stock sale de los insumos y se controla en la sección Insumos.'
    });
  }
  return secciones;
}

function planillaHTML(secciones, { responsable }) {
  const fecha = new Date().toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const total = secciones.reduce((n, s) => n + s.grupos.reduce((m, g) => m + g.filas.length, 0), 0);
  const cuerpo = secciones.map(s => {
    const filasN = s.grupos.reduce((m, g) => m + g.filas.length, 0);
    let n = 0;
    const grupos = s.grupos.map(g => `
      <tbody>
        <tr class="grupo"><td colspan="5">${escPl(g.titulo)} <span>(${g.filas.length})</span></td></tr>
        ${g.filas.map(f => `<tr class="fila${n++ % 2 ? ' alt' : ''}">
          <td class="chk"><span></span></td>
          <td>${escPl(f.item)}</td>
          <td>${escPl(f.detalle)}</td>
          <td class="num">${f.sistema}</td>
          <td class="contado"></td>
        </tr>`).join('')}
      </tbody>`).join('');
    return `
      <section>
        <h2>${escPl(s.titulo)} <small>${filasN} ${filasN === 1 ? 'fila' : 'filas'}</small></h2>
        ${s.nota ? `<p class="nota">${escPl(s.nota)}</p>` : ''}
        <table>
          <thead><tr><th class="chk"></th><th>${escPl(s.colItem)}</th><th>${escPl(s.colDetalle)}</th><th class="num">En sistema</th><th class="contado-h">Contado</th></tr></thead>
          ${grupos || '<tbody><tr><td colspan="5" style="padding:12px;color:#888;">No hay ítems.</td></tr></tbody>'}
        </table>
      </section>`;
  }).join('');

  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Planilla de control de stock - ${fecha}</title>
<style>
  @page { size: A4; margin: 12mm 10mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: Arial, Helvetica, sans-serif; color: #111; font-size: 11px; margin: 0; }
  header { width: 168mm; display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #7f1f6e; padding-bottom: 8px; margin-bottom: 10px; }
  header h1 { margin: 0; font-size: 18px; color: #7f1f6e; }
  header .meta { text-align: right; font-size: 11px; line-height: 1.6; }
  header .meta b { display: inline-block; min-width: 150px; border-bottom: 1px solid #333; height: 14px; vertical-align: bottom; }
  .ayuda { width: 168mm; background: #f6edf4; border-left: 3px solid #7f1f6e; padding: 6px 10px; margin-bottom: 12px; font-size: 10.5px; }
  section { margin-bottom: 16px; }
  h2 { font-size: 14px; margin: 14px 0 6px; padding: 3px 8px; background: #7f1f6e; color: #fff; break-after: avoid; }
  h2 small { font-weight: normal; font-size: 10px; opacity: .85; margin-left: 6px; }
  .nota { font-size: 10px; color: #555; margin: 0 0 6px; }
  section { width: 168mm; }
  table { width: 168mm; table-layout: fixed; border-collapse: collapse; }
  th:nth-child(2) { width: 62mm; } th:nth-child(3) { width: 44mm; }
  td { overflow-wrap: anywhere; }
  tr.fila.alt td { background: #f0e4ee; }
  .extra { break-inside: avoid; }
  thead { display: table-header-group; }
  th { text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: .3px; border-bottom: 1.5px solid #333; padding: 4px 6px; }
  td { padding: 0 6px; height: 24px; border-bottom: 1px solid #ccc; }
  tr.grupo td { background: #d9c0d4; font-weight: bold; font-size: 11px; height: 20px; border-bottom: 1px solid #b9a1b4; break-after: avoid; }
  tr.grupo span { font-weight: normal; color: #666; }
  tr.fila { break-inside: avoid; }
  .chk { width: 7mm; padding: 0 2px 0 4px; }
  .chk span { display: inline-block; width: 11px; height: 11px; border: 1.2px solid #333; vertical-align: middle; }
  .num { width: 22mm; text-align: center; font-weight: bold; font-size: 12px; }
  .contado, .contado-h { width: 33mm; border-left: 1px solid #333; border-right: 1px solid #333; text-align: center; }
  th.contado-h { border-bottom: 1.5px solid #333; }
  .firma { width: 168mm; overflow: hidden; white-space: nowrap; margin-top: 18px; font-size: 11px; }
  footer { width: 168mm; margin-top: 10px; font-size: 9.5px; color: #777; text-align: center; }
  @media screen { body { max-width: 820px; margin: 16px auto; padding: 0 12px; } }
</style></head><body>
<header>
  <div><h1>Puchia · Planilla de control de stock</h1><div>${total} ${total === 1 ? 'fila' : 'filas'} para contar</div></div>
  <div class="meta">Fecha: <b>${fecha}</b><br>Controló: <b>${escPl(responsable)}</b></div>
</header>
<div class="ayuda"><b>Cómo usarla:</b> contá lo que hay en el lugar y anotá el número en la columna <b>Contado</b>. Tildá el casillero cuando termines cada fila. La columna <b>En sistema</b> es lo que figura hoy en el panel (${fecha}). Si no coinciden, corregí la cantidad en el panel después de revisar.</div>
${cuerpo}
<section class="extra">
  <h2>Ítems nuevos o que faltan en la lista</h2>
  <table>
    <thead><tr><th class="chk"></th><th>Ítem</th><th>Variante / detalle</th><th class="num">En sistema</th><th class="contado-h">Contado</th></tr></thead>
    <tbody>${'<tr class="fila"><td class="chk"><span></span></td><td></td><td></td><td class="num"></td><td class="contado"></td></tr>'.repeat(8)}</tbody>
  </table>
</section>
<div class="firma">Observaciones: ______________________________________________________________________________________________</div>
<footer>Planilla generada desde el panel de Puchia el ${fecha}. Las cantidades "En sistema" son las del momento de imprimir.</footer>
</body></html>`;
}

async function imprimirPlanillaStock() {
  const incluir = {
    materiales: document.getElementById('plMateriales')?.checked,
    insumos: document.getElementById('plInsumos')?.checked,
    productos: document.getElementById('plProductos')?.checked
  };
  if (!incluir.materiales && !incluir.insumos && !incluir.productos) {
    puchiaAlert('Elegí al menos una sección para imprimir', 'warning');
    return;
  }
  const responsable = (document.getElementById('plResponsable')?.value || '').trim();
  const estado = document.getElementById('plEstado');
  const boton = document.getElementById('plImprimirBtn');
  // La ventana se abre antes de pedir datos, si no el navegador la bloquea como popup
  const ventana = window.open('', '_blank');
  if (!ventana) { puchiaAlert('El navegador bloqueó la ventana. Permití las ventanas emergentes para este sitio y probá de nuevo.', 'warning'); return; }
  ventana.document.write('<p style="font-family:Arial;padding:20px;">Armando la planilla…</p>');
  try {
    if (boton) boton.disabled = true;
    if (estado) estado.textContent = 'Armando la planilla…';
    const secciones = await planillaArmarDatos(incluir);
    ventana.document.open();
    ventana.document.write(planillaHTML(secciones, { responsable }));
    ventana.document.close();
    ventana.focus();
    setTimeout(() => ventana.print(), 400);
    if (estado) estado.textContent = '';
  } catch (error) {
    console.error('Error armando la planilla:', error);
    ventana.close();
    if (estado) estado.textContent = '';
    puchiaAlert('No se pudo armar la planilla: ' + error.message, 'error');
  } finally {
    if (boton) boton.disabled = false;
  }
}
