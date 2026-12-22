import React, { useEffect, useState } from 'react';
import { api } from '../api';
import {
  Briefcase, Sparkles, CheckCircle2, Clock, AlertTriangle, Calculator,
  Calendar, Plus, Send, ShieldCheck, RotateCcw, Search, Trash2, FileCheck, Save, Percent
} from 'lucide-react';
import AiSuggestBox from './AiSuggestBox';
import CalculoStepModal from './CalculoStepModal';

const MESES_NOMBRES = [
  'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre',
  'Octubre', 'Noviembre', 'Diciembre', 'Enero', 'Febrero', 'Marzo'
];

const ESTADO_META = {
  BORRADOR: { label: 'Borrador (En elaboración)', color: '#94a3b8', bg: 'rgba(148,163,184,0.15)' },
  DESIGNADO_GERENCIA: { label: 'Designado por Gerente Comercial · Pendiente Directorio', color: '#38bdf8', bg: 'rgba(56,189,248,0.16)' },
  APROBADO_DIRECTORIO: { label: 'Aprobado por Directorio', color: '#34d399', bg: 'rgba(16,185,129,0.18)' },
  OBSERVADO: { label: 'Observado por Directorio · Requiere Ajuste', color: '#fbbf24', bg: 'rgba(245,158,11,0.18)' },
};

export default function ProyeccionComercialView({ onAskCopilot, onNavigate }) {
  const [proyecciones, setProyecciones] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [config, setConfig] = useState({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [lineaFilter, setLineaFilter] = useState('');
  const [savingId, setSavingId] = useState(null);
  const [savingAll, setSavingAll] = useState(false);
  const [toast, setToast] = useState('');

  // Draft values map per product_id for live calculation on every keystroke
  const [drafts, setDrafts] = useState({});

  // Quick Calculator controls
  const [calcQtyGrowth, setCalcQtyGrowth] = useState(10);
  const [calcPriceAdj, setCalcPriceAdj] = useState(5);
  const [calcTargetMargin, setCalcTargetMargin] = useState(55);

  // Modals
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newForm, setNewForm] = useState({
    titulo: 'Proyección Comercial Gestión 2026-2027',
    descripcion: 'Proyección en unidades y precios unitarios para revisión del Directorio',
    modo_inicial: 'ia',
    crecimiento_pct: 8,
    gerente_comercial: 'Lic. Carlos Montero (Gerente Comercial)',
  });
  const [monthsModal, setMonthsModal] = useState({ open: false, item: null, meses: [] });
  const [aiItemModal, setAiItemModal] = useState({ open: false, item: null });
  const [stepModal, setStepModal] = useState({ open: false, productoId: null, title: '' });

  // Governance forms
  const [gerenteNombre, setGerenteNombre] = useState('Lic. Carlos Montero (Gerente Comercial)');
  const [gerenteComentario, setGerenteComentario] = useState('');
  const [dirNombre, setDirNombre] = useState('Directorio Ejecutivo');
  const [dirActa, setDirActa] = useState('ACTA-DIR-2026-01');
  const [dirComentario, setDirComentario] = useState('');
  const [syncOficial, setSyncOficial] = useState(true);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const initDraftsAndForms = (det) => {
    if (!det) return;
    const map = {};
    (det.items || []).forEach(it => {
      map[it.producto_id] = {
        cantidad: String(Math.round(Number(it.cantidad_proyectada) || 0)),
        precio: String(Number(it.precio_unitario_designado || 0).toFixed(2)),
      };
    });
    setDrafts(map);
    if (det.proyeccion) {
      setGerenteNombre(det.proyeccion.gerente_comercial || 'Lic. Carlos Montero (Gerente Comercial)');
      setGerenteComentario(det.proyeccion.comentario_gerencia || '');
      if (det.proyeccion.aprobado_por_directorio) setDirNombre(det.proyeccion.aprobado_por_directorio);
      if (det.proyeccion.acta_directorio) setDirActa(det.proyeccion.acta_directorio);
      if (det.proyeccion.comentario_directorio) setDirComentario(det.proyeccion.comentario_directorio);
    }
  };

  const loadListAndDetail = async (targetId = null) => {
    setLoading(true);
    try {
      const [list, cfg] = await Promise.all([
        api.getProyecciones().catch(() => []),
        api.getConfig().catch(() => ({})),
      ]);
      const safeList = Array.isArray(list) ? list : [];
      setProyecciones(safeList);
      setConfig(cfg || {});
      const idToLoad = targetId || selectedId || safeList[0]?.id || 1;
      setSelectedId(idToLoad);
      const det = await api.getProyeccionDetail(idToLoad);
      setDetail(det);
      initDraftsAndForms(det);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const refreshDetail = async (id = selectedId) => {
    if (!id) return;
    const [det, list] = await Promise.all([
      api.getProyeccionDetail(id),
      api.getProyecciones().catch(() => []),
    ]);
    setDetail(det);
    if (Array.isArray(list)) setProyecciones(list);
    initDraftsAndForms(det);
  };

  useEffect(() => {
    loadListAndDetail();
  }, []);

  const handleSelectProyeccion = async (id) => {
    setSelectedId(id);
    setLoading(true);
    try {
      const det = await api.getProyeccionDetail(id);
      setDetail(det);
      initDraftsAndForms(det);
    } finally {
      setLoading(false);
    }
  };

  const isLocked = detail?.proyeccion?.estado === 'APROBADO_DIRECTORIO';
  const moneda = config.moneda || 'Bs.';

  const handleDraftChange = (productoId, field, value) => {
    setDrafts(prev => ({
      ...prev,
      [productoId]: {
        ...(prev[productoId] || {}),
        [field]: value,
      },
    }));
  };

  const saveRowValues = async (item, overrideQty = null, overridePrice = null, overrideMeses = null) => {
    if (isLocked) return;
    const d = drafts[item.producto_id] || {};
    const qty = overrideQty !== null ? Math.max(0, Math.round(Number(overrideQty))) : Math.max(0, Math.round(parseFloat(d.cantidad) || 0));
    const prc = overridePrice !== null ? Math.max(0, Number(overridePrice)) : Math.max(0, parseFloat(d.precio) || 0);

    setSavingId(item.producto_id);
    try {
      await api.updateProyeccionItem(selectedId, item.producto_id, {
        cantidad_proyectada: qty,
        precio_unitario_designado: Number(prc.toFixed(2)),
        meses_json: overrideMeses || null,
        notas: item.notas || '',
      });
      await refreshDetail(selectedId);
      showToast(`✓ Calculado y guardado ${item.codigo}: ${qty.toLocaleString()} × ${moneda} ${prc.toFixed(2)} = ${moneda} ${Math.round(qty * prc).toLocaleString('es-BO')}`);
    } catch (err) {
      alert('Error al guardar: ' + err.message);
    } finally {
      setSavingId(null);
    }
  };

  // Guardar todas las filas editadas de un solo clic
  const handleSaveAllRows = async () => {
    if (isLocked || !detail?.items) return;
    setSavingAll(true);
    try {
      for (const it of detail.items) {
        const d = drafts[it.producto_id];
        if (!d) continue;
        const qty = Math.max(0, Math.round(parseFloat(d.cantidad) || 0));
        const prc = Math.max(0, Number((parseFloat(d.precio) || 0).toFixed(2)));
        if (Math.abs(qty - (it.cantidad_proyectada || 0)) > 0.01 || Math.abs(prc - (it.precio_unitario_designado || 0)) > 0.005) {
          await api.updateProyeccionItem(selectedId, it.producto_id, {
            cantidad_proyectada: qty,
            precio_unitario_designado: prc,
            meses_json: null,
            notas: it.notas || '',
          });
        }
      }
      await refreshDetail(selectedId);
      showToast('✓ Todos los cálculos fueron guardados correctamente');
    } catch (err) {
      alert('Error guardando cambios: ' + err.message);
    } finally {
      setSavingAll(false);
    }
  };

  // Calculadora rápida 1: Calcular cantidades desde Venta 2025 + %
  const handleCalcFromHistoryGrowth = async () => {
    if (isLocked || !detail?.items) return;
    setSavingAll(true);
    try {
      const factor = 1 + (Number(calcQtyGrowth) || 0) / 100;
      for (const it of detail.items) {
        const base = Number(it.venta_2025_qty) > 0 ? Number(it.venta_2025_qty) : (Number(it.cantidad_proyectada) || 1200);
        const newQty = Math.max(0, Math.round(base * factor));
        const curPrc = parseFloat(drafts[it.producto_id]?.precio ?? it.precio_unitario_designado) || it.precio_base || 0;
        await api.updateProyeccionItem(selectedId, it.producto_id, {
          cantidad_proyectada: newQty,
          precio_unitario_designado: Number(curPrc.toFixed(2)),
        });
      }
      await refreshDetail(selectedId);
      showToast(`✓ Cantidades recalculadas con ${calcQtyGrowth >= 0 ? '+' : ''}${calcQtyGrowth}% sobre base histórica`);
    } finally {
      setSavingAll(false);
    }
  };

  // Calculadora rápida 2: Ajustar precios unitarios %
  const handleCalcPricePct = async () => {
    if (isLocked || !detail?.items) return;
    setSavingAll(true);
    try {
      const factor = 1 + (Number(calcPriceAdj) || 0) / 100;
      for (const it of detail.items) {
        const curQty = Math.round(parseFloat(drafts[it.producto_id]?.cantidad ?? it.cantidad_proyectada) || 0);
        const curPrc = parseFloat(drafts[it.producto_id]?.precio ?? it.precio_unitario_designado) || it.precio_base || 0;
        const newPrc = Math.max(0.1, Number((curPrc * factor).toFixed(2)));
        await api.updateProyeccionItem(selectedId, it.producto_id, {
          cantidad_proyectada: curQty,
          precio_unitario_designado: newPrc,
        });
      }
      await refreshDetail(selectedId);
      showToast(`✓ Precios unitarios y montos recalculados (${calcPriceAdj >= 0 ? '+' : ''}${calcPriceAdj}%)`);
    } finally {
      setSavingAll(false);
    }
  };

  // Calculadora rápida 3: Calcular precio unitario según margen objetivo %
  const handleCalcTargetMargin = async () => {
    if (isLocked || !detail?.items) return;
    const m = Math.min(90, Math.max(5, Number(calcTargetMargin) || 50)) / 100;
    setSavingAll(true);
    try {
      for (const it of detail.items) {
        const curQty = Math.round(parseFloat(drafts[it.producto_id]?.cantidad ?? it.cantidad_proyectada) || 0);
        const cst = Number(it.costo_base || 0);
        const newPrc = cst > 0 ? Number((cst / (1 - m)).toFixed(2)) : Number(it.precio_unitario_designado || 10);
        await api.updateProyeccionItem(selectedId, it.producto_id, {
          cantidad_proyectada: curQty,
          precio_unitario_designado: newPrc,
        });
      }
      await refreshDetail(selectedId);
      showToast(`✓ Precios unitarios calculados para lograr ${calcTargetMargin}% de margen bruto`);
    } finally {
      setSavingAll(false);
    }
  };

  const handleApplyAllAi = async () => {
    if (isLocked) return;
    setSavingAll(true);
    try {
      const res = await api.aplicarIaProyeccion(selectedId, {
        producto_id: null,
        aplicar_cantidad: true,
        aplicar_precio: true,
      });
      await refreshDetail(selectedId);
      showToast(`✨ IA calculó y aplicó cantidades y precios en ${res.updated} productos`);
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingAll(false);
    }
  };

  const handleCreateProyeccion = async (e) => {
    e.preventDefault();
    try {
      const res = await api.createProyeccion(newForm);
      setNewModalOpen(false);
      await loadListAndDetail(res.id);
      showToast('✓ Nueva proyección creada y calculada');
    } catch (err) {
      alert('Error al crear proyección: ' + err.message);
    }
  };

  const handleDesignarGerencia = async () => {
    await handleSaveAllRows();
    try {
      await api.designarGerencia(selectedId, {
        gerente_comercial: gerenteNombre,
        comentario: gerenteComentario,
      });
      await refreshDetail(selectedId);
      showToast('📩 Designado por Gerente Comercial y enviado al Directorio');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleAprobarDirectorio = async () => {
    await handleSaveAllRows();
    try {
      const res = await api.aprobarDirectorio(selectedId, {
        aprobado_por_directorio: dirNombre,
        acta_directorio: dirActa,
        comentario: dirComentario,
        sincronizar_presupuesto_oficial: syncOficial,
      });
      await refreshDetail(selectedId);
      showToast(
        `✅ Proyección Aprobada por Directorio` +
        (res.synced_items ? ` (${res.synced_items} celdas sincronizadas en Presupuesto Oficial)` : '')
      );
    } catch (err) {
      alert(err.message);
    }
  };

  const handleObservarDirectorio = async () => {
    if (!dirComentario.trim()) {
      alert('Escribe una observación para devolver la proyección al Gerente Comercial.');
      return;
    }
    try {
      await api.observarDirectorio(selectedId, {
        revisor: dirNombre,
        comentario: dirComentario,
      });
      await refreshDetail(selectedId);
      showToast('↩️ Observado y devuelto a Gerencia Comercial');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleReabrir = async () => {
    if (!window.confirm('¿Reabrir esta proyección a Borrador para modificar cantidades o precios?')) return;
    try {
      await api.reabrirProyeccion(selectedId);
      await refreshDetail(selectedId);
      showToast('Proyección reabierta para ajustes');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteProyeccion = async () => {
    if (proyecciones.length <= 1) {
      alert('Debe mantenerse al menos una proyección activa.');
      return;
    }
    if (!window.confirm(`¿Eliminar la proyección "${detail?.proyeccion?.titulo}"?`)) return;
    try {
      await api.deleteProyeccion(selectedId);
      setSelectedId(null);
      await loadListAndDetail(null);
      showToast('Proyección eliminada');
    } catch (err) {
      alert(err.message);
    }
  };

  if (loading && !detail) {
    return (
      <div className="card" style={{ padding: '60px', textAlign: 'center', color: 'var(--text-muted)' }}>
        ⏳ Cargando productos y calculando Proyección Cantidades × Precio Unitario...
      </div>
    );
  }

  const proy = detail?.proyeccion || {};
  const resumen = detail?.resumen || {};
  const items = detail?.items || [];
  const logs = detail?.logs || [];
  const estadoInfo = ESTADO_META[proy.estado] || ESTADO_META.BORRADOR;

  const lineas = [...new Set(items.map(i => i.linea).filter(Boolean))];
  const filteredItems = items.filter(it => {
    const matchLinea = !lineaFilter || it.linea === lineaFilter;
    const q = search.trim().toLowerCase();
    const matchSearch = !q || it.nombre.toLowerCase().includes(q) || it.codigo.toLowerCase().includes(q);
    return matchLinea && matchSearch;
  });

  // Cálculos instantáneos en vivo mientras el usuario escribe cualquier número
  let liveTotalUnidades = 0;
  let liveTotalMonto = 0;
  let liveTotalCosto = 0;
  let anyDirty = false;

  items.forEach(it => {
    const d = drafts[it.producto_id];
    const q = d ? Math.max(0, parseFloat(d.cantidad) || 0) : Number(it.cantidad_proyectada || 0);
    const p = d ? Math.max(0, parseFloat(d.precio) || 0) : Number(it.precio_unitario_designado || 0);
    liveTotalUnidades += q;
    liveTotalMonto += q * p;
    liveTotalCosto += q * Number(it.costo_base || 0);
    if (d && (Math.abs(q - (it.cantidad_proyectada || 0)) > 0.01 || Math.abs(p - (it.precio_unitario_designado || 0)) > 0.005)) {
      anyDirty = true;
    }
  });

  const livePrecioProm = liveTotalUnidades > 0 ? liveTotalMonto / liveTotalUnidades : 0;
  const liveGanancia = liveTotalMonto - liveTotalCosto;
  const liveMargenPct = liveTotalMonto > 0 ? (liveGanancia / liveTotalMonto) * 100 : 0;
  const liveCrec2025 = resumen.venta_2025_imp > 0 ? ((liveTotalMonto - resumen.venta_2025_imp) / resumen.venta_2025_imp) * 100 : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Top Selection & Creation Header */}
      <div className="card" style={{ padding: '16px 20px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <Briefcase size={20} color="var(--accent-cyan)" />
            <select
              className="custom-select"
              style={{ minWidth: '290px', fontWeight: 700 }}
              value={selectedId || ''}
              onChange={e => handleSelectProyeccion(parseInt(e.target.value))}
            >
              {proyecciones.map(pr => (
                <option key={pr.id} value={pr.id}>
                  #{pr.id} · {pr.titulo} ({pr.estado})
                </option>
              ))}
            </select>

            <span style={{
              padding: '5px 12px', borderRadius: '20px', fontSize: '0.76rem', fontWeight: 700,
              color: estadoInfo.color, background: estadoInfo.bg, border: `1px solid ${estadoInfo.color}44`
            }}>
              {estadoInfo.label}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {toast && (
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--accent-emerald)' }}>
                {toast}
              </span>
            )}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={async () => {
                if (anyDirty) await handleSaveAllRows();
                setStepModal({ open: true, productoId: null, title: 'Cómo se calcula la Proyección Total (Cantidad × Precio Unitario)' });
              }}
            >
              <Calculator size={15} color="var(--accent-cyan)" /> ¿Cómo se calculó?
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setNewModalOpen(true)}>
              <Plus size={15} /> Nueva Proyección
            </button>
            {proyecciones.length > 1 && (
              <button
                type="button"
                className="btn btn-secondary"
                style={{ color: 'var(--accent-rose)', padding: '8px 10px' }}
                title="Eliminar esta proyección"
                onClick={handleDeleteProyeccion}
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 3-Step Visual Workflow */}
      <div className="workflow-stepper">
        <div className={`workflow-step ${proy.estado === 'BORRADOR' ? 'active' : 'done'}`}>
          <div className="step-number-badge">1</div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>Cantidades × Precio Unitario</div>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
              Cálculo automático en vivo al escribir o usando la Calculadora Rápida / IA.
            </div>
          </div>
        </div>

        <div className={`workflow-step ${proy.estado === 'DESIGNADO_GERENCIA' ? 'active' : (proy.estado === 'APROBADO_DIRECTORIO' ? 'done' : (proy.estado === 'OBSERVADO' ? 'warn' : ''))}`}>
          <div className="step-number-badge">2</div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>Designado por Gerente Comercial</div>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
              {proy.fecha_designacion ? `Por ${proy.gerente_comercial} (${String(proy.fecha_designacion).slice(0, 10)})` : 'Pendiente designación formal de Gerencia.'}
            </div>
          </div>
        </div>

        <div className={`workflow-step ${proy.estado === 'APROBADO_DIRECTORIO' ? 'done' : (proy.estado === 'OBSERVADO' ? 'warn' : '')}`}>
          <div className="step-number-badge">3</div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>Aprobado por el Directorio</div>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
              {proy.estado === 'APROBADO_DIRECTORIO'
                ? `Aprobado por ${proy.aprobado_por_directorio} (${proy.acta_directorio || 'Sin acta'})`
                : proy.estado === 'OBSERVADO'
                  ? 'Observado por Directorio · Ajustar y reenviar'
                  : 'Revisión y firma final del Directorio.'}
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards Calculated Live */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Total Cantidades (En Número)</span>
          </div>
          <div className="kpi-value">{Math.round(liveTotalUnidades).toLocaleString()} unid.</div>
          <div className="kpi-subtext">
            <span>Promedio: {Math.round(liveTotalUnidades / 12).toLocaleString()} unid/mes | 2025: {(resumen.venta_2025_qty || 0).toLocaleString()}</span>
          </div>
        </div>

        <div className="kpi-card purple">
          <div className="kpi-header">
            <span className="kpi-label">Precio Unitario Promedio</span>
          </div>
          <div className="kpi-value">{moneda} {livePrecioProm.toFixed(2)}</div>
          <div className="kpi-subtext">
            <span>Designado por Gerente Comercial</span>
          </div>
        </div>

        <div className="kpi-card emerald">
          <div className="kpi-header">
            <span className="kpi-label">Ingreso Total (Cant. × Precio)</span>
          </div>
          <div className="kpi-value">{moneda} {Math.round(liveTotalMonto).toLocaleString('es-BO')}</div>
          <div className="kpi-subtext">
            <span style={{ color: liveCrec2025 >= 0 ? 'var(--accent-emerald)' : 'var(--accent-rose)', fontWeight: 700 }}>
              {liveCrec2025 >= 0 ? `+${liveCrec2025.toFixed(1)}%` : `${liveCrec2025.toFixed(1)}%`} vs 2025
            </span>
          </div>
        </div>

        <div className="kpi-card amber">
          <div className="kpi-header">
            <span className="kpi-label">Ganancia y Margen Estimado</span>
          </div>
          <div className="kpi-value">{liveMargenPct.toFixed(1)}%</div>
          <div className="kpi-subtext">
            <span>Ganancia neta: {moneda} {Math.round(liveGanancia).toLocaleString('es-BO')}</span>
          </div>
        </div>
      </div>

      {/* CALCULADORA RÁPIDA COMERCIAL */}
      {!isLocked && (
        <div className="card" style={{ padding: '16px 20px', border: '1px solid rgba(56, 189, 248, 0.3)', background: 'rgba(15, 23, 42, 0.8)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, color: '#38bdf8', fontSize: '0.9rem' }}>
              <Calculator size={18} /> Calculadora Rápida de Cantidades y Precios Unitarios
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-solver" disabled={savingAll} onClick={handleApplyAllAi}>
                <Sparkles size={14} /> {savingAll ? 'Calculando...' : 'Calcular Todo con IA'}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={savingAll}
                onClick={handleSaveAllRows}
              >
                <Save size={14} /> {savingAll ? 'Guardando...' : 'Guardar Todos los Cálculos'}
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '12px' }}>
            {/* Calc 1 */}
            <div style={{ background: 'rgba(255,255,255,0.03)', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', fontWeight: 600 }}>1. Proyectar Cantidades vs 2025 (%)</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                  <input
                    type="number"
                    step="1"
                    className="input-control"
                    style={{ width: '75px', padding: '5px 8px' }}
                    value={calcQtyGrowth}
                    onChange={e => setCalcQtyGrowth(parseFloat(e.target.value) || 0)}
                  />
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>%</span>
                </div>
              </div>
              <button type="button" className="btn btn-secondary" style={{ fontSize: '0.75rem', padding: '6px 10px' }} disabled={savingAll} onClick={handleCalcFromHistoryGrowth}>
                Calcular Cant.
              </button>
            </div>

            {/* Calc 2 */}
            <div style={{ background: 'rgba(255,255,255,0.03)', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', fontWeight: 600 }}>2. Variar Precios Unitarios (%)</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                  <input
                    type="number"
                    step="0.5"
                    className="input-control"
                    style={{ width: '75px', padding: '5px 8px' }}
                    value={calcPriceAdj}
                    onChange={e => setCalcPriceAdj(parseFloat(e.target.value) || 0)}
                  />
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>%</span>
                </div>
              </div>
              <button type="button" className="btn btn-secondary" style={{ fontSize: '0.75rem', padding: '6px 10px' }} disabled={savingAll} onClick={handleCalcPricePct}>
                Ajustar Precios
              </button>
            </div>

            {/* Calc 3 */}
            <div style={{ background: 'rgba(255,255,255,0.03)', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', fontWeight: 600 }}>3. Precio por Margen Deseado (%)</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                  <input
                    type="number"
                    min="5"
                    max="85"
                    step="1"
                    className="input-control"
                    style={{ width: '75px', padding: '5px 8px' }}
                    value={calcTargetMargin}
                    onChange={e => setCalcTargetMargin(parseFloat(e.target.value) || 50)}
                  />
                  <Percent size={13} color="var(--text-dim)" />
                </div>
              </div>
              <button type="button" className="btn btn-secondary" style={{ fontSize: '0.75rem', padding: '6px 10px' }} disabled={savingAll} onClick={handleCalcTargetMargin}>
                Fijar Margen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global AI Suggestion Banner */}
      <AiSuggestBox
        modulo="proyeccion"
        proyeccionId={selectedId}
        onApply={isLocked ? null : handleApplyAllAi}
        onAskCopilot={onAskCopilot}
        onNavigate={onNavigate}
      />

      {/* Main Editable Table: Cantidad (Número) × Precio Unitario Designado */}
      <div className="card">
        <div className="card-header" style={{ flexWrap: 'wrap' }}>
          <div>
            <div className="card-title">
              Matriz de Cálculo: Cantidad (Número) × Precio Unitario Designado ({filteredItems.length} productos)
            </div>
            <div className="card-subtitle">
              {isLocked
                ? '🔒 Aprobada por el Directorio. Usa "Reabrir Proyección" abajo si necesitas modificar datos.'
                : 'Cambia cualquier cantidad o precio unitario: el Total, el Margen y la Ganancia se calculan al instante.'}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                className="input-control"
                placeholder="Buscar producto..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                style={{ paddingLeft: '30px', width: '190px' }}
              />
              <Search size={14} color="var(--text-dim)" style={{ position: 'absolute', left: 10, top: 11 }} />
            </div>

            <select className="custom-select" value={lineaFilter} onChange={e => setLineaFilter(e.target.value)}>
              <option value="">Todas las Líneas</option>
              {lineas.map((l, i) => <option key={i} value={l}>{l}</option>)}
            </select>
          </div>
        </div>

        <div className="table-responsive">
          <table className="modern-table">
            <thead>
              <tr>
                <th>Producto / Artículo</th>
                <th style={{ textAlign: 'right' }}>Venta 2025</th>
                <th style={{ textAlign: 'right', minWidth: '165px' }}>Cantidad (En Número)</th>
                <th style={{ textAlign: 'right', minWidth: '165px' }}>Precio Unit. Designado ({moneda})</th>
                <th style={{ textAlign: 'right', minWidth: '185px' }}>Cálculo Total (Cant. × Precio)</th>
                <th style={{ textAlign: 'right' }}>Margen & Costo</th>
                <th style={{ textAlign: 'right', minWidth: '220px' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                    No se encontraron productos con ese filtro.
                  </td>
                </tr>
              ) : (
                filteredItems.map(it => {
                  const d = drafts[it.producto_id] || {
                    cantidad: String(Math.round(it.cantidad_proyectada || 0)),
                    precio: String(Number(it.precio_unitario_designado || 0).toFixed(2)),
                  };
                  const qtyNum = Math.max(0, parseFloat(d.cantidad) || 0);
                  const prcNum = Math.max(0, parseFloat(d.precio) || 0);
                  const totalRow = qtyNum * prcNum;
                  const costoUnit = Number(it.costo_base || 0);
                  const gananciaRow = (prcNum - costoUnit) * qtyNum;
                  const margenRow = prcNum > 0 ? ((prcNum - costoUnit) / prcNum) * 100 : 0;
                  const isDirty = Math.abs(qtyNum - (it.cantidad_proyectada || 0)) > 0.01 || Math.abs(prcNum - (it.precio_unitario_designado || 0)) > 0.005;

                  return (
                    <tr key={it.producto_id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent-cyan)' }}>{it.codigo}</span>
                          {Boolean(it.core) && <span className="badge-tag core" style={{ fontSize: '0.65rem' }}>ESTRELLA</span>}
                        </div>
                        <div style={{ fontWeight: 600 }}>{it.nombre}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>{it.linea}</div>
                      </td>

                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                        {Math.round(it.venta_2025_qty || 0).toLocaleString()} unid.
                      </td>

                      {/* Cantidad Proyectada en número */}
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            disabled={isLocked}
                            className="editable-cell-input"
                            style={{ width: '125px', fontWeight: 700 }}
                            value={d.cantidad}
                            onChange={e => handleDraftChange(it.producto_id, 'cantidad', e.target.value)}
                            onBlur={() => { if (isDirty) saveRowValues(it); }}
                            onKeyDown={e => { if (e.key === 'Enter') saveRowValues(it); }}
                          />
                          {!isLocked && it.ia_cantidad_sugerida > 0 && Math.abs(qtyNum - it.ia_cantidad_sugerida) >= 1 && (
                            <button
                              type="button"
                              onClick={() => saveRowValues(it, it.ia_cantidad_sugerida, prcNum)}
                              style={{
                                background: 'rgba(139,92,246,0.16)', border: '1px solid rgba(139,92,246,0.35)',
                                color: '#e9d5ff', borderRadius: '6px', padding: '2px 7px', fontSize: '0.68rem', cursor: 'pointer'
                              }}
                            >
                              ✨ IA: {Math.round(it.ia_cantidad_sugerida).toLocaleString()}
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Precio Unitario Designado */}
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                          <input
                            type="number"
                            min="0"
                            step="0.1"
                            disabled={isLocked}
                            className="editable-cell-input"
                            style={{ width: '115px', fontWeight: 700, borderColor: 'rgba(16,185,129,0.5)' }}
                            value={d.precio}
                            onChange={e => handleDraftChange(it.producto_id, 'precio', e.target.value)}
                            onBlur={() => { if (isDirty) saveRowValues(it); }}
                            onKeyDown={e => { if (e.key === 'Enter') saveRowValues(it); }}
                          />
                          {!isLocked && it.ia_precio_sugerido > 0 && Math.abs(prcNum - it.ia_precio_sugerido) >= 0.05 && (
                            <button
                              type="button"
                              onClick={() => saveRowValues(it, qtyNum, it.ia_precio_sugerido)}
                              style={{
                                background: 'rgba(6,182,212,0.15)', border: '1px solid rgba(6,182,212,0.35)',
                                color: '#7dd3fc', borderRadius: '6px', padding: '2px 7px', fontSize: '0.68rem', cursor: 'pointer'
                              }}
                            >
                              ✨ IA: {moneda} {Number(it.ia_precio_sugerido).toFixed(2)}
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Monto Total con Operación Explícita */}
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                        <div style={{ fontWeight: 800, color: 'var(--accent-emerald)', fontSize: '0.92rem' }}>
                          {moneda} {totalRow.toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                        <div style={{ fontSize: '0.69rem', color: '#7dd3fc' }}>
                          {Math.round(qtyNum).toLocaleString()} × {prcNum.toFixed(2)}
                        </div>
                        {savingId === it.producto_id && <div style={{ fontSize: '0.66rem', color: 'var(--accent-cyan)' }}>Guardando...</div>}
                      </td>

                      {/* Margen & Ganancia */}
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                        <div style={{ fontWeight: 700, color: margenRow >= 45 ? 'var(--accent-emerald)' : 'var(--accent-amber)' }}>
                          {margenRow.toFixed(1)}%
                        </div>
                        <div style={{ fontSize: '0.68rem', color: 'var(--text-dim)' }}>
                          Costo: {moneda} {costoUnit.toFixed(2)} | Gan: {moneda} {Math.round(gananciaRow).toLocaleString()}
                        </div>
                      </td>

                      {/* Row Actions */}
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '5px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          {isDirty && !isLocked && (
                            <button
                              type="button"
                              className="btn btn-primary"
                              style={{ padding: '4px 8px', fontSize: '0.72rem' }}
                              onClick={() => saveRowValues(it)}
                            >
                              <Save size={12} /> Guardar
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ padding: '4px 8px', fontSize: '0.72rem' }}
                            title="Ver o ajustar los 12 meses (Abril a Marzo)"
                            onClick={() => setMonthsModal({ open: true, item: it, meses: [...(it.meses || Array(12).fill(0))] })}
                          >
                            <Calendar size={13} color="var(--accent-cyan)" /> 12M
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ padding: '4px 8px', fontSize: '0.72rem' }}
                            title="Ver paso a paso cómo se calculó este producto"
                            onClick={async () => {
                              if (isDirty && !isLocked) await saveRowValues(it);
                              setStepModal({
                                open: true,
                                productoId: it.producto_id,
                                title: `Paso a Paso: ${it.codigo} · ${it.nombre}`
                              });
                            }}
                          >
                            <Calculator size={13} color="var(--accent-emerald)" /> Paso a paso
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ padding: '4px 8px', fontSize: '0.72rem', borderColor: 'rgba(139,92,246,0.4)', color: '#e9d5ff' }}
                            onClick={() => setAiItemModal({ open: true, item: it })}
                          >
                            <Sparkles size={13} color="#c084fc" /> IA
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr style={{ background: '#111827', fontWeight: 800 }}>
                <td colSpan={2} style={{ padding: '14px', color: '#93c5fd' }}>
                  TOTAL CONSOLIDADO ({items.length} PRODUCTOS)
                </td>
                <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: '#f8fafc', padding: '14px' }}>
                  {Math.round(liveTotalUnidades).toLocaleString()} unid.
                </td>
                <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: '#cbd5e1', padding: '14px' }}>
                  Prom: {moneda} {livePrecioProm.toFixed(2)}
                </td>
                <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: 'var(--accent-emerald)', fontSize: '0.96rem', padding: '14px' }}>
                  {moneda} {liveTotalMonto.toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
                <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: 'var(--accent-amber)', padding: '14px' }}>
                  {liveMargenPct.toFixed(1)}% ({moneda} {Math.round(liveGanancia).toLocaleString()})
                </td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Dual Governance Section: Gerente Comercial Designación + Directorio Aprobación */}
      <div className="responsive-equal-col">
        {/* Card 1: Gerente Comercial */}
        <div className="card" style={{ border: '1px solid rgba(56, 189, 248, 0.3)' }}>
          <div className="card-header" style={{ background: 'rgba(2, 132, 199, 0.1)' }}>
            <div>
              <div className="card-title" style={{ color: '#7dd3fc' }}>
                <Send size={18} />
                Paso 2 · Designación del Gerente Comercial
              </div>
              <div className="card-subtitle">
                El Gerente Comercial valida las cantidades en número y designa los precios unitarios para el Directorio.
              </div>
            </div>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div>
              <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600 }}>Nombre del Gerente Comercial:</label>
              <input
                type="text"
                className="input-control"
                disabled={isLocked}
                style={{ width: '100%', marginTop: '4px' }}
                value={gerenteNombre}
                onChange={e => setGerenteNombre(e.target.value)}
              />
            </div>

            <div>
              <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600 }}>Sustento / Comentario de Gerencia:</label>
              <textarea
                rows={3}
                className="input-control"
                disabled={isLocked}
                style={{ width: '100%', marginTop: '4px' }}
                placeholder="Ej: Cantidades ajustadas según tendencia de consumo y precios unitarios designados para proteger margen..."
                value={gerenteComentario}
                onChange={e => setGerenteComentario(e.target.value)}
              />
            </div>

            {proy.fecha_designacion && (
              <div style={{ fontSize: '0.78rem', color: '#7dd3fc', background: 'rgba(56,189,248,0.1)', padding: '8px 12px', borderRadius: '8px' }}>
                ✓ Última designación: <strong>{proy.fecha_designacion}</strong> por <strong>{proy.gerente_comercial}</strong>
              </div>
            )}

            {!isLocked && (
              <button type="button" className="btn btn-primary" style={{ justifyContent: 'center' }} onClick={handleDesignarGerencia}>
                <Send size={15} /> Designar Cantidades y Precios Unitarios (Enviar al Directorio)
              </button>
            )}
          </div>
        </div>

        {/* Card 2: Directorio */}
        <div className="card" style={{ border: '1px solid rgba(16, 185, 129, 0.35)' }}>
          <div className="card-header" style={{ background: 'rgba(16, 185, 129, 0.1)' }}>
            <div>
              <div className="card-title" style={{ color: '#6ee7b7' }}>
                <ShieldCheck size={18} />
                Paso 3 · Revisión y Aprobación del Directorio
              </div>
              <div className="card-subtitle">
                El Directorio revisa el monto total ({moneda} {Math.round(liveTotalMonto).toLocaleString('es-BO')}) y aprueba o solicita ajustes.
              </div>
            </div>
          </div>

          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {isLocked ? (
              <>
                <div style={{
                  background: 'rgba(16, 185, 129, 0.14)', border: '1px solid rgba(16, 185, 129, 0.45)',
                  borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '6px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#34d399', fontWeight: 800, fontSize: '0.96rem' }}>
                    <FileCheck size={20} /> PROYECCIÓN OFICIALMENTE APROBADA POR EL DIRECTORIO
                  </div>
                  <div style={{ fontSize: '0.82rem' }}>
                    Aprobado por: <strong>{proy.aprobado_por_directorio}</strong> | Acta: <strong>{proy.acta_directorio || 'N/A'}</strong>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Fecha de aprobación: {proy.fecha_aprobacion}
                  </div>
                  {proy.comentario_directorio && (
                    <div style={{ fontSize: '0.8rem', fontStyle: 'italic', marginTop: '4px' }}>
                      "{proy.comentario_directorio}"
                    </div>
                  )}
                </div>

                <button type="button" className="btn btn-secondary" style={{ justifyContent: 'center' }} onClick={handleReabrir}>
                  <RotateCcw size={15} /> Reabrir Proyección para Nueva Revisión
                </button>
              </>
            ) : (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600 }}>Representante / Directorio:</label>
                    <input
                      type="text"
                      className="input-control"
                      style={{ width: '100%', marginTop: '4px' }}
                      value={dirNombre}
                      onChange={e => setDirNombre(e.target.value)}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600 }}>N° Acta / Resolución:</label>
                    <input
                      type="text"
                      className="input-control"
                      style={{ width: '100%', marginTop: '4px' }}
                      value={dirActa}
                      onChange={e => setDirActa(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600 }}>Resolución / Observaciones del Directorio:</label>
                  <textarea
                    rows={2}
                    className="input-control"
                    style={{ width: '100%', marginTop: '4px' }}
                    placeholder="Ej: Aprobado en sesión ordinaria de Directorio..."
                    value={dirComentario}
                    onChange={e => setDirComentario(e.target.value)}
                  />
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', cursor: 'pointer', color: '#e2e8f0' }}>
                  <input type="checkbox" checked={syncOficial} onChange={e => setSyncOficial(e.target.checked)} />
                  <span>Al aprobar, actualizar también el Escenario Oficial del Presupuesto y Dashboard</span>
                </label>

                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn"
                    style={{ flex: 1, justifyContent: 'center', background: 'linear-gradient(135deg, #059669, #10b981)', color: '#fff' }}
                    onClick={handleAprobarDirectorio}
                  >
                    <CheckCircle2 size={16} /> Aprobar por el Directorio
                  </button>
                  <button
                    type="button"
                    className="btn"
                    style={{ justifyContent: 'center', background: 'rgba(245, 158, 11, 0.18)', border: '1px solid rgba(245, 158, 11, 0.45)', color: '#fbbf24' }}
                    onClick={handleObservarDirectorio}
                  >
                    <AlertTriangle size={15} /> Observar / Devolver
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Approval History Log */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <Clock size={17} color="var(--accent-purple)" />
            Historial de Designaciones y Aprobaciones
          </div>
        </div>
        <div className="table-responsive">
          <table className="modern-table" style={{ fontSize: '0.8rem' }}>
            <thead>
              <tr>
                <th>Fecha y Hora</th>
                <th>Acción</th>
                <th>Responsable</th>
                <th>Rol</th>
                <th style={{ textAlign: 'right' }}>Total Unidades</th>
                <th style={{ textAlign: 'right' }}>Monto Total ({moneda})</th>
                <th>Detalle</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: '20px', color: 'var(--text-dim)' }}>Sin movimientos aún.</td></tr>
              ) : (
                logs.map(l => (
                  <tr key={l.id}>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem' }}>{l.timestamp}</td>
                    <td><span className="badge-tag core">{l.accion}</span></td>
                    <td><strong>{l.actor}</strong></td>
                    <td><span className="badge-tag secondary">{l.rol}</span></td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{Math.round(l.resumen_total_unidades || 0).toLocaleString()}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent-emerald)' }}>
                      {moneda} {Math.round(l.resumen_total_monto || 0).toLocaleString('es-BO')}
                    </td>
                    <td style={{ whiteSpace: 'normal', minWidth: '220px', color: 'var(--text-muted)' }}>{l.comentario}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: New Projection */}
      {newModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '500px' }}>
            <div className="modal-header">
              <div className="card-title"><Plus size={18} color="var(--accent-cyan)" /> Crear Nueva Proyección Comercial</div>
              <button onClick={() => setNewModalOpen(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>✕</button>
            </div>
            <form onSubmit={handleCreateProyeccion}>
              <div className="modal-body">
                <div>
                  <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Título de la Proyección *</label>
                  <input
                    type="text"
                    required
                    className="input-control"
                    style={{ width: '100%', marginTop: '4px' }}
                    value={newForm.titulo}
                    onChange={e => setNewForm({ ...newForm, titulo: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>¿Cómo deseas calcular las cantidades iniciales?</label>
                  <select
                    className="custom-select"
                    style={{ width: '100%', marginTop: '4px' }}
                    value={newForm.modo_inicial}
                    onChange={e => setNewForm({ ...newForm, modo_inicial: e.target.value })}
                  >
                    <option value="ia">✨ Con Sugerencias de la IA (Cantidades y Precios Óptimos)</option>
                    <option value="historico">📈 Basado en Ventas 2025 + % de Crecimiento</option>
                    <option value="cero">📝 Empezar en Cero (Manual)</option>
                  </select>
                </div>
                {newForm.modo_inicial === 'historico' && (
                  <div>
                    <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>% Crecimiento sobre 2025:</label>
                    <input
                      type="number"
                      step="0.5"
                      className="input-control"
                      style={{ width: '100%', marginTop: '4px' }}
                      value={newForm.crecimiento_pct}
                      onChange={e => setNewForm({ ...newForm, crecimiento_pct: parseFloat(e.target.value) || 0 })}
                    />
                  </div>
                )}
                <div>
                  <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Gerente Comercial Responsable:</label>
                  <input
                    type="text"
                    className="input-control"
                    style={{ width: '100%', marginTop: '4px' }}
                    value={newForm.gerente_comercial}
                    onChange={e => setNewForm({ ...newForm, gerente_comercial: e.target.value })}
                  />
                </div>
              </div>
              <div style={{ padding: '14px 20px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setNewModalOpen(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary">Crear y Calcular</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: 12 Months Breakdown */}
      {monthsModal.open && monthsModal.item && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '640px' }}>
            <div className="modal-header">
              <div className="card-title">
                <Calendar size={18} color="var(--accent-cyan)" />
                Cantidades por Mes (Abril - Marzo) · {monthsModal.item.codigo}
              </div>
              <button onClick={() => setMonthsModal({ open: false, item: null, meses: [] })} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>✕</button>
            </div>
            <div className="modal-body">
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                <strong>{monthsModal.item.nombre}</strong> | Precio Unitario Designado: <strong>{moneda} {Number(drafts[monthsModal.item.producto_id]?.precio ?? monthsModal.item.precio_unitario_designado).toFixed(2)}</strong>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
                {MESES_NOMBRES.map((mName, idx) => (
                  <div key={idx} style={{ background: 'rgba(255,255,255,0.03)', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                    <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>M{idx + 1} · {mName}</label>
                    <input
                      type="number"
                      min="0"
                      disabled={isLocked}
                      className="input-control"
                      style={{ width: '100%', marginTop: '4px', textAlign: 'right', fontFamily: 'var(--font-mono)' }}
                      value={monthsModal.meses[idx] ?? 0}
                      onChange={e => {
                        const next = [...monthsModal.meses];
                        next[idx] = Math.max(0, parseInt(e.target.value) || 0);
                        setMonthsModal({ ...monthsModal, meses: next });
                      }}
                    />
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px', borderRadius: '8px', background: 'rgba(16,185,129,0.1)' }}>
                <span>Suma 12 Meses: <strong>{monthsModal.meses.reduce((a, b) => a + (Number(b) || 0), 0).toLocaleString()} unid.</strong></span>
                <span style={{ color: 'var(--accent-emerald)', fontWeight: 800 }}>
                  Total: {moneda} {Math.round(monthsModal.meses.reduce((a, b) => a + (Number(b) || 0), 0) * (parseFloat(drafts[monthsModal.item.producto_id]?.precio) || monthsModal.item.precio_unitario_designado || 0)).toLocaleString('es-BO')}
                </span>
              </div>
            </div>
            <div style={{ padding: '14px 20px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setMonthsModal({ open: false, item: null, meses: [] })}>Cerrar</button>
              {!isLocked && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={async () => {
                    const sum = monthsModal.meses.reduce((a, b) => a + (Number(b) || 0), 0);
                    const curPrc = parseFloat(drafts[monthsModal.item.producto_id]?.precio) || monthsModal.item.precio_unitario_designado;
                    await saveRowValues(monthsModal.item, sum, curPrc, monthsModal.meses);
                    setMonthsModal({ open: false, item: null, meses: [] });
                  }}
                >
                  Guardar Cantidades Mensuales
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: AI Product Insight */}
      {aiItemModal.open && aiItemModal.item && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '620px' }}>
            <div className="modal-header">
              <div className="card-title"><Sparkles size={18} color="#c084fc" /> Recomendación IA para {aiItemModal.item.nombre}</div>
              <button onClick={() => setAiItemModal({ open: false, item: null })} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>✕</button>
            </div>
            <div className="modal-body">
              <AiSuggestBox
                modulo="proyeccion"
                productId={aiItemModal.item.producto_id}
                proyeccionId={selectedId}
                onApply={isLocked ? null : async (vals) => {
                  await saveRowValues(
                    aiItemModal.item,
                    vals.cantidad_proyectada,
                    vals.precio_unitario_designado,
                    vals.meses_json
                  );
                  setAiItemModal({ open: false, item: null });
                }}
                onAskCopilot={(q) => {
                  setAiItemModal({ open: false, item: null });
                  onAskCopilot?.(q, { modulo: 'proyeccion', productId: aiItemModal.item.producto_id });
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Modal: Step-by-step Calculation */}
      <CalculoStepModal
        isOpen={stepModal.open}
        onClose={() => setStepModal({ open: false, productoId: null, title: '' })}
        title={stepModal.title}
        type="proyeccion"
        params={{ proyeccionId: selectedId, productoId: stepModal.productoId }}
        moneda={moneda}
        onOpenFullPage={() => onNavigate?.('explicacion')}
        onAskCopilot={onAskCopilot}
      />
    </div>
  );
}
