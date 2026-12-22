import React, { useEffect, useState } from 'react';
import { api } from '../api';
import {
  TrendingUp, Sparkles, Flame, Star, CloudSun, AlertTriangle,
  Calendar, ArrowRight, RefreshCw, Layers, Compass
} from 'lucide-react';

const CLASS_META = {
  EN_AUGE: { label: 'En Auge', color: '#34d399', bg: 'rgba(16,185,129,0.16)', icon: Flame },
  ESTACIONAL: { label: 'Estacional', color: '#38bdf8', bg: 'rgba(56,189,248,0.16)', icon: CloudSun },
  ESTABLE_ANCLA: { label: 'Producto Ancla', color: '#a78bfa', bg: 'rgba(139,92,246,0.16)', icon: Star },
  EN_RIESGO: { label: 'Impulsar', color: '#fbbf24', bg: 'rgba(245,158,11,0.16)', icon: AlertTriangle },
};

export default function TendenciasConsumoIAView({ regionalId, linea, onNavigate, onAskCopilot }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filterTipo, setFilterTipo] = useState('TODOS');

  const loadTrends = () => {
    setLoading(true);
    api.getTendenciasConsumo(regionalId || null, linea || null)
      .then(res => {
        setData(res);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  };

  useEffect(() => {
    loadTrends();
  }, [regionalId, linea]);

  if (loading && !data) {
    return (
      <div className="card" style={{ padding: '60px', textAlign: 'center', color: 'var(--text-muted)' }}>
        ⏳ Analizando tendencias de consumo del rubro y comportamiento de tus productos con IA...
      </div>
    );
  }

  if (!data) {
    return <div className="card" style={{ padding: '30px' }}>No se pudieron cargar las tendencias de consumo.</div>;
  }

  const moneda = data.moneda || 'Bs.';
  const calendario = data.calendario_estacional || [];
  const maxIdx = Math.max(...calendario.map(c => c.indice_estacional || 100), 120);
  const prods = data.productos_tendencia || [];

  const filteredProds = filterTipo === 'TODOS'
    ? prods
    : prods.filter(p => p.clasificacion === filterTipo);

  const countBy = (tipo) => prods.filter(p => p.clasificacion === tipo).length;
  const mesesPico = calendario.filter(c => c.nivel === 'PICO_ALTO').map(c => c.mes_nombre);
  const mesesValle = calendario.filter(c => c.nivel === 'VALLE_BAJO').map(c => c.mes_nombre);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Hero Banner */}
      <div className="card" style={{
        padding: '20px 24px',
        background: 'linear-gradient(135deg, rgba(139,92,246,0.18), rgba(6,182,212,0.12))',
        border: '1px solid rgba(139,92,246,0.38)'
      }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{
              width: 48, height: 48, borderRadius: 14,
              background: 'linear-gradient(135deg, #8b5cf6, #06b6d4)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem'
            }}>
              {data.icono_rubro || '📈'}
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h2 style={{ fontSize: '1.15rem', fontWeight: 800 }}>
                  Guía IA de Tendencias de Consumo · Rubro {data.sector_actual}
                </h2>
                <span className="badge-tag core">Análisis en Vivo</span>
              </div>
              <p style={{ fontSize: '0.83rem', color: 'var(--text-muted)', marginTop: '3px' }}>
                La IA cruza las tendencias de compra del sector <strong>{data.sector_actual}</strong> con tus ventas reales para guiarte qué productos impulsar, cuándo stokear y a qué precio proyectar.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary" onClick={() => onNavigate?.('rubros')}>
              <Compass size={15} color="var(--accent-cyan)" /> Cambiar de Rubro
            </button>
            <button type="button" className="btn btn-primary" onClick={() => onNavigate?.('proyeccion')}>
              Llevar a Proyección <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Industry AI Guide Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '16px' }}>
        {(data.tendencias_guia_rubro || []).map((g, idx) => (
          <div key={idx} className="step-card" style={{ borderColor: 'rgba(139,92,246,0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
              <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Sparkles size={16} color="#c084fc" style={{ flexShrink: 0 }} />
                <span>{g.titulo}</span>
              </div>
              <span className="badge-tag success" style={{ whiteSpace: 'nowrap' }}>{g.impacto}</span>
            </div>
            <p style={{ fontSize: '0.81rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
              {g.detalle}
            </p>
          </div>
        ))}
      </div>

      {/* Two Column: Seasonal Consumption Calendar + Consumer Preference by Line */}
      <div className="responsive-two-col">
        {/* Seasonal Calendar */}
        <div className="card">
          <div className="card-header" style={{ flexWrap: 'wrap' }}>
            <div>
              <div className="card-title">
                <Calendar size={18} color="var(--accent-cyan)" />
                Calendario Estacional de Consumo en tu Rubro (12 Meses)
              </div>
              <div className="card-subtitle">
                Índice 100 = mes promedio · Verde = Temporada Alta (stokearse) · Ámbar = Temporada Baja (promocionar)
              </div>
            </div>
          </div>

          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ width: '100%', height: '195px', display: 'flex', alignItems: 'flex-end', gap: '8px', paddingBottom: '26px' }}>
              {calendario.map(c => {
                const h = Math.max(20, Math.round((c.indice_estacional / maxIdx) * 155));
                const barBg = c.nivel === 'PICO_ALTO'
                  ? 'linear-gradient(180deg, #34d399, #059669)'
                  : c.nivel === 'VALLE_BAJO'
                    ? 'linear-gradient(180deg, #fbbf24, #d97706)'
                    : 'linear-gradient(180deg, #38bdf8, #0284c7)';
                return (
                  <div key={c.mes} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end' }}>
                    <span style={{ fontSize: '0.68rem', fontFamily: 'var(--font-mono)', fontWeight: 700, marginBottom: '4px', color: c.nivel === 'PICO_ALTO' ? '#34d399' : 'var(--text-muted)' }}>
                      {c.indice_estacional}%
                    </span>
                    <div
                      title={`${c.mes_nombre}: Índice ${c.indice_estacional}% (${c.unidades_historicas.toLocaleString()} unid.) — ${c.guia_ia}`}
                      style={{ width: '82%', height: `${h}px`, background: barBg, borderRadius: '5px 5px 0 0', transition: 'height 0.3s ease' }}
                    />
                    <div style={{ marginTop: '6px', fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                      {c.mes_nombre.slice(0, 3)}
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', fontSize: '0.79rem' }}>
              <div style={{ background: 'rgba(16,185,129,0.1)', borderLeft: '3px solid #10b981', padding: '10px 12px', borderRadius: '6px' }}>
                <strong style={{ color: '#34d399' }}>Meses Pico de Mayor Venta:</strong><br />
                {mesesPico.length ? mesesPico.join(', ') : 'Consumo parejo durante el año'} — Asegura inventario 30–45 días antes.
              </div>
              <div style={{ background: 'rgba(245,158,11,0.1)', borderLeft: '3px solid #f59e0b', padding: '10px 12px', borderRadius: '6px' }}>
                <strong style={{ color: '#fbbf24' }}>Meses para Activar Promociones:</strong><br />
                {mesesValle.length ? mesesValle.join(', ') : 'Sin caídas bruscas'} — Usa combos o descuentos por volumen.
              </div>
            </div>
          </div>
        </div>

        {/* Consumer Preference by Product Line */}
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">
                <Layers size={18} color="var(--accent-purple)" />
                Preferencia del Consumidor por Línea de Negocio
              </div>
              <div className="card-subtitle">Qué líneas concentran la compra proyectada en {data.sector_actual}</div>
            </div>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {(data.preferencias_por_linea || []).map((lin, idx) => (
              <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.83rem', fontWeight: 700 }}>
                  <span>{lin.linea} <span style={{ color: 'var(--text-dim)', fontWeight: 500 }}>({lin.skus} prod.)</span></span>
                  <span style={{ color: 'var(--accent-cyan)', fontFamily: 'var(--font-mono)' }}>
                    {lin.participacion_consumo_pct}% · {moneda} {Math.round(lin.monto_proyectado).toLocaleString('es-BO')}
                  </span>
                </div>
                <div style={{ width: '100%', height: '8px', background: 'rgba(255,255,255,0.06)', borderRadius: '4px', overflow: 'hidden' }}>
                  <div style={{
                    width: `${Math.min(100, lin.participacion_consumo_pct * 1.8)}%`,
                    height: '100%',
                    background: 'linear-gradient(90deg, #8b5cf6, #06b6d4)',
                    borderRadius: '4px'
                  }} />
                </div>
                <div style={{ fontSize: '0.73rem', color: lin.ritmo_crecimiento_pct >= 0 ? 'var(--accent-emerald)' : 'var(--accent-amber)' }}>
                  Ritmo de consumo: {lin.ritmo_crecimiento_pct >= 0 ? `+${lin.ritmo_crecimiento_pct}%` : `${lin.ritmo_crecimiento_pct}%`} ({lin.unidades_proyectadas.toLocaleString()} unid. proyectadas)
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Product-by-Product AI Trend Guide */}
      <div className="card">
        <div className="card-header" style={{ flexWrap: 'wrap' }}>
          <div>
            <div className="card-title">
              <TrendingUp size={18} color="var(--accent-emerald)" />
              Diagnóstico y Guía IA por Producto ({filteredProds.length} artículos)
            </div>
            <div className="card-subtitle">
              Recomendación personalizada de stock, temporada y precio unitario según cómo lo compra el mercado
            </div>
          </div>

          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {[
              { id: 'TODOS', label: `Todos (${prods.length})` },
              { id: 'EN_AUGE', label: `🔥 En Auge (${countBy('EN_AUGE')})` },
              { id: 'ESTACIONAL', label: `🌦️ Estacionales (${countBy('ESTACIONAL')})` },
              { id: 'ESTABLE_ANCLA', label: `⭐ Ancla (${countBy('ESTABLE_ANCLA')})` },
              { id: 'EN_RIESGO', label: `⚠️ Impulsar (${countBy('EN_RIESGO')})` },
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                className={`btn ${filterTipo === tab.id ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '5px 10px', fontSize: '0.75rem' }}
                onClick={() => setFilterTipo(tab.id)}
              >
                {tab.label}
              </button>
            ))}
            <button type="button" className="btn btn-secondary" style={{ padding: '5px 9px' }} onClick={loadTrends} title="Refrescar análisis">
              <RefreshCw size={14} />
            </button>
          </div>
        </div>

        <div className="table-responsive">
          <table className="modern-table">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Tendencia de Consumo</th>
                <th>Temporada Clave</th>
                <th style={{ textAlign: 'right' }}>Demanda 12M IA</th>
                <th style={{ textAlign: 'right' }}>Precio Sugerido</th>
                <th>Guía Estratégica de la IA</th>
                <th style={{ textAlign: 'right' }}>Acción</th>
              </tr>
            </thead>
            <tbody>
              {filteredProds.map(p => {
                const meta = CLASS_META[p.clasificacion] || CLASS_META.ESTABLE_ANCLA;
                const Icon = meta.icon;
                return (
                  <tr key={p.producto_id}>
                    <td>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', fontWeight: 700, color: 'var(--accent-cyan)' }}>
                        {p.codigo}
                      </div>
                      <div style={{ fontWeight: 700 }}>{p.nombre}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>{p.linea}</div>
                    </td>

                    <td>
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', gap: '5px',
                        padding: '4px 9px', borderRadius: '8px', fontSize: '0.74rem', fontWeight: 700,
                        color: meta.color, background: meta.bg
                      }}>
                        <Icon size={13} /> {meta.label}
                      </span>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '3px', fontFamily: 'var(--font-mono)' }}>
                        Índice: {p.indice_tendencia} ({p.aceleracion_pct >= 0 ? `+${p.aceleracion_pct}%` : `${p.aceleracion_pct}%`})
                      </div>
                    </td>

                    <td>
                      <div style={{ fontSize: '0.78rem' }}>Pico: <strong style={{ color: '#34d399' }}>{p.mes_pico}</strong></div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-dim)' }}>Bajo: {p.mes_valle}</div>
                    </td>

                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#f8fafc' }}>
                      {Number(p.proyeccion_ia_12m).toLocaleString()} unid.
                    </td>

                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                      <div style={{ fontWeight: 700, color: 'var(--accent-emerald)' }}>{moneda} {Number(p.precio_sugerido_ia).toFixed(2)}</div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>Margen: {p.margen_pct}%</div>
                    </td>

                    <td style={{ whiteSpace: 'normal', minWidth: '270px', maxWidth: '340px', fontSize: '0.78rem', color: '#e2e8f0', lineHeight: 1.4 }}>
                      {p.accion_ia}
                    </td>

                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ padding: '4px 9px', fontSize: '0.73rem', color: '#38bdf8' }}
                        onClick={() => onAskCopilot?.(`Analiza la tendencia de consumo y proyección de ${p.nombre}`)}
                      >
                        <Sparkles size={12} /> Consultar
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
