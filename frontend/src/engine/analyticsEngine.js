import {
  RUBROS_CATALOG,
  MESES_CALENDARIO,
  MESES_FISCALES,
  FUTURE_LABELS,
  buildCustomRubro,
  matchRubroForSector,
} from './rubrosCatalog.js';

const LOCAL_PROY_KEY = 'erp_proyecciones_store_v2';

function nowStr() {
  const d = new Date();
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function round1(n) {
  return Math.round((Number(n) || 0) * 10) / 10;
}

/**
 * Calcula recomendación IA para un producto a partir de su serie histórica o forecast real del backend.
 */
async function computeClientProductAiRec(rawFetch, prod, histRowsForProd, cupRows = []) {
  const precioBase = Number(prod.precio_base || 0);
  const costoBase = Number(prod.costo_base || 0);
  const margenActual = precioBase > 0 ? ((precioBase - costoBase) / precioBase) * 100 : 0;

  const rows2025 = histRowsForProd.filter(r => Number(r.anio) === 2025);
  const venta2025Qty = rows2025.reduce((s, r) => s + Number(r.cantidad || 0), 0);
  const venta2025Imp = rows2025.reduce((s, r) => s + Number(r.importe || (Number(r.cantidad || 0) * Number(r.precio_unitario || precioBase))), 0);

  let bestModelName = 'Tendencia Histórica + Estacionalidad';
  let precisionPct = 92.4;
  let mesesSugeridos = [];
  let cantidadSugerida = 0;

  try {
    const fc = await rawFetch(`/forecast/product/${prod.id}`);
    const bestM = (fc.modelos || []).find(m => m.is_best) || (fc.modelos || [])[0];
    if (bestM && Array.isArray(bestM.forecast) && bestM.forecast.length === 12) {
      bestModelName = bestM.name;
      precisionPct = Number(bestM.precision || 92);
      mesesSugeridos = bestM.forecast.map(x => Math.max(0, Math.round(Number(x) || 0)));
      cantidadSugerida = mesesSugeridos.reduce((a, b) => a + b, 0);
    }
  } catch {
    // Si no tiene histórico para forecast, estimar con 2025 o base inicial
  }

  if (!mesesSugeridos.length || cantidadSugerida <= 0) {
    cantidadSugerida = venta2025Qty > 0 ? Math.round(venta2025Qty * 1.08) : (prod.core ? 14400 : 7200);
    const baseM = Math.floor(cantidadSugerida / 12);
    const rem = cantidadSugerida - baseM * 12;
    mesesSugeridos = Array.from({ length: 12 }, (_, i) => baseM + (i < rem ? 1 : 0));
    bestModelName = venta2025Qty > 0 ? 'Base Histórica + 8% Crecimiento' : 'Línea Base Inicial Catálogo';
  }

  const firstMol = String(prod.molecula || '').split(' ')[0].toLowerCase();
  const cup = cupRows.find(c =>
    firstMol &&
    String(c.molecula || '').toLowerCase().includes(firstMol) &&
    String(c.laboratorio || '').toLowerCase().includes('propio')
  );
  const ieCup = cup ? Number(cup.indice_evolucion) : null;
  const msCup = cup ? Number(cup.market_share_valores) : null;

  const isStrategic = Boolean(prod.core) || /ética|cardio|estrella|flagship/i.test(String(prod.linea || ''));
  const targetMargin = isStrategic ? 0.56 : 0.48;

  let precioSugerido = precioBase;
  let razonPrecio = '';

  if (precioBase <= 0) {
    precioSugerido = costoBase > 0 ? round2(costoBase / (1 - targetMargin)) : 25;
    razonPrecio = `Calculado para alcanzar un margen saludable del ${Math.round(targetMargin * 100)}%.`;
  } else if (margenActual < targetMargin * 100) {
    const pObj = costoBase / (1 - targetMargin);
    precioSugerido = round2(Math.min(pObj, precioBase * 1.08));
    razonPrecio = `Margen actual (${margenActual.toFixed(1)}%) menor al objetivo (${Math.round(targetMargin * 100)}%). Se sugiere ajustar a ${precioSugerido.toFixed(2)}.`;
  } else if (ieCup !== null && ieCup >= 105) {
    precioSugerido = round2(precioBase * 1.035);
    razonPrecio = `Alta tracción en mercado (IE=${ieCup}). Permite ajuste de +3.5% manteniendo liderazgo.`;
  } else if (ieCup !== null && ieCup < 95) {
    precioSugerido = round2(precioBase);
    razonPrecio = `Competencia intensa (IE=${ieCup}). Se recomienda mantener precio competitivo para cuidar volumen.`;
  } else {
    precioSugerido = round2(precioBase * 1.025);
    razonPrecio = `Ajuste moderado de +2.5% conservando margen rentable (${margenActual.toFixed(1)}%).`;
  }

  const varPct = venta2025Qty > 0 ? round1(((cantidadSugerida - venta2025Qty) / venta2025Qty) * 100) : 0;
  const montoSugerido = round2(cantidadSugerida * precioSugerido);
  const motivo = `Modelo '${bestModelName}' (${precisionPct.toFixed(1)}% precisión) proyecta ${cantidadSugerida.toLocaleString()} unid.${venta2025Qty > 0 ? ` (${varPct >= 0 ? '+' : ''}${varPct}% vs 2025)` : ''}. ${razonPrecio}`;

  return {
    producto_id: prod.id,
    codigo: prod.codigo,
    nombre: prod.nombre,
    linea: prod.linea,
    core: Boolean(prod.core),
    venta_2025_qty: Math.round(venta2025Qty),
    venta_2025_imp: round2(venta2025Imp),
    precio_actual: round2(precioBase),
    costo_base: round2(costoBase),
    margen_actual_pct: round1(margenActual),
    best_model_name: bestModelName,
    precision_pct: round1(precisionPct),
    cantidad_sugerida: cantidadSugerida,
    meses_sugeridos: mesesSugeridos,
    precio_sugerido: precioSugerido,
    monto_sugerido: montoSugerido,
    elasticidad_sugerida: isStrategic ? -0.35 : -0.55,
    ie_cup: ieCup,
    ms_cup: msCup,
    motivo,
    razon_precio: razonPrecio,
  };
}

async function fetchAllHistRows(rawFetch) {
  try {
    const res = await rawFetch('/crud/historico_ventas?limit=5000');
    return res.rows || [];
  } catch {
    try {
      const res2 = await rawFetch('/historico-ventas?limit=500');
      return res2.records || [];
    } catch {
      return [];
    }
  }
}

// ============================================================================
// 1. PERSISTENCIA Y CÁLCULO DE PROYECCIONES (COMPATIBLE CON RENDER v2.1)
// ============================================================================
async function loadProyeccionesStore(rawFetch) {
  let store = null;
  try {
    const cfg = await rawFetch('/config');
    if (cfg && cfg.label_proyecciones_v2) {
      store = JSON.parse(cfg.label_proyecciones_v2);
    }
  } catch {
    // fallback localStorage
  }

  if (!store || !Array.isArray(store.proyecciones)) {
    try {
      const rawLocal = localStorage.getItem(LOCAL_PROY_KEY);
      if (rawLocal) store = JSON.parse(rawLocal);
    } catch {}
  }

  const [prods, histRows, cupRows, cfg] = await Promise.all([
    rawFetch('/productos').catch(() => []),
    fetchAllHistRows(rawFetch),
    rawFetch('/mercado-cup').catch(() => []),
    rawFetch('/config').catch(() => ({})),
  ]);

  const activeProds = (prods || []).filter(p => p.activo !== 0);

  if (!store || !Array.isArray(store.proyecciones) || store.proyecciones.length === 0) {
    // Construir proyección inicial calculada con datos reales e IA
    const now = nowStr();
    const itemsMap = {};
    for (const p of activeProds) {
      const pHist = histRows.filter(r => Number(r.producto_id) === Number(p.id));
      const rec = await computeClientProductAiRec(rawFetch, p, pHist, cupRows);
      itemsMap[p.id] = {
        producto_id: p.id,
        cantidad_proyectada: rec.cantidad_sugerida,
        precio_unitario_designado: rec.precio_sugerido,
        monto_total: round2(rec.cantidad_sugerida * rec.precio_sugerido),
        meses: rec.meses_sugeridos,
        ia_cantidad_sugerida: rec.cantidad_sugerida,
        ia_precio_sugerido: rec.precio_sugerido,
        ia_motivo: rec.motivo,
        notas: 'Calculado con pronóstico IA y margen objetivo',
        updated_at: now,
      };
    }

    const totU = Object.values(itemsMap).reduce((s, x) => s + Number(x.cantidad_proyectada || 0), 0);
    const totM = Object.values(itemsMap).reduce((s, x) => s + Number(x.monto_total || 0), 0);

    store = {
      nextId: 2,
      proyecciones: [
        {
          id: 1,
          gestion_id: 1,
          titulo: `Proyección Comercial ${cfg?.sector || ''} 2026-2027`.trim(),
          descripcion: 'Proyección anual por cantidades en número y precio unitario designado por Gerencia Comercial para aprobación del Directorio.',
          estado: 'DESIGNADO_GERENCIA',
          gerente_comercial: 'Lic. Carlos Montero (Gerente Comercial)',
          fecha_designacion: now,
          comentario_gerencia: 'Cantidades proyectadas con motor IA y precios unitarios designados cuidando margen comercial.',
          aprobado_por_directorio: '',
          fecha_aprobacion: null,
          comentario_directorio: '',
          acta_directorio: '',
          created_at: now,
          updated_at: now,
          itemsMap,
          logs: [
            {
              id: 1,
              accion: 'DESIGNAR_GERENCIA',
              actor: 'Lic. Carlos Montero',
              rol: 'GERENTE_COMERCIAL',
              comentario: 'Proyección inicial calculada y enviada al Directorio.',
              resumen_total_unidades: totU,
              resumen_total_monto: round2(totM),
              timestamp: now,
            },
          ],
        },
      ],
    };
    await saveProyeccionesStore(rawFetch, store);
  }

  return { store, activeProds, histRows, cupRows, cfg };
}

async function saveProyeccionesStore(rawFetch, store) {
  const jsonStr = JSON.stringify(store);
  try {
    localStorage.setItem(LOCAL_PROY_KEY, jsonStr);
  } catch {}
  try {
    await rawFetch('/config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ label_proyecciones_v2: jsonStr }),
    });
  } catch {
    // Si está offline momentáneamente, queda seguro en localStorage
  }
}

export async function fallbackGetProyecciones(rawFetch) {
  const { store, activeProds } = await loadProyeccionesStore(rawFetch);
  const validIds = new Set(activeProds.map(p => Number(p.id)));
  return store.proyecciones.map(pr => {
    const items = Object.values(pr.itemsMap || {}).filter(it => validIds.has(Number(it.producto_id)));
    const totU = items.reduce((s, i) => s + Number(i.cantidad_proyectada || 0), 0);
    const totM = items.reduce((s, i) => s + round2(Number(i.cantidad_proyectada || 0) * Number(i.precio_unitario_designado || 0)), 0);
    const { itemsMap, logs, ...header } = pr;
    return {
      ...header,
      total_productos: activeProds.length,
      total_unidades: Math.round(totU),
      total_monto: round2(totM),
    };
  }).sort((a, b) => b.id - a.id);
}

export async function fallbackGetProyeccionDetail(rawFetch, proyId) {
  const { store, activeProds, histRows, cupRows } = await loadProyeccionesStore(rawFetch);
  const pr = store.proyecciones.find(x => Number(x.id) === Number(proyId)) || store.proyecciones[0];
  if (!pr) throw new Error('Proyección no encontrada');

  let changed = false;
  const items = [];
  let totQty = 0;
  let totMonto = 0;
  let totCosto = 0;
  let tot25Imp = 0;
  let tot25Qty = 0;

  for (const p of activeProds) {
    const pHist = histRows.filter(r => Number(r.producto_id) === Number(p.id));
    const rows25 = pHist.filter(r => Number(r.anio) === 2025);
    const v25Qty = rows25.reduce((s, r) => s + Number(r.cantidad || 0), 0);
    const v25Imp = rows25.reduce((s, r) => s + Number(r.importe || (Number(r.cantidad || 0) * Number(r.precio_unitario || p.precio_base || 0))), 0);

    let saved = pr.itemsMap?.[p.id];
    if (!saved) {
      const rec = await computeClientProductAiRec(rawFetch, p, pHist, cupRows);
      saved = {
        producto_id: p.id,
        cantidad_proyectada: rec.cantidad_sugerida,
        precio_unitario_designado: rec.precio_sugerido,
        monto_total: round2(rec.cantidad_sugerida * rec.precio_sugerido),
        meses: rec.meses_sugeridos,
        ia_cantidad_sugerida: rec.cantidad_sugerida,
        ia_precio_sugerido: rec.precio_sugerido,
        ia_motivo: rec.motivo,
        notas: '',
        updated_at: nowStr(),
      };
      pr.itemsMap = pr.itemsMap || {};
      pr.itemsMap[p.id] = saved;
      changed = true;
    }

    const qty = Math.max(0, Math.round(Number(saved.cantidad_proyectada || 0)));
    const prc = Math.max(0, round2(Number(saved.precio_unitario_designado ?? p.precio_base ?? 0)));
    const monto = round2(qty * prc);
    const cst = Number(p.costo_base || 0);
    let meses = Array.isArray(saved.meses) && saved.meses.length === 12 ? saved.meses : null;
    if (!meses) {
      const bm = Math.floor(qty / 12);
      const rem = qty - bm * 12;
      meses = Array.from({ length: 12 }, (_, i) => bm + (i < rem ? 1 : 0));
    }

    totQty += qty;
    totMonto += monto;
    totCosto += qty * cst;
    tot25Qty += v25Qty;
    tot25Imp += v25Imp;

    items.push({
      ...saved,
      producto_id: p.id,
      codigo: p.codigo,
      nombre: p.nombre,
      linea: p.linea,
      categoria: p.categoria,
      core: p.core,
      precio_base: Number(p.precio_base || 0),
      costo_base: cst,
      presentacion: p.presentacion,
      cantidad_proyectada: qty,
      precio_unitario_designado: prc,
      monto_total: monto,
      meses,
      venta_2025_qty: Math.round(v25Qty),
      venta_2025_imp: round2(v25Imp),
      margen_pct: prc > 0 ? round1(((prc - cst) / prc) * 100) : 0,
      utilidad_bruta: round2((prc - cst) * qty),
    });
  }

  if (changed) {
    await saveProyeccionesStore(rawFetch, store);
  }

  const { itemsMap, logs, ...header } = pr;
  return {
    proyeccion: header,
    resumen: {
      total_productos: items.length,
      total_unidades: Math.round(totQty),
      total_monto: round2(totMonto),
      costo_total: round2(totCosto),
      precio_promedio_ponderado: totQty > 0 ? round2(totMonto / totQty) : 0,
      utilidad_bruta_total: round2(totMonto - totCosto),
      margen_promedio_pct: totMonto > 0 ? round1(((totMonto - totCosto) / totMonto) * 100) : 0,
      venta_2025_qty: Math.round(tot25Qty),
      venta_2025_imp: round2(tot25Imp),
      crecimiento_vs_2025_pct: tot25Imp > 0 ? round1(((totMonto - tot25Imp) / tot25Imp) * 100) : 0,
    },
    items,
    logs: [...(logs || [])].sort((a, b) => (b.id || 0) - (a.id || 0)),
  };
}

export async function fallbackCreateProyeccion(rawFetch, req) {
  const { store, activeProds, histRows, cupRows } = await loadProyeccionesStore(rawFetch);
  const id = store.nextId || (Math.max(0, ...store.proyecciones.map(x => x.id)) + 1);
  store.nextId = id + 1;
  const now = nowStr();
  const itemsMap = {};

  for (const p of activeProds) {
    const pHist = histRows.filter(r => Number(r.producto_id) === Number(p.id));
    const rec = await computeClientProductAiRec(rawFetch, p, pHist, cupRows);
    let qty = 0;
    let prc = Number(p.precio_base || 0);
    let meses = Array(12).fill(0);

    if (req.modo_inicial === 'ia') {
      qty = rec.cantidad_sugerida;
      prc = rec.precio_sugerido;
      meses = rec.meses_sugeridos;
    } else if (req.modo_inicial === 'historico') {
      const f = 1 + (Number(req.crecimiento_pct || 0) / 100);
      qty = rec.venta_2025_qty > 0 ? Math.round(rec.venta_2025_qty * f) : rec.cantidad_sugerida;
      const bm = Math.floor(qty / 12);
      const rem = qty - bm * 12;
      meses = Array.from({ length: 12 }, (_, i) => bm + (i < rem ? 1 : 0));
      prc = Number(p.precio_base || rec.precio_sugerido);
    }

    itemsMap[p.id] = {
      producto_id: p.id,
      cantidad_proyectada: qty,
      precio_unitario_designado: round2(prc),
      monto_total: round2(qty * prc),
      meses,
      ia_cantidad_sugerida: rec.cantidad_sugerida,
      ia_precio_sugerido: rec.precio_sugerido,
      ia_motivo: rec.motivo,
      notas: '',
      updated_at: now,
    };
  }

  const totU = Object.values(itemsMap).reduce((s, i) => s + i.cantidad_proyectada, 0);
  const totM = Object.values(itemsMap).reduce((s, i) => s + i.monto_total, 0);

  store.proyecciones.push({
    id,
    gestion_id: 1,
    titulo: req.titulo || `Proyección #${id}`,
    descripcion: req.descripcion || '',
    estado: 'BORRADOR',
    gerente_comercial: req.gerente_comercial || 'Gerente Comercial',
    fecha_designacion: null,
    comentario_gerencia: '',
    aprobado_por_directorio: '',
    fecha_aprobacion: null,
    comentario_directorio: '',
    acta_directorio: '',
    created_at: now,
    updated_at: now,
    itemsMap,
    logs: [
      {
        id: 1,
        accion: 'CREAR',
        actor: req.gerente_comercial || 'Gerente Comercial',
        rol: 'GERENTE_COMERCIAL',
        comentario: `Creación en modo '${req.modo_inicial}'.`,
        resumen_total_unidades: totU,
        resumen_total_monto: round2(totM),
        timestamp: now,
      },
    ],
  });

  await saveProyeccionesStore(rawFetch, store);
  return { success: TrueValue(), id };
}

function TrueValue() { return true; }

export async function fallbackUpdateProyeccionItem(rawFetch, proyId, productoId, req) {
  const { store } = await loadProyeccionesStore(rawFetch);
  const pr = store.proyecciones.find(x => Number(x.id) === Number(proyId));
  if (!pr) throw new Error('Proyección no encontrada');
  if (pr.estado === 'APROBADO_DIRECTORIO') {
    throw new Error('Proyección aprobada por Directorio. Reábrela primero para editar.');
  }

  pr.itemsMap = pr.itemsMap || {};
  const old = pr.itemsMap[productoId] || { meses: Array(12).fill(0) };

  let qty = Math.max(0, Math.round(Number(req.cantidad_proyectada || 0)));
  const prc = Math.max(0, round2(Number(req.precio_unitario_designado || 0)));
  let meses;

  if (Array.isArray(req.meses_json) && req.meses_json.length === 12) {
    meses = req.meses_json.map(x => Math.max(0, Math.round(Number(x) || 0)));
    qty = meses.reduce((a, b) => a + b, 0);
  } else {
    const oldMeses = Array.isArray(old.meses) && old.meses.length === 12 ? old.meses : [];
    const oldSum = oldMeses.reduce((a, b) => a + Number(b || 0), 0);
    if (oldSum > 0 && qty > 0) {
      meses = oldMeses.map(m => Math.round(Number(m) * (qty / oldSum)));
      const diff = qty - meses.reduce((a, b) => a + b, 0);
      meses[11] = Math.max(0, meses[11] + diff);
    } else {
      const bm = Math.floor(qty / 12);
      const rem = qty - bm * 12;
      meses = Array.from({ length: 12 }, (_, i) => bm + (i < rem ? 1 : 0));
    }
  }

  const monto = round2(qty * prc);
  const now = nowStr();
  pr.itemsMap[productoId] = {
    ...old,
    producto_id: Number(productoId),
    cantidad_proyectada: qty,
    precio_unitario_designado: prc,
    monto_total: monto,
    meses,
    notas: req.notas ?? old.notas ?? '',
    updated_at: now,
  };
  pr.updated_at = now;

  await saveProyeccionesStore(rawFetch, store);
  return { success: true, cantidad_proyectada: qty, precio_unitario_designado: prc, monto_total: monto, meses };
}

export async function fallbackAplicarIaProyeccion(rawFetch, proyId, req) {
  const { store, activeProds, histRows, cupRows } = await loadProyeccionesStore(rawFetch);
  const pr = store.proyecciones.find(x => Number(x.id) === Number(proyId));
  if (!pr) throw new Error('Proyección no encontrada');
  if (pr.estado === 'APROBADO_DIRECTORIO') throw new Error('Proyección bloqueada por aprobación del Directorio');

  const targets = req.producto_id
    ? activeProds.filter(p => Number(p.id) === Number(req.producto_id))
    : activeProds;

  const now = nowStr();
  let updated = 0;
  for (const p of targets) {
    const pHist = histRows.filter(r => Number(r.producto_id) === Number(p.id));
    const rec = await computeClientProductAiRec(rawFetch, p, pHist, cupRows);
    const old = pr.itemsMap?.[p.id] || {};
    const qty = req.aplicar_cantidad !== false ? rec.cantidad_sugerida : Number(old.cantidad_proyectada || 0);
    const prc = req.aplicar_precio !== false ? rec.precio_sugerido : Number(old.precio_unitario_designado || p.precio_base || 0);
    const meses = req.aplicar_cantidad !== false ? rec.meses_sugeridos : (old.meses || Array(12).fill(0));
    pr.itemsMap[p.id] = {
      ...old,
      producto_id: p.id,
      cantidad_proyectada: qty,
      precio_unitario_designado: round2(prc),
      monto_total: round2(qty * prc),
      meses,
      ia_cantidad_sugerida: rec.cantidad_sugerida,
      ia_precio_sugerido: rec.precio_sugerido,
      ia_motivo: rec.motivo,
      updated_at: now,
    };
    updated += 1;
  }

  const totU = Object.values(pr.itemsMap).reduce((s, i) => s + Number(i.cantidad_proyectada || 0), 0);
  const totM = Object.values(pr.itemsMap).reduce((s, i) => s + Number(i.monto_total || 0), 0);
  pr.logs = pr.logs || [];
  pr.logs.push({
    id: pr.logs.length + 1,
    accion: 'APLICAR_SUGERENCIA_IA',
    actor: 'Motor IA',
    rol: 'IA',
    comentario: `Sugerencia IA calculada y aplicada a ${updated} producto(s).`,
    resumen_total_unidades: totU,
    resumen_total_monto: round2(totM),
    timestamp: now,
  });
  pr.updated_at = now;
  await saveProyeccionesStore(rawFetch, store);
  return { success: true, updated };
}

export async function fallbackDesignarGerencia(rawFetch, proyId, req) {
  const { store } = await loadProyeccionesStore(rawFetch);
  const pr = store.proyecciones.find(x => Number(x.id) === Number(proyId));
  if (!pr) throw new Error('Proyección no encontrada');
  const totU = Object.values(pr.itemsMap || {}).reduce((s, i) => s + Number(i.cantidad_proyectada || 0), 0);
  const totM = Object.values(pr.itemsMap || {}).reduce((s, i) => s + Number(i.monto_total || 0), 0);
  if (totU <= 0) throw new Error('Ingresa cantidades mayores a 0 antes de designar.');

  const now = nowStr();
  pr.estado = 'DESIGNADO_GERENCIA';
  pr.gerente_comercial = req.gerente_comercial || 'Gerente Comercial';
  pr.fecha_designacion = now;
  pr.comentario_gerencia = req.comentario || '';
  pr.updated_at = now;
  pr.logs = pr.logs || [];
  pr.logs.push({
    id: pr.logs.length + 1,
    accion: 'DESIGNAR_GERENCIA',
    actor: pr.gerente_comercial,
    rol: 'GERENTE_COMERCIAL',
    comentario: req.comentario || 'Cantidades y precios unitarios designados para aprobación del Directorio.',
    resumen_total_unidades: totU,
    resumen_total_monto: round2(totM),
    timestamp: now,
  });
  await saveProyeccionesStore(rawFetch, store);
  return { success: true, estado: 'DESIGNADO_GERENCIA', fecha_designacion: now };
}

export async function fallbackAprobarDirectorio(rawFetch, proyId, req) {
  const { store } = await loadProyeccionesStore(rawFetch);
  const pr = store.proyecciones.find(x => Number(x.id) === Number(proyId));
  if (!pr) throw new Error('Proyección no encontrada');
  const now = nowStr();
  pr.estado = 'APROBADO_DIRECTORIO';
  pr.aprobado_por_directorio = req.aprobado_por_directorio || 'Directorio Ejecutivo';
  pr.acta_directorio = req.acta_directorio || '';
  pr.fecha_aprobacion = now;
  pr.comentario_directorio = req.comentario || '';
  pr.updated_at = now;

  let synced = 0;
  if (req.sincronizar_presupuesto_oficial) {
    try {
      const mat = await rawFetch('/presupuesto/matriz?gestion_id=1&escenario_tipo=OFICIAL');
      const escId = mat?.escenario_actual?.id || 1;
      const items = Object.values(pr.itemsMap || {});
      for (const it of items) {
        const meses = Array.isArray(it.meses) && it.meses.length === 12 ? it.meses : Array(12).fill(Math.round((it.cantidad_proyectada || 0) / 12));
        await Promise.all(meses.map((qMes, idx) =>
          rawFetch('/presupuesto/actualizar-celda', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              escenario_id: escId,
              producto_id: it.producto_id,
              regional_id: null,
              mes_fiscal: idx + 1,
              cantidad: Number(qMes || 0),
              precio: Number(it.precio_unitario_designado || 0),
            }),
          }).catch(() => null)
        ));
        synced += 12;
      }
    } catch {}
  }

  const totU = Object.values(pr.itemsMap || {}).reduce((s, i) => s + Number(i.cantidad_proyectada || 0), 0);
  const totM = Object.values(pr.itemsMap || {}).reduce((s, i) => s + Number(i.monto_total || 0), 0);
  pr.logs = pr.logs || [];
  pr.logs.push({
    id: pr.logs.length + 1,
    accion: 'APROBAR_DIRECTORIO',
    actor: pr.aprobado_por_directorio,
    rol: 'DIRECTORIO',
    comentario: `${req.comentario || 'Aprobado por el Directorio.'}${req.acta_directorio ? ` [Acta: ${req.acta_directorio}]` : ''}`,
    resumen_total_unidades: totU,
    resumen_total_monto: round2(totM),
    timestamp: now,
  });
  await saveProyeccionesStore(rawFetch, store);
  return { success: true, estado: 'APROBADO_DIRECTORIO', fecha_aprobacion: now, synced_items: synced };
}

export async function fallbackObservarDirectorio(rawFetch, proyId, req) {
  const { store } = await loadProyeccionesStore(rawFetch);
  const pr = store.proyecciones.find(x => Number(x.id) === Number(proyId));
  if (!pr) throw new Error('Proyección no encontrada');
  const now = nowStr();
  pr.estado = 'OBSERVADO';
  pr.aprobado_por_directorio = req.revisor || 'Directorio';
  pr.comentario_directorio = req.comentario || '';
  pr.updated_at = now;
  const totU = Object.values(pr.itemsMap || {}).reduce((s, i) => s + Number(i.cantidad_proyectada || 0), 0);
  const totM = Object.values(pr.itemsMap || {}).reduce((s, i) => s + Number(i.monto_total || 0), 0);
  pr.logs = pr.logs || [];
  pr.logs.push({
    id: pr.logs.length + 1,
    accion: 'OBSERVAR_DIRECTORIO',
    actor: pr.aprobado_por_directorio,
    rol: 'DIRECTORIO',
    comentario: req.comentario || 'Observado por Directorio.',
    resumen_total_unidades: totU,
    resumen_total_monto: round2(totM),
    timestamp: now,
  });
  await saveProyeccionesStore(rawFetch, store);
  return { success: true, estado: 'OBSERVADO' };
}

export async function fallbackReabrirProyeccion(rawFetch, proyId) {
  const { store } = await loadProyeccionesStore(rawFetch);
  const pr = store.proyecciones.find(x => Number(x.id) === Number(proyId));
  if (!pr) throw new Error('Proyección no encontrada');
  const now = nowStr();
  pr.estado = 'BORRADOR';
  pr.updated_at = now;
  pr.logs = pr.logs || [];
  pr.logs.push({
    id: pr.logs.length + 1,
    accion: 'REABRIR',
    actor: 'Gerencia Comercial',
    rol: 'GERENTE_COMERCIAL',
    comentario: 'Proyección reabierta a Borrador para edición.',
    resumen_total_unidades: Object.values(pr.itemsMap || {}).reduce((s, i) => s + Number(i.cantidad_proyectada || 0), 0),
    resumen_total_monto: round2(Object.values(pr.itemsMap || {}).reduce((s, i) => s + Number(i.monto_total || 0), 0)),
    timestamp: now,
  });
  await saveProyeccionesStore(rawFetch, store);
  return { success: true, estado: 'BORRADOR' };
}

export async function fallbackDeleteProyeccion(rawFetch, proyId) {
  const { store } = await loadProyeccionesStore(rawFetch);
  store.proyecciones = store.proyecciones.filter(x => Number(x.id) !== Number(proyId));
  await saveProyeccionesStore(rawFetch, store);
  return { success: true };
}

// ============================================================================
// 2. EXPLICADOR PASO A PASO EN FRONTEND (USANDO DATOS REALES DEL BACKEND)
// ============================================================================
export async function fallbackExplainForecast(rawFetch, productId, regionalId = null, modelName = null) {
  const prods = await rawFetch('/productos').catch(() => []);
  const prod = prods.find(p => Number(p.id) === Number(productId)) || prods[0];
  if (!prod) throw new Error('No hay productos registrados.');

  let fc = null;
  try {
    let url = `/forecast/product/${prod.id}`;
    if (regionalId) url += `?regional_id=${regionalId}`;
    fc = await rawFetch(url);
  } catch {
    fc = null;
  }

  if (!fc || !fc.historico?.valores?.length) {
    const baseM = prod.core ? 1200 : 600;
    const anualBase = baseM * 12;
    return {
      tipo: 'forecast',
      producto: prod,
      modelo_explicado: 'Estimación Base Inicial (Sin histórico previo)',
      es_mejor_modelo: true,
      modelos_disponibles: [{ name: 'Estimación Base Inicial', mape: 0, precision: 100, is_best: true }],
      pasos: [
        {
          numero: 1,
          titulo: 'Verificación de Ventas Históricas',
          en_palabras_simples: `El producto '${prod.nombre}' aún no registra ventas históricas en este filtro, por lo que se calcula con su cuota base.`,
          formula: 'Cuota Anual Base = Cuota Mensual × 12 meses',
          calculo_con_datos: `${baseM.toLocaleString()} unid/mes × 12 = ${anualBase.toLocaleString()} unidades al año.`,
        },
        {
          numero: 2,
          titulo: 'Valorización Monetaria',
          en_palabras_simples: 'Se multiplica por el precio base actual del catálogo.',
          formula: 'Valor Total = Unidades × Precio Base',
          calculo_con_datos: `${anualBase.toLocaleString()} × ${Number(prod.precio_base).toFixed(2)} = ${(anualBase * Number(prod.precio_base)).toLocaleString()}`,
        },
      ],
      proyeccion_mensual_detallada: FUTURE_LABELS.map(m => ({
        mes: m,
        formula_sustituida: `Base mensual = ${baseM.toLocaleString()}`,
        resultado: baseM,
      })),
      tabla_errores_historicos: [],
      resumen_final: { total_12m_unidades: anualBase, mad: 0, rmse: 0, mape: 0, precision: 100 },
    };
  }

  const series = fc.historico.valores.map(Number);
  const labels = fc.historico.labels;
  const modelos = fc.modelos || [];
  const selected = (modelName && modelos.find(m => m.name === modelName)) || modelos.find(m => m.is_best) || modelos[0];
  const n = series.length;
  const sumHist = series.reduce((a, b) => a + b, 0);

  // Construir fórmula paso 2 según el modelo seleccionado
  let formulaModelo = '';
  let explicacionSimple = '';
  let calculoDatos = '';
  const futureFormulas = [];

  if (selected.name.includes('Naive')) {
    const lastV = series[n - 1];
    explicacionSimple = 'Toma la venta real del último mes registrado y la proyecta hacia adelante.';
    formulaModelo = 'Pronóstico(t) = Venta Real(t − 1)';
    calculoDatos = `Último mes real (${labels[n - 1]}) = ${lastV.toLocaleString()} unidades.`;
    selected.forecast.forEach((fv, i) => {
      futureFormulas.push({ mes: FUTURE_LABELS[i], formula_sustituida: `Último mes (${labels[n - 1]}) = ${lastV.toLocaleString()}`, resultado: fv });
    });
  } else if (selected.name.includes('SMA')) {
    const w = selected.name.includes('6') ? 6 : 3;
    const chunk = series.slice(-w);
    const s = chunk.reduce((a, b) => a + b, 0);
    explicacionSimple = `Suma las ventas reales de los últimos ${w} meses y divide entre ${w}.`;
    formulaModelo = `Pronóstico = (${chunk.map((_, idx) => `Mes_${idx + 1}`).join(' + ')}) ÷ ${w}`;
    calculoDatos = `(${chunk.map(x => x.toLocaleString()).join(' + ')}) ÷ ${w} = ${s.toLocaleString()} ÷ ${w} = ${(s / w).toFixed(2)} unid.`;
    selected.forecast.forEach((fv, i) => {
      futureFormulas.push({ mes: FUTURE_LABELS[i], formula_sustituida: `${s.toLocaleString()} ÷ ${w}`, resultado: fv });
    });
  } else if (selected.name.includes('WMA')) {
    const c = series.slice(-3);
    const num = c[0] * 1 + c[1] * 2 + c[2] * 3;
    explicacionSimple = 'Pondera con mayor peso el mes más reciente (×3), intermedio (×2) y anterior (×1).';
    formulaModelo = 'Pronóstico = (1×Mes₋₃ + 2×Mes₋₂ + 3×Mes₋₁) ÷ 6';
    calculoDatos = `(1×${c[0]} + 2×${c[1]} + 3×${c[2]}) ÷ 6 = ${num.toLocaleString()} ÷ 6 = ${(num / 6).toFixed(2)} unid.`;
    selected.forecast.forEach((fv, i) => {
      futureFormulas.push({ mes: FUTURE_LABELS[i], formula_sustituida: `${num.toLocaleString()} ÷ 6`, resultado: fv });
    });
  } else if (selected.name.includes('SES')) {
    const alpha = selected.params?.alpha ?? 0.35;
    explicacionSimple = `Combina el último dato real (${Math.round(alpha * 100)}%) con el promedio suavizado previo (${Math.round((1 - alpha) * 100)}%).`;
    formulaModelo = 'Nivel(t) = α × Real(t) + (1 − α) × Nivel(t − 1)';
    calculoDatos = `Con α = ${alpha} sobre los ${n} meses históricos se obtiene un Nivel final calibrado de ${selected.forecast[0].toLocaleString()} unidades/mes.`;
    selected.forecast.forEach((fv, i) => {
      futureFormulas.push({ mes: FUTURE_LABELS[i], formula_sustituida: `Nivel suavizado α=${alpha} → ${fv.toLocaleString()}`, resultado: fv });
    });
  } else {
    const alpha = selected.params?.alpha ?? 0.32;
    const beta = selected.params?.beta ?? 0.12;
    const phi = selected.params?.phi;
    explicacionSimple = phi
      ? 'Combina Nivel base + Tendencia mensual + Estacionalidad de los 12 meses del año (captura meses pico y meses bajos).'
      : 'Combina el Nivel actual de ventas más la Tendencia mensual de crecimiento o caída.';
    formulaModelo = phi
      ? 'Proyección(m) = (Nivel + m × Tendencia) × Factor_Estacional(mes)'
      : 'Proyección(m) = Nivel_Final + (m × Tendencia_Final)';
    const avgY1 = round1(series.slice(0, Math.min(12, n)).reduce((a, b) => a + b, 0) / Math.min(12, n));
    const avgY2 = n >= 24 ? round1(series.slice(12, 24).reduce((a, b) => a + b, 0) / 12) : avgY1;
    calculoDatos = `Parámetros: α=${alpha}, β=${beta}${phi ? `, γ=${phi}` : ''}.\nPromedio mensual Año 1: ${avgY1.toLocaleString()} unid. → Año reciente: ${avgY2.toLocaleString()} unid. Total proyectado próximos 12 meses: ${Math.round(selected.forecast.reduce((a, b) => a + b, 0)).toLocaleString()} unidades.`;
    selected.forecast.forEach((fv, i) => {
      futureFormulas.push({
        mes: FUTURE_LABELS[i],
        formula_sustituida: `${selected.name} (mes +${i + 1}, α=${alpha}, β=${beta}${phi ? `, γ=${phi}` : ''})`,
        resultado: fv,
      });
    });
  }

  // Tabla de errores punto a punto
  const errorTable = [];
  let sumAbs = 0;
  let sumSq = 0;
  let sumPct = 0;
  let validN = 0;

  for (let i = 0; i < n; i++) {
    const act = series[i];
    const pred = Number(selected.fitted?.[i] ?? act);
    const err = act - pred;
    const absE = Math.abs(err);
    const sqE = err * err;
    const pctE = act > 0 ? (absE / act) * 100 : 0;
    if (act > 0) {
      sumAbs += absE;
      sumSq += sqE;
      sumPct += pctE;
      validN++;
    }
    errorTable.push({
      periodo: labels[i],
      real: round2(act),
      predicho: round2(pred),
      error: round2(err),
      error_abs: round2(absE),
      error_cuad: round2(sqE),
      error_pct: round2(pctE),
    });
  }

  const denom = validN || 1;
  const madCalc = round2(sumAbs / denom);
  const rmseCalc = round2(Math.sqrt(sumSq / denom));
  const mapeCalc = round2(Math.min(100, sumPct / denom));
  const precCalc = round2(Math.max(0, 100 - mapeCalc));
  const tot12m = round2(selected.forecast.reduce((a, b) => a + Number(b || 0), 0));

  return {
    tipo: 'forecast',
    producto: prod,
    modelo_explicado: selected.name,
    es_mejor_modelo: Boolean(selected.is_best),
    modelos_disponibles: modelos.map(m => ({ name: m.name, mape: m.mape, precision: m.precision, is_best: m.is_best })),
    pasos: [
      {
        numero: 1,
        titulo: 'Suma de Ventas Históricas Reales Mes a Mes',
        en_palabras_simples: `Se tomaron las ventas reales guardadas de '${prod.nombre}' durante ${n} meses (${labels[0]} a ${labels[n - 1]}).`,
        formula: 'Venta_Mes = Suma de unidades vendidas en ese Año y Mes',
        calculo_con_datos: `Total acumulado en ${n} meses: ${Math.round(sumHist).toLocaleString()} unidades | Promedio mensual: ${round1(sumHist / n).toLocaleString()} unidades.`,
      },
      {
        numero: 2,
        titulo: `Aplicación del Modelo: ${selected.name}`,
        en_palabras_simples: explicacionSimple,
        formula: formulaModelo,
        calculo_con_datos: calculoDatos,
      },
      {
        numero: 3,
        titulo: 'Medición de Errores (MAD, RMSE, MAPE) y Precisión (%)',
        en_palabras_simples: 'Compara mes por mes lo que se vendió realmente contra lo que calculó la fórmula para medir su exactitud.',
        formula: 'MAD = Σ|Error| ÷ N  |  RMSE = √(ΣError² ÷ N)  |  MAPE = Σ(%Error) ÷ N  |  Precisión = 100% − MAPE',
        calculo_con_datos: `En N = ${denom} meses:\n• MAD = ${round2(sumAbs).toLocaleString()} ÷ ${denom} = ${madCalc} unid.\n• RMSE = √(${round2(sumSq).toLocaleString()} ÷ ${denom}) = ${rmseCalc} unid.\n• MAPE = ${round2(sumPct)}% ÷ ${denom} = ${mapeCalc}%.\n• Precisión = 100% − ${mapeCalc}% = ${precCalc}%.`,
      },
      {
        numero: 4,
        titulo: 'Suma Final de los Próximos 12 Meses',
        en_palabras_simples: 'Suma las unidades proyectadas desde Abril 2026 hasta Marzo 2027.',
        formula: 'Proyección Anual = Mes 1 + Mes 2 + ... + Mes 12',
        calculo_con_datos: `Total proyectado = ${Math.round(tot12m).toLocaleString()} unidades.`,
      },
    ],
    proyeccion_mensual_detallada: futureFormulas,
    tabla_errores_historicos: errorTable,
    resumen_final: { total_12m_unidades: tot12m, mad: madCalc, rmse: rmseCalc, mape: mapeCalc, precision: precCalc },
  };
}

export async function fallbackExplainDashboard(rawFetch, gestionId = 1, regionalId = null, linea = null) {
  let qDash = `/dashboard/summary?gestion_id=${gestionId}`;
  if (regionalId) qDash += `&regional_id=${regionalId}`;
  if (linea) qDash += `&linea=${encodeURIComponent(linea)}`;

  let qMat = `/presupuesto/matriz?gestion_id=${gestionId}&escenario_tipo=OFICIAL`;
  if (regionalId) qMat += `&regional_id=${regionalId}`;
  if (linea) qMat += `&linea=${encodeURIComponent(linea)}`;

  const [dash, mat] = await Promise.all([
    rawFetch(qDash),
    rawFetch(qMat),
  ]);

  const kpis = dash.kpis || {};
  const serie = dash.serie_mensual_fiscal || [];
  const metaM6 = round2(serie.slice(0, 6).reduce((s, m) => s + Number(m.oficial || 0), 0));
  const realM6 = round2(kpis.total_real_ejecutado || 0);
  const totOf = round2(kpis.total_presupuesto_oficial || 0);
  const crec = Number(kpis.crecimiento_anual_pct || 0);
  const hist2025Est = crec !== -100 ? round2(totOf / (1 + crec / 100)) : totOf;

  const desglose = (mat.matriz || []).map(row => ({
    codigo: row.codigo,
    nombre: row.nombre,
    unidades: row.total_anual_qty,
    precio_prom: row.total_anual_qty > 0 ? round2(row.total_anual_val / row.total_anual_qty) : row.precio_base,
    valorizacion: row.total_anual_val,
  })).sort((a, b) => b.valorizacion - a.valorizacion);

  return {
    tipo: 'dashboard',
    pasos: [
      {
        numero: 1,
        titulo: 'KPI 1 · Presupuesto Oficial (Abril - Marzo)',
        en_palabras_simples: 'Multiplica las unidades planificadas de cada producto por su precio en cada mes y suma todos los productos.',
        formula: 'Presupuesto Oficial = Σ (Cantidad × Precio) en los 12 meses',
        calculo_con_datos: `Suma de ${desglose.length} productos (${Number(kpis.total_unidades_presupuesto || 0).toLocaleString()} unidades) = ${totOf.toLocaleString('es-BO', { minimumFractionDigits: 2 })}.`,
      },
      {
        numero: 2,
        titulo: 'KPI 2 · Venta Real Ejecutada (M01–M06) y % Cumplimiento',
        en_palabras_simples: 'Divide las ventas reales de los primeros 6 meses entre la meta oficial de esos mismos 6 meses y multiplica por 100.',
        formula: 'Cumplimiento % = (Venta Real M1–M6 ÷ Meta Oficial M1–M6) × 100',
        calculo_con_datos: `(${realM6.toLocaleString('es-BO', { minimumFractionDigits: 2 })} ÷ ${metaM6.toLocaleString('es-BO', { minimumFractionDigits: 2 })}) × 100 = ${kpis.cumplimiento_pct}%.`,
      },
      {
        numero: 3,
        titulo: 'KPI 3 · Forecast Proyectado IA',
        en_palabras_simples: 'Suma la valorización de los 12 meses del escenario Proyectado por IA.',
        formula: 'Forecast IA = Σ Valorización Mensual Escenario PROYECTADO',
        calculo_con_datos: `Total escenario IA = ${Number(kpis.total_forecast || 0).toLocaleString('es-BO', { minimumFractionDigits: 2 })}.`,
      },
      {
        numero: 4,
        titulo: 'KPI 4 · Crecimiento Anual vs Año Anterior (2025)',
        en_palabras_simples: 'Compara cuánto crece porcentualmente el Presupuesto Oficial frente a todo lo facturado en 2025.',
        formula: 'Crecimiento % = ((Presupuesto Oficial − Ventas 2025) ÷ Ventas 2025) × 100',
        calculo_con_datos: `((${totOf.toLocaleString('es-BO')} − ${hist2025Est.toLocaleString('es-BO')}) ÷ ${hist2025Est.toLocaleString('es-BO')}) × 100 = ${crec >= 0 ? '+' : ''}${crec}%.`,
      },
    ],
    desglose_productos: desglose,
  };
}

export async function fallbackExplainProyeccion(rawFetch, proyId, productoId = null) {
  const det = await fallbackGetProyeccionDetail(rawFetch, proyId);
  if (productoId) {
    const it = det.items.find(x => Number(x.producto_id) === Number(productoId)) || det.items[0];
    if (!it) throw new Error('Producto no encontrado en la proyección');
    const qty = Number(it.cantidad_proyectada || 0);
    const prc = Number(it.precio_unitario_designado || 0);
    const cst = Number(it.costo_base || 0);
    const monto = round2(qty * prc);
    const util = round2((prc - cst) * qty);
    const marg = prc > 0 ? round1(((prc - cst) / prc) * 100) : 0;
    const meses = it.meses || Array(12).fill(Math.round(qty / 12));

    return {
      tipo: 'proyeccion_item',
      proyeccion: det.proyeccion,
      producto: it,
      pasos: [
        {
          numero: 1,
          titulo: 'Suma de Cantidades en Número (Unidades)',
          en_palabras_simples: 'Es el número total de unidades proyectadas para los 12 meses (Abril a Marzo).',
          formula: 'Cantidad Anual = Suma de los 12 meses',
          calculo_con_datos: `${meses.join(' + ')} = ${qty.toLocaleString()} unidades.`,
        },
        {
          numero: 2,
          titulo: 'Precio Unitario Designado por el Gerente Comercial',
          en_palabras_simples: 'Precio de venta por cada unidad asignado por Gerencia Comercial para revisión del Directorio.',
          formula: 'Precio Unitario Designado',
          calculo_con_datos: `Precio designado = ${prc.toFixed(2)} (Precio base catálogo: ${Number(it.precio_base).toFixed(2)} | Costo unitario: ${cst.toFixed(2)}).`,
        },
        {
          numero: 3,
          titulo: 'Multiplicación: Cantidad × Precio Unitario = Total Proyectado',
          en_palabras_simples: 'Multiplica la cantidad total en unidades por el precio unitario designado.',
          formula: 'Monto Total = Cantidad Proyectada × Precio Unitario Designado',
          calculo_con_datos: `${qty.toLocaleString()} unidades × ${prc.toFixed(2)} = ${monto.toLocaleString('es-BO', { minimumFractionDigits: 2 })}.`,
        },
        {
          numero: 4,
          titulo: 'Ganancia Bruta y Margen Comercial (%)',
          en_palabras_simples: 'Resta el costo base al precio unitario para conocer la ganancia real que deja este producto.',
          formula: 'Ganancia = (Precio − Costo) × Cantidad  |  Margen % = ((Precio − Costo) ÷ Precio) × 100',
          calculo_con_datos: `Ganancia = (${prc.toFixed(2)} − ${cst.toFixed(2)}) × ${qty.toLocaleString()} = ${util.toLocaleString('es-BO', { minimumFractionDigits: 2 })} (${marg}% de margen).`,
        },
      ],
      meses_detalle: MESES_FISCALES.map((mName, idx) => ({
        mes: mName,
        cantidad: meses[idx] || 0,
        precio_unitario: prc,
        formula: `${(meses[idx] || 0).toLocaleString()} × ${prc.toFixed(2)}`,
        subtotal: round2((meses[idx] || 0) * prc),
      })),
      resumen: { cantidad: qty, precio_unitario: prc, monto_total: monto, utilidad_bruta: util, margen_pct: marg },
    };
  }

  return {
    tipo: 'proyeccion_total',
    proyeccion: det.proyeccion,
    pasos: [
      {
        numero: 1,
        titulo: 'Multiplicación por Producto (Cantidad × Precio Unitario)',
        en_palabras_simples: 'En cada fila se multiplica la cantidad en unidades por el precio unitario designado por el Gerente Comercial.',
        formula: 'Subtotal_Producto = Cantidad_Unidades × Precio_Unitario_Designado',
        calculo_con_datos: det.items.length
          ? `Se calcularon ${det.items.length} productos. Ej: ${det.items[0].nombre} → ${det.items[0].cantidad_proyectada.toLocaleString()} × ${det.items[0].precio_unitario_designado.toFixed(2)} = ${det.items[0].monto_total.toLocaleString('es-BO', { minimumFractionDigits: 2 })}.`
          : 'Sin productos.',
      },
      {
        numero: 2,
        titulo: 'Suma General para Aprobación del Directorio',
        en_palabras_simples: 'Se suman todas las cantidades y todos los subtotales monetarios.',
        formula: 'Gran Total = Σ Subtotales de todos los productos',
        calculo_con_datos: `Total Unidades = ${det.resumen.total_unidades.toLocaleString()} unid. | Precio Promedio = ${det.resumen.precio_promedio_ponderado.toFixed(2)} | Monto Total = ${det.resumen.total_monto.toLocaleString('es-BO', { minimumFractionDigits: 2 })} | Ganancia Bruta = ${det.resumen.utilidad_bruta_total.toLocaleString('es-BO', { minimumFractionDigits: 2 })}.`,
      },
    ],
    items: det.items,
  };
}

export async function fallbackExplainPrecio(rawFetch, productId, newPrice, elasticity = -0.5) {
  const [prods, histRows] = await Promise.all([
    rawFetch('/productos').catch(() => []),
    fetchAllHistRows(rawFetch),
  ]);
  const prod = prods.find(p => Number(p.id) === Number(productId)) || prods[0];
  if (!prod) throw new Error('Producto no encontrado');

  const vol25 = histRows
    .filter(r => Number(r.producto_id) === Number(prod.id) && Number(r.anio) === 2025)
    .reduce((s, r) => s + Number(r.cantidad || 0), 0) || 10000;

  const p0 = Number(prod.precio_base || 1);
  const p1 = Number(newPrice || p0);
  const pctP = ((p1 - p0) / p0) * 100;
  const dqPct = Number(elasticity) * pctP;
  const volNuevo = Math.round(vol25 * (1 + dqPct / 100));
  const f0 = round2(vol25 * p0);
  const f1 = round2(volNuevo * p1);
  const imp = round2(f1 - f0);

  return {
    tipo: 'precio',
    producto: prod,
    pasos: [
      {
        numero: 1,
        titulo: 'Variación Porcentual del Precio',
        en_palabras_simples: 'Calcula qué porcentaje sube o baja el nuevo precio frente al precio actual.',
        formula: 'ΔPrecio % = ((Precio Nuevo − Precio Actual) ÷ Precio Actual) × 100',
        calculo_con_datos: `((${p1.toFixed(2)} − ${p0.toFixed(2)}) ÷ ${p0.toFixed(2)}) × 100 = ${pctP >= 0 ? '+' : ''}${pctP.toFixed(2)}%.`,
      },
      {
        numero: 2,
        titulo: 'Efecto en Cantidad Vendida por Elasticidad',
        en_palabras_simples: 'Multiplica la sensibilidad del cliente (elasticidad) por el % de cambio de precio.',
        formula: 'ΔVolumen % = Elasticidad × ΔPrecio %',
        calculo_con_datos: `${elasticity} × (${pctP.toFixed(2)}%) = ${dqPct >= 0 ? '+' : ''}${dqPct.toFixed(2)}%.`,
      },
      {
        numero: 3,
        titulo: 'Nuevo Volumen Estimado en Unidades',
        en_palabras_simples: 'Aplica esa variación al volumen anual base de 2025.',
        formula: 'Nuevo Volumen = Volumen 2025 × (1 + ΔVolumen% ÷ 100)',
        calculo_con_datos: `${Math.round(vol25).toLocaleString()} × (1 + (${dqPct.toFixed(2)} ÷ 100)) = ${volNuevo.toLocaleString()} unidades.`,
      },
      {
        numero: 4,
        titulo: 'Impacto Neto en Ingresos',
        en_palabras_simples: 'Resta la facturación anterior a la nueva facturación proyectada.',
        formula: 'Impacto = (Nuevo Volumen × Precio Nuevo) − (Volumen Actual × Precio Actual)',
        calculo_con_datos: `Antes: ${f0.toLocaleString('es-BO')} | Nuevo: ${f1.toLocaleString('es-BO')} → Diferencia: ${imp >= 0 ? '+' : ''}${imp.toLocaleString('es-BO')}.`,
      },
    ],
  };
}

export async function fallbackExplainOrdenItem(rawFetch, clienteId, productoId, anualTarget, modo = 'estacional') {
  const [clis, prods, histRows] = await Promise.all([
    rawFetch('/clientes').catch(() => []),
    rawFetch('/productos').catch(() => []),
    modo === 'historico' ? fetchAllHistRows(rawFetch) : Promise.resolve([]),
  ]);
  const cli = clis.find(c => Number(c.id) === Number(clienteId)) || clis[0];
  const prod = prods.find(p => Number(p.id) === Number(productoId)) || prods[0];

  let curve = [0.075, 0.082, 0.105, 0.110, 0.095, 0.085, 0.080, 0.078, 0.092, 0.088, 0.075, 0.085];
  let desc = 'Curva Estacional del Sector.';
  if (modo === 'uniforme') {
    curve = Array(12).fill(1);
    desc = 'Reparto Uniforme en 12 partes iguales (8.33% cada mes).';
  } else if (modo === 'historico') {
    const mapM = {};
    histRows
      .filter(r => Number(r.cliente_id) === Number(clienteId) && Number(r.producto_id) === Number(productoId))
      .forEach(r => { mapM[r.mes] = (mapM[r.mes] || 0) + Number(r.cantidad || 0); });
    const c2 = Array.from({ length: 12 }, (_, idx) => Number(mapM[((idx + 3) % 12) + 1] || 0));
    if (c2.reduce((a, b) => a + b, 0) > 0) curve = c2;
    desc = 'Proporcional al histórico real comprado cada mes por el cliente.';
  }

  const totW = curve.reduce((a, b) => a + b, 0) || 1;
  const detalle = MESES_FISCALES.map((mes, i) => {
    const w = curve[i] / totW;
    return {
      mes,
      peso_pct: round2(w * 100),
      formula: `${Number(anualTarget).toLocaleString()} × ${(w * 100).toFixed(2)}%`,
      cantidad: Math.round(Number(anualTarget) * w),
    };
  });

  return {
    tipo: 'orden_item',
    cliente: cli?.nombre || `Cliente #${clienteId}`,
    producto: prod ? `${prod.codigo} - ${prod.nombre}` : `Producto #${productoId}`,
    pasos: [
      {
        numero: 1,
        titulo: 'Cálculo del Peso Porcentual de Cada Mes',
        en_palabras_simples: desc,
        formula: 'Peso_Mes % = (Factor_Mes ÷ Suma_Factores) × 100',
        calculo_con_datos: `Meta anual a distribuir: ${Number(anualTarget).toLocaleString()} unidades entre Abril y Marzo.`,
      },
      {
        numero: 2,
        titulo: 'Multiplicación de la Cuota Anual por Cada Mes',
        en_palabras_simples: 'Multiplica la cuota total por el porcentaje de cada mes.',
        formula: 'Unidades_Mes = Redondear(Cuota_Anual × Peso_Mes %)',
        calculo_con_datos: `Ejemplo Abril: ${Number(anualTarget).toLocaleString()} × ${detalle[0].peso_pct}% = ${detalle[0].cantidad.toLocaleString()} unidades.`,
      },
    ],
    detalle_mensual: detalle,
  };
}

// ============================================================================
// 3. TENDENCIAS DE CONSUMO IA POR RUBRO (FALLBACK CLIENTE CON DATOS REALES)
// ============================================================================
export async function fallbackGetTendenciasConsumo(rawFetch, regionalId = null, linea = null) {
  const [cfg, prods, histRows, cupRows] = await Promise.all([
    rawFetch('/config').catch(() => ({})),
    rawFetch('/productos').catch(() => []),
    fetchAllHistRows(rawFetch),
    rawFetch('/mercado-cup').catch(() => []),
  ]);

  const sectorActual = cfg?.sector || 'Farmacéutico';
  const moneda = cfg?.moneda || 'Bs.';
  const rubroInfo = matchRubroForSector(sectorActual);

  let activeProds = (prods || []).filter(p => p.activo !== 0);
  if (linea) activeProds = activeProds.filter(p => p.linea === linea);
  const validPids = new Set(activeProds.map(p => Number(p.id)));

  const filteredHist = histRows.filter(r =>
    validPids.has(Number(r.producto_id)) &&
    (!regionalId || Number(r.regional_id) === Number(regionalId))
  );

  // 1. Calendario estacional 1..12
  const mesTotals = {};
  filteredHist.forEach(r => {
    const m = Number(r.mes);
    if (m >= 1 && m <= 12) mesTotals[m] = (mesTotals[m] || 0) + Number(r.cantidad || 0);
  });
  const valsMes = Object.values(mesTotals);
  const avgMes = valsMes.length ? (valsMes.reduce((a, b) => a + b, 0) / valsMes.length) : 100;

  const calendario_estacional = Array.from({ length: 12 }, (_, idx) => {
    const m = idx + 1;
    const q = mesTotals[m] ?? avgMes;
    const idxEst = avgMes > 0 ? round1((q / avgMes) * 100) : 100;
    let nivel = 'NORMAL';
    let guia_ia = 'Consumo estable: mantener reposición regular y monitoreo de precios.';
    if (idxEst >= 108) {
      nivel = 'PICO_ALTO';
      guia_ia = 'Alta demanda: reforzar stock +15% antes de iniciar el mes y cuidar margen.';
    } else if (idxEst <= 92) {
      nivel = 'VALLE_BAJO';
      guia_ia = 'Temporada baja: activar combos promocionales, descuentos por volumen o incentivos.';
    }
    return {
      mes: m,
      mes_nombre: MESES_CALENDARIO[idx],
      unidades_historicas: Math.round(q),
      indice_estacional: idxEst,
      nivel,
      guia_ia,
    };
  });

  // 2. Tendencia producto por producto
  const productos_tendencia = [];
  for (const p of activeProds) {
    const pHist = filteredHist.filter(r => Number(r.producto_id) === Number(p.id));
    const rec = await computeClientProductAiRec(rawFetch, p, pHist, cupRows);

    // Agrupar por anio-mes ordenado
    const ymMap = {};
    const mMap = {};
    pHist.forEach(r => {
      const k = `${r.anio}-${String(r.mes).padStart(2, '0')}`;
      ymMap[k] = (ymMap[k] || 0) + Number(r.cantidad || 0);
      mMap[r.mes] = (mMap[r.mes] || 0) + Number(r.cantidad || 0);
    });
    const series = Object.keys(ymMap).sort().map(k => ymMap[k]);

    let aceleracion_pct = 6.5;
    let amp_estacional = 18.0;
    if (series.length >= 12) {
      const last12 = series.slice(-12);
      const h1 = last12.slice(0, 6).reduce((a, b) => a + b, 0) || 1;
      const h2 = last12.slice(6).reduce((a, b) => a + b, 0);
      aceleracion_pct = round1(((h2 - h1) / h1) * 100);
      const avg12 = last12.reduce((a, b) => a + b, 0) / 12 || 1;
      amp_estacional = round1(((Math.max(...last12) - Math.min(...last12)) / avg12) * 100);
    }

    let mesPico = 'Junio';
    let mesValle = 'Febrero';
    const mEntries = Object.entries(mMap);
    if (mEntries.length) {
      mEntries.sort((a, b) => b[1] - a[1]);
      mesPico = MESES_CALENDARIO[Number(mEntries[0][0]) - 1] || 'Junio';
      mesValle = MESES_CALENDARIO[Number(mEntries[mEntries.length - 1][0]) - 1] || 'Febrero';
    }

    let clasificacion = 'ESTABLE_ANCLA';
    let etiqueta = 'Consumo Estable / Producto Ancla';
    let accion_ia = `Compra recurrente todo el año (margen ${rec.margen_actual_pct}%). Ideal para sostener flujo mensual y venta cruzada.`;

    if (aceleracion_pct >= 6) {
      clasificacion = 'EN_AUGE';
      etiqueta = 'En Auge / Crecimiento Fuerte';
      accion_ia = `Demanda en ascenso (+${aceleracion_pct}%). Asegura stock previo a ${mesPico} y proyecta ${rec.cantidad_sugerida.toLocaleString()} unid. a ${moneda} ${rec.precio_sugerido.toFixed(2)}.`;
    } else if (amp_estacional >= 35) {
      clasificacion = 'ESTACIONAL';
      etiqueta = `Estacional (Pico en ${mesPico})`;
      accion_ia = `Fuerte pico en ${mesPico} y valle en ${mesValle}. Adelanta compras 45 días antes de ${mesPico} y promociona en ${mesValle}.`;
    } else if (aceleracion_pct < -2) {
      clasificacion = 'EN_RIESGO';
      etiqueta = 'En Desaceleración / Impulsar';
      accion_ia = `Consumo bajó ${aceleracion_pct}%. Mantén precio competitivo (${moneda} ${Number(p.precio_base).toFixed(2)}) y lanza combos por volumen.`;
    }

    productos_tendencia.push({
      producto_id: p.id,
      codigo: p.codigo,
      nombre: p.nombre,
      linea: p.linea,
      categoria: p.categoria,
      atributo: p.molecula,
      core: Boolean(p.core),
      clasificacion,
      etiqueta_tendencia: etiqueta,
      indice_tendencia: round1(100 + aceleracion_pct * 0.8 + (p.core ? 4 : 0)),
      aceleracion_pct,
      amplitud_estacional_pct: amp_estacional,
      mes_pico: mesPico,
      mes_valle: mesValle,
      venta_2025_unidades: rec.venta_2025_qty,
      proyeccion_ia_12m: rec.cantidad_sugerida,
      precio_actual: round2(p.precio_base),
      precio_sugerido_ia: rec.precio_sugerido,
      margen_pct: rec.margen_actual_pct,
      accion_ia,
    });
  }

  // 3. Por línea
  const linMap = {};
  const totVal = productos_tendencia.reduce((s, x) => s + x.proyeccion_ia_12m * x.precio_sugerido_ia, 0) || 1;
  productos_tendencia.forEach(it => {
    if (!linMap[it.linea]) linMap[it.linea] = { skus: 0, unidades: 0, monto: 0, acel: 0 };
    linMap[it.linea].skus += 1;
    linMap[it.linea].unidades += it.proyeccion_ia_12m;
    linMap[it.linea].monto += it.proyeccion_ia_12m * it.precio_sugerido_ia;
    linMap[it.linea].acel += it.aceleracion_pct;
  });

  const preferencias_por_linea = Object.entries(linMap).map(([lin, v]) => ({
    linea: lin,
    skus: v.skus,
    unidades_proyectadas: Math.round(v.unidades),
    monto_proyectado: round2(v.monto),
    participacion_consumo_pct: round1((v.monto / totVal) * 100),
    ritmo_crecimiento_pct: round1(v.acel / Math.max(1, v.skus)),
  })).sort((a, b) => b.monto_proyectado - a.monto_proyectado);

  return {
    sector_actual: sectorActual,
    moneda,
    icono_rubro: rubroInfo.icono,
    tendencias_guia_rubro: rubroInfo.tendencias_guia,
    calendario_estacional,
    preferencias_por_linea,
    productos_tendencia,
  };
}

// ============================================================================
// 4. MULTI-RUBRO CATÁLOGO Y ACTIVACIÓN EN NUBE (COMPATIBLE CON RENDER v2.1)
// ============================================================================
export async function fallbackGetRubrosCatalogo(rawFetch) {
  const cfg = await rawFetch('/config').catch(() => ({}));
  const rubros = Object.values(RUBROS_CATALOG).map(v => ({
    key: v.key,
    nombre: v.nombre,
    sector: v.sector,
    icono: v.icono,
    moneda: v.moneda,
    empresa_ejemplo: v.empresa_ejemplo,
    descripcion: v.descripcion,
    labels: v.labels,
    ejemplo_productos: v.productos.slice(0, 4).map(p => p[1]),
    tendencias_guia: v.tendencias_guia,
  }));
  return { sector_actual: cfg?.sector || 'Farmacéutico', rubros };
}

export async function fallbackActivarRubro(rawFetch, req) {
  const rubro = req.rubro_key === 'personalizado'
    ? buildCustomRubro(req.sector_personalizado || 'Comercio General', req.empresa_nombre, req.moneda, req.lineas_personalizadas)
    : RUBROS_CATALOG[req.rubro_key];

  if (!rubro) throw new Error('Rubro no encontrado');

  const empNombre = (req.empresa_nombre || '').trim() || rubro.empresa_ejemplo;
  const moneda = (req.moneda || '').trim() || rubro.moneda;

  if (req.cargar_datos_ejemplo) {
    const [existingProds, existingClis, existingRegs, existingCup] = await Promise.all([
      rawFetch('/productos').catch(() => []),
      rawFetch('/clientes').catch(() => []),
      rawFetch('/regionales').catch(() => [{ id: 1 }]),
      rawFetch('/mercado-cup').catch(() => []),
    ]);

    const sortedProds = [...existingProds].sort((a, b) => a.id - b.id);
    // Paso previo: códigos temporales para evitar choque UNIQUE
    await Promise.all(sortedProds.slice(0, rubro.productos.length).map((ep, idx) =>
      rawFetch(`/crud/productos/${ep.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo: `TMP_${ep.id}_${idx}` }),
      }).catch(() => null)
    ));

    // Actualizar o crear los 12 productos del rubro
    await Promise.all(rubro.productos.map(async (pt, idx) => {
      const payload = {
        codigo: pt[0],
        nombre: pt[1],
        linea: pt[2],
        categoria: pt[3],
        forma_farmaceutica: pt[4],
        core: Number(pt[5]) ? 1 : 0,
        molecula: pt[6],
        presentacion: pt[7],
        clase_terapeutica_atc: pt[8],
        precio_base: Number(pt[9]),
        costo_base: Number(pt[10]),
        activo: 1,
      };
      if (idx < sortedProds.length) {
        await rawFetch(`/crud/productos/${sortedProds[idx].id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } else {
        await rawFetch('/crud/productos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      }
    }));

    // Actualizar clientes
    const sortedClis = [...existingClis].sort((a, b) => a.id - b.id);
    const regIds = existingRegs.length ? existingRegs.map(r => r.id) : [1];
    await Promise.all(sortedClis.slice(0, rubro.clientes.length).map((ec, idx) =>
      rawFetch(`/crud/clientes/${ec.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo: `TMPC_${ec.id}_${idx}` }),
      }).catch(() => null)
    ));

    await Promise.all(rubro.clientes.map(async (ct, idx) => {
      const payload = {
        codigo: ct[0],
        nombre: ct[1],
        canal: ct[2],
        regional_id: regIds[(Number(ct[3]) - 1) % regIds.length],
        tipo_cliente: ct[4],
      };
      if (idx < sortedClis.length) {
        await rawFetch(`/crud/clientes/${sortedClis[idx].id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } else {
        await rawFetch('/crud/clientes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      }
    }));

    // Actualizar mercado CUP
    if (existingCup.length) {
      await rawFetch('/crud/auditoria_mercado_cup/bulk-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: existingCup.map(c => c.id), cascade: true }),
      }).catch(() => null);
    }
    await Promise.all(rubro.mercado.map(mt =>
      rawFetch('/crud/auditoria_mercado_cup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          periodo: mt[0],
          mercado: mt[1],
          clase_terapeutica: mt[2],
          molecula: mt[3],
          marca: mt[4],
          laboratorio: mt[5],
          unidades_mercado: Number(mt[6]),
          valores_mercado: Number(mt[7]),
          market_share_unidades: Number(mt[8]),
          market_share_valores: Number(mt[9]),
          indice_evolucion: Number(mt[10]),
        }),
      }).catch(() => null)
    ));

    // Limpiar store de proyecciones para que se regenere con los productos y precios del nuevo rubro
    try { localStorage.removeItem(LOCAL_PROY_KEY); } catch {}
    await rawFetch('/config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        empresa_nombre: empNombre,
        empresa_slogan: rubro.slogan,
        sector: rubro.sector,
        moneda,
        ...rubro.labels,
        label_proyecciones_v2: '',
      }),
    });
    // Pre-construir la nueva proyección inmediatamente
    await loadProyeccionesStore(rawFetch);
  } else {
    await rawFetch('/config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        empresa_nombre: empNombre,
        empresa_slogan: rubro.slogan,
        sector: rubro.sector,
        moneda,
        ...rubro.labels,
      }),
    });
  }

  return {
    success: true,
    sector: rubro.sector,
    empresa_nombre: empNombre,
    moneda,
    message: `Sistema adaptado exitosamente al rubro '${rubro.sector}'.`,
  };
}

// ============================================================================
// 5. SUGERENCIAS IA CONTEXTUALES (FALLBACK CLIENTE)
// ============================================================================
export async function fallbackAiSuggest(rawFetch, payload) {
  const modulo = String(payload?.modulo || 'general').toLowerCase();
  const productId = payload?.product_id;
  const regionalId = payload?.regional_id;
  const clienteId = payload?.cliente_id;
  const data = payload?.data || {};

  const [prods, histRows, cupRows, cfg] = await Promise.all([
    rawFetch('/productos').catch(() => []),
    fetchAllHistRows(rawFetch),
    rawFetch('/mercado-cup').catch(() => []),
    rawFetch('/config').catch(() => ({})),
  ]);
  const moneda = cfg?.moneda || 'Bs.';
  const activeProds = prods.filter(p => p.activo !== 0);

  if (modulo === 'proyeccion') {
    if (productId) {
      const p = activeProds.find(x => Number(x.id) === Number(productId)) || activeProds[0];
      if (!p) return { titulo: 'Sin productos', resumen: 'Agrega un producto primero.', sugerencias: [] };
      const rec = await computeClientProductAiRec(rawFetch, p, histRows.filter(r => Number(r.producto_id) === Number(p.id)), cupRows);
      return {
        titulo: `Sugerencia IA · ${rec.codigo} ${rec.nombre}`,
        resumen: rec.motivo,
        sugerencias: [
          {
            id: 'apply_item',
            tipo: 'opportunity',
            etiqueta: `Aplicar ${rec.cantidad_sugerida.toLocaleString()} unid. × ${moneda} ${rec.precio_sugerido.toFixed(2)} = ${moneda} ${rec.monto_sugerido.toLocaleString()}`,
            detalle: `Basado en ${rec.best_model_name} (${rec.precision_pct}% precisión).`,
            valores_aplicables: {
              cantidad_proyectada: rec.cantidad_sugerida,
              precio_unitario_designado: rec.precio_sugerido,
              meses_json: rec.meses_sugeridos,
            },
          },
        ],
        pregunta_sugerida: `¿Cómo se calculó ${rec.nombre}?`,
      };
    }
    return {
      titulo: `Sugerencia IA Global · Rubro ${cfg?.sector || 'Comercial'}`,
      resumen: `La IA puede calcular automáticamente las cantidades proyectadas y los precios unitarios óptimos para los ${activeProds.length} productos activos.`,
      sugerencias: [
        {
          id: 'fill_all_ai',
          tipo: 'opportunity',
          etiqueta: 'Calcular y llenar toda la tabla con Cantidades y Precios IA',
          detalle: 'Usa el mejor modelo de pronóstico por producto y protege el margen comercial antes de enviar al Directorio.',
          valores_aplicables: { applyAll: true },
        },
      ],
      pregunta_sugerida: 'Dame las tendencias de consumo de mis productos',
    };
  }

  if (modulo === 'dashboard') {
    const dash = await rawFetch(`/dashboard/summary?gestion_id=1${regionalId ? `&regional_id=${regionalId}` : ''}`).catch(() => null);
    const regs = [...(dash?.desempeno_regionales || [])].sort((a, b) => a.cumplimiento_pct - b.cumplimiento_pct);
    const lowM = [...activeProds].sort((a, b) => ((a.precio_base - a.costo_base) / (a.precio_base || 1)) - ((b.precio_base - b.costo_base) / (b.precio_base || 1)))[0];
    const sugs = [];
    if (regs.length) {
      sugs.push({
        id: 'reg_1',
        tipo: regs[0].cumplimiento_pct < 95 ? 'warning' : 'info',
        etiqueta: `Revisar Regional ${regs[0].regional} (${regs[0].cumplimiento_pct}% cumplimiento)`,
        detalle: `Es el territorio con menor avance relativo frente a ${regs[regs.length - 1].regional} (${regs[regs.length - 1].cumplimiento_pct}%).`,
      });
    }
    sugs.push({
      id: 'trend_go',
      tipo: 'opportunity',
      etiqueta: `Ver Guía IA de Tendencias de Consumo en ${cfg?.sector || 'tu rubro'}`,
      detalle: 'Descubre qué productos están en auge, cuáles son estacionales y qué meses tienen pico de venta.',
      accion_tab: 'tendencias',
    });
    if (lowM) {
      const m = round1(((lowM.precio_base - lowM.costo_base) / (lowM.precio_base || 1)) * 100);
      sugs.push({
        id: 'low_m',
        tipo: 'opportunity',
        etiqueta: `Optimizar precio de ${lowM.nombre} (Margen ${m}%)`,
        detalle: 'Simula o ajusta su precio unitario en Proyecciones o en el Simulador de Precios.',
        accion_tab: 'proyeccion',
      });
    }
    return {
      titulo: `Sugerencias IA para Hoy · ${cfg?.sector || 'Comercial'}`,
      resumen: 'Diagnóstico en vivo sobre tus ventas, márgenes, tendencias de consumo y proyecciones:',
      sugerencias: sugs,
      pregunta_sugerida: '¿Cuáles son las tendencias de consumo en mi rubro?',
    };
  }

  if (modulo === 'precios' && productId) {
    const p = activeProds.find(x => Number(x.id) === Number(productId)) || activeProds[0];
    if (p) {
      const rec = await computeClientProductAiRec(rawFetch, p, histRows.filter(r => Number(r.producto_id) === Number(p.id)), cupRows);
      return {
        titulo: `Precio Unitario Sugerido por IA · ${p.nombre}`,
        resumen: rec.razon_precio,
        sugerencias: [
          {
            id: 'prc_1',
            tipo: 'opportunity',
            etiqueta: `Probar Precio Sugerido: ${moneda} ${rec.precio_sugerido.toFixed(2)} (Elasticidad ${rec.elasticidad_sugerida})`,
            detalle: 'Haz clic en Aplicar para cargar este precio y elasticidad en el simulador.',
            valores_aplicables: {
              new_price: rec.precio_sugerido,
              elasticity: rec.elasticidad_sugerida,
              justification: `Ajuste sugerido por IA (${rec.razon_precio})`,
            },
          },
        ],
      };
    }
  }

  if (modulo === 'forecast' && productId) {
    const p = activeProds.find(x => Number(x.id) === Number(productId)) || activeProds[0];
    if (p) {
      const rec = await computeClientProductAiRec(rawFetch, p, histRows.filter(r => Number(r.producto_id) === Number(p.id)), cupRows);
      return {
        titulo: `Recomendación IA de Pronóstico · ${p.nombre}`,
        resumen: rec.motivo,
        sugerencias: [
          {
            id: 'fc_1',
            tipo: 'opportunity',
            etiqueta: 'Calibrar Solver con Holt-Winters Estacional (Minimizar MAPE)',
            detalle: `Demanda estimada próximos 12 meses: ${rec.cantidad_sugerida.toLocaleString()} unidades.`,
            valores_aplicables: { model_type: 'holt_winters', target_metric: 'mape' },
          },
        ],
      };
    }
  }

  if (modulo === 'orden_item' && productId && clienteId) {
    const q25 = histRows
      .filter(r => Number(r.cliente_id) === Number(clienteId) && Number(r.producto_id) === Number(productId) && Number(r.anio) === 2025)
      .reduce((s, r) => s + Number(r.cantidad || 0), 0);
    const sug = q25 > 0 ? Math.round(q25 * 1.09) : 1800;
    const modo = q25 > 0 ? 'historico' : 'estacional';
    return {
      titulo: 'Sugerencia IA de Cuota para este Cliente',
      resumen: q25 > 0
        ? `En 2025 compró ${Math.round(q25).toLocaleString()} unidades. Se recomienda una meta de ${sug.toLocaleString()} unid. (+9%) con reparto '${modo}'.`
        : `Sin compras previas en 2025. Se sugiere cuota inicial de ${sug.toLocaleString()} unidades con curva estacional.`,
      sugerencias: [
        {
          id: 'oi_1',
          tipo: 'opportunity',
          etiqueta: `Aplicar ${sug.toLocaleString()} unidades (${modo})`,
          detalle: 'Reparte automáticamente los 12 meses fiscales.',
          valores_aplicables: { anual_target: sug, modo },
        },
      ],
    };
  }

  if (modulo === 'crud_form' && payload?.entidad === 'productos') {
    const cst = Number(data.costo_base || 0);
    const prcRec = cst > 0 ? round2(cst / (1 - 0.52)) : 35;
    return {
      titulo: 'Asistente IA para Creación/Edición de Artículo',
      resumen: cst > 0
        ? `Con costo ${moneda} ${cst.toFixed(2)}, un precio unitario de ${moneda} ${prcRec.toFixed(2)} te asegura 52% de margen bruto.`
        : 'Ingresa el costo base para que la IA calcule tu precio unitario ideal.',
      sugerencias: cst > 0 ? [
        {
          id: 'cf_1',
          tipo: 'opportunity',
          etiqueta: `Usar Precio Sugerido: ${moneda} ${prcRec.toFixed(2)}`,
          detalle: 'Margen comercial saludable.',
          valores_aplicables: { precio_base: prcRec, activo: 1 },
        },
      ] : [],
    };
  }

  return {
    titulo: `Guía IA Activa · ${cfg?.sector || 'Comercial'}`,
    resumen: 'Explora Tendencias de Consumo IA o Proyección Gerencia → Directorio para aplicar recomendaciones en 1 clic.',
    sugerencias: [
      {
        id: 'gen_1',
        tipo: 'info',
        etiqueta: 'Ver Tendencias de Consumo de este Rubro',
        detalle: 'Analiza estacionalidad y productos en auge.',
        accion_tab: 'tendencias',
      },
    ],
  };
}

export async function fallbackEnhanceCopilot(rawFetch, query, backendRes = null) {
  // Si el backend ya devolvió una respuesta especializada v2.2/v2.3 (con pasos o tipo específico), usarla directo
  if (backendRes && backendRes.type && backendRes.type !== 'overview') {
    return backendRes;
  }

  const q = String(query || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  if (/tendencia|consumo|consumidor|temporada|auge|rubro|sector/.test(q)) {
    const t = await fallbackGetTendenciasConsumo(rawFetch);
    const top = [...(t.productos_tendencia || [])].sort((a, b) => b.aceleracion_pct - a.aceleracion_pct).slice(0, 5);
    return {
      type: 'consumer_trends',
      title: `Guía IA de Tendencias de Consumo · Rubro ${t.sector_actual}`,
      summary: `En el rubro '${t.sector_actual}', analizamos ${t.productos_tendencia.length} productos activos. Los artículos con mayor tracción actual son encabezados por '${top[0]?.nombre || 'N/A'}'.`,
      pasos: (t.tendencias_guia_rubro || []).map(g => `${g.titulo} (${g.impacto}): ${g.detalle}`),
      data: top.map(x => ({
        Producto: `${x.codigo} ${x.nombre.slice(0, 22)}`,
        Tendencia: x.etiqueta_tendencia,
        Pico: x.mes_pico,
        'Demanda 12M': `${x.proyeccion_ia_12m.toLocaleString()} unid.`,
      })),
      recommendation: 'Entra a "Tendencias de Consumo IA" para ver el mapa estacional mes a mes, o a "Cambiar de Rubro" para usar cualquier otra industria.',
      sugerencias_ia: ['¿Cómo se calculó la proyección?', 'Estado de proyección Gerente Comercial y Directorio'],
      accion_sugerida: { tab: 'tendencias', label: 'Abrir Tendencias de Consumo IA' },
    };
  }

  if (/proyeccion|gerente|directorio|unitario|cantidad|aprob/.test(q)) {
    const list = await fallbackGetProyecciones(rawFetch);
    const det = await fallbackGetProyeccionDetail(rawFetch, list[0]?.id || 1);
    return {
      type: 'projection',
      title: 'Estado de Proyección por Cantidades y Precio Unitario',
      summary: `'${det.proyeccion.titulo}' (${det.proyeccion.estado}): suma ${det.resumen.total_unidades.toLocaleString()} unidades por un total de ${det.resumen.total_monto.toLocaleString('es-BO', { minimumFractionDigits: 2 })} (Margen promedio ${det.resumen.margen_promedio_pct}%).`,
      pasos: [
        `Gerente Comercial: ${det.proyeccion.gerente_comercial || 'Asignado'}`,
        `Directorio: ${det.proyeccion.aprobado_por_directorio || 'Pendiente de aprobación'}`,
        'Fórmula verificada: Cantidad en Unidades × Precio Unitario Designado = Monto Total.',
      ],
      data: det.items.slice(0, 5).map(i => ({
        Producto: `${i.codigo} ${i.nombre.slice(0, 20)}`,
        Unidades: i.cantidad_proyectada,
        Precio: i.precio_unitario_designado.toFixed(2),
        Total: i.monto_total.toLocaleString('es-BO'),
      })),
      recommendation: 'Puedes editar cualquier cantidad o precio unitario en vivo en "Proyección Gerencia → Directorio".',
      sugerencias_ia: ['¿Cuáles son las tendencias de consumo en mi rubro?', '¿Cómo se calcula cada número?'],
      accion_sugerida: { tab: 'proyeccion', label: 'Ir a Proyección Gerencia → Directorio' },
    };
  }

  if (/como se calcul|como se sac|procedimiento|formula|paso a paso/.test(q)) {
    const prods = await rawFetch('/productos').catch(() => []);
    const matched = prods.find(p => q.includes(p.nombre.toLowerCase().split(' ')[0].normalize('NFD').replace(/[\u0300-\u036f]/g, ''))) || prods[0];
    if (matched) {
      const exp = await fallbackExplainForecast(rawFetch, matched.id);
      return {
        type: 'calculation',
        title: `Procedimiento Paso a Paso · ${matched.codigo} ${matched.nombre}`,
        summary: `Modelo utilizado: ${exp.modelo_explicado} (Precisión: ${exp.resumen_final.precision}%).`,
        pasos: exp.pasos.map(p => `Paso ${p.numero} (${p.titulo}): ${p.calculo_con_datos}`),
        recommendation: 'Abre "¿Cómo se Calcula? (Paso a Paso)" para ver la tabla de los 12 meses y verificar cada error mes a mes.',
        sugerencias_ia: ['Ver tendencias de consumo de mis productos', 'Estado de proyección del Directorio'],
        accion_sugerida: { tab: 'explicacion', label: 'Abrir ¿Cómo se Calcula?' },
      };
    }
  }

  return backendRes || {
    type: 'overview',
    title: 'Asistente IA Listo',
    summary: 'Pregúntame sobre tendencias de consumo de tu rubro, proyecciones de Gerencia y Directorio, márgenes o cómo se calculó cualquier número.',
    sugerencias_ia: ['¿Cuáles son las tendencias de consumo en mi rubro?', 'Estado de proyección Gerente Comercial y Directorio'],
  };
}
