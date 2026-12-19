// Flujo K · Gastos y saldos para enviar por correo o guardar en PDF (decisión de Valeria, 19 dic 2026).
// Sirve para cobrar o pagar después, aunque alguien ya haya salido del grupo o eliminado su cuenta.
// Usa los nombres reales (no «Tú»): el documento es para enviarlo a otras personas.
import { saldosNetos, deudasSimplificadas } from './balances';
import { esMultimoneda, deudasUnificadasRestantes, monedaDe } from './cambio';
import { todosLosMiembros, nombreMiembro } from './miembros';
import { formatearMonto, formatearFecha } from './formato';

const MAX_CORREO = 40; // [SUPUESTO] los enlaces mailto: se cortan si el texto es muy largo; el detalle completo va en el PDF
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Lo que se cuenta de un grupo: saldos (quién le debe a quién), gastos y pagos confirmados. */
export function resumenGrupo({ grupo, gastos, pagos, unificaciones = [] }, t, idioma) {
  const nombre = (id) => nombreMiembro(grupo, id, t);
  const m = (v, moneda) => formatearMonto(v, idioma, moneda ?? grupo.moneda);
  const saldos = [];
  if (esMultimoneda(grupo, gastos, unificaciones)) {
    // Viaje: deudas ya unificadas (en la moneda de quien cobra) + lo que falta unificar, por persona y moneda.
    for (const d of deudasUnificadasRestantes(unificaciones, pagos)) saldos.push(t('exportar.deuda', { de: nombre(d.de), para: nombre(d.para), monto: m(d.monto, d.moneda) }));
    const sinUnificar = gastos.filter((g) => !unificaciones.some((u) => u.gastosIds.includes(g.id)));
    if (sinUnificar.length) {
      for (const p of todosLosMiembros(grupo)) {
        const r = {};
        for (const g of sinUnificar) {
          const mon = monedaDe(g, grupo.moneda);
          r[mon] = (r[mon] ?? 0) + (g.pagadoPor === p.id ? g.monto : 0) - (g.partes?.[p.id] ?? 0);
        }
        for (const [mon, v] of Object.entries(r)) {
          if (v) saldos.push(t(v < 0 ? 'exportar.personaDebe' : 'exportar.personaLeDeben', { nombre: nombre(p.id), monto: m(Math.abs(v), mon) }) + ` (${t('exportar.sinUnificar')})`);
        }
      }
    }
  } else {
    const neto = saldosNetos(todosLosMiembros(grupo), gastos, pagos);
    for (const d of deudasSimplificadas(neto)) saldos.push(t('exportar.deuda', { de: nombre(d.de), para: nombre(d.para), monto: m(d.monto) }));
  }
  const porConfirmar = pagos.filter((p) => p.estado === 'por_confirmar')
    .map((p) => t('exportar.pagoPorConfirmar', { de: nombre(p.de), para: nombre(p.para), monto: m(p.monto, p.moneda) }));
  const filasGastos = [...gastos].sort((a, b) => a.fecha.localeCompare(b.fecha)).map((g) => ({
    fecha: formatearFecha(g.fecha, idioma, { day: 'numeric', month: 'short', year: 'numeric' }),
    descripcion: g.descripcion, pago: nombre(g.pagadoPor), monto: m(g.monto, monedaDe(g, grupo.moneda)),
    partes: Object.entries(g.partes ?? {}).filter(([, v]) => v > 0).map(([id, v]) => `${nombre(id)} ${m(v, monedaDe(g, grupo.moneda))}`).join(', '),
  }));
  const filasPagos = pagos.filter((p) => p.estado === 'confirmado').map((p) => ({
    fecha: formatearFecha(p.resueltoEn ?? p.creadoEn, idioma, { day: 'numeric', month: 'short', year: 'numeric' }),
    texto: t('exportar.pagoLinea', { de: nombre(p.de), para: nombre(p.para), monto: m(p.monto, p.moneda) }),
  }));
  return { nombre: grupo.nombre, saldos, porConfirmar, gastos: filasGastos, pagos: filasPagos };
}

/** Asunto, texto (para el correo) y HTML (para el PDF) de uno o varios grupos. */
export function documentoGastos(resumenes, t, idioma) {
  const fecha = formatearFecha(new Date().toISOString(), idioma, { day: 'numeric', month: 'long', year: 'numeric' });
  const asunto = resumenes.length === 1 ? t('exportar.asunto', { grupo: resumenes[0].nombre }) : t('exportar.asuntoVarios');
  const generado = t('exportar.generado', { fecha });

  const texto = [asunto, generado, ''];
  for (const r of resumenes) {
    if (resumenes.length > 1) texto.push(`— ${r.nombre} —`);
    texto.push(`${t('exportar.saldos')}:`, ...(r.saldos.length ? r.saldos.map((s) => `• ${s}`) : [`• ${t('exportar.alDia')}`]), ...r.porConfirmar.map((s) => `• ${s}`), '');
    texto.push(`${t('exportar.gastos')} (${r.gastos.length}):`);
    r.gastos.slice(-MAX_CORREO).forEach((g) => texto.push(`• ${g.fecha} · ${g.descripcion} · ${g.monto} · ${t('exportar.pago')}: ${g.pago}`));
    if (r.gastos.length > MAX_CORREO) texto.push(t('exportar.masEnPdf', { count: r.gastos.length - MAX_CORREO }));
    texto.push('');
  }

  const seccion = (r) => `
    ${resumenes.length > 1 ? `<h2>${esc(r.nombre)}</h2>` : ''}
    <h3>${esc(t('exportar.saldos'))}</h3>
    <ul>${(r.saldos.length ? r.saldos : [t('exportar.alDia')]).map((s) => `<li>${esc(s)}</li>`).join('')}${r.porConfirmar.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
    <h3>${esc(t('exportar.gastos'))} (${r.gastos.length})</h3>
    <table><thead><tr><th>${esc(t('exportar.fecha'))}</th><th>${esc(t('exportar.descripcion'))}</th><th>${esc(t('exportar.pago'))}</th><th class="n">${esc(t('exportar.monto'))}</th><th>${esc(t('exportar.partes'))}</th></tr></thead>
    <tbody>${r.gastos.map((g) => `<tr><td>${esc(g.fecha)}</td><td>${esc(g.descripcion)}</td><td>${esc(g.pago)}</td><td class="n">${esc(g.monto)}</td><td class="p">${esc(g.partes)}</td></tr>`).join('')}</tbody></table>
    ${r.pagos.length ? `<h3>${esc(t('exportar.pagos'))}</h3><ul>${r.pagos.map((p) => `<li>${esc(p.fecha)} · ${esc(p.texto)}</li>`).join('')}</ul>` : ''}`;
  const html = `<!DOCTYPE html><html lang="${esc(idioma)}"><head><meta charset="utf-8"><title>${esc(asunto)}</title>
    <style>body{font-family:-apple-system,Roboto,'Noto Sans Devanagari',sans-serif;color:#0C1B39;margin:32px;font-size:12px}
    h1{font-size:20px;margin:0}h2{font-size:16px;margin:28px 0 4px}h3{font-size:13px;margin:18px 0 6px}.meta{color:#5B6478;margin:4px 0 16px}
    table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #E3E7EF;vertical-align:top}
    th{background:#F2F5FA}.n{text-align:right;white-space:nowrap}.p{color:#5B6478}ul{padding-left:18px;margin:0}li{margin:3px 0}</style></head>
    <body><h1>${esc(asunto)}</h1><p class="meta">${esc(generado)}</p>${resumenes.map(seccion).join('')}</body></html>`;
  return { asunto, texto: texto.join('\n'), html };
}
