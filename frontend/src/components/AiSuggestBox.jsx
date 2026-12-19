import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { Sparkles, Check, MessageSquare, RefreshCw, ChevronDown, ChevronUp } from 'lucide-react';

export default function AiSuggestBox({
  modulo,
  entidad = null,
  productId = null,
  regionalId = null,
  clienteId = null,
  escenarioId = null,
  proyeccionId = null,
  data = null,
  compact = false,
  onApply = null,
  onNavigate = null,
  onAskCopilot = null,
}) {
  const [res, setRes] = useState(null);
  const [loading, setLoading] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [appliedId, setAppliedId] = useState(null);

  const dataKey = data ? JSON.stringify(data) : '';

  const fetchSuggestion = () => {
    setLoading(true);
    api.aiSuggest({
      modulo,
      entidad,
      product_id: productId || null,
      regional_id: regionalId || null,
      cliente_id: clienteId || null,
      escenario_id: escenarioId || null,
      proyeccion_id: proyeccionId || null,
      data: data || null,
    })
      .then(r => {
        setRes(r);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchSuggestion();
    }, compact ? 280 : 60);
    return () => clearTimeout(timer);
  }, [modulo, entidad, productId, regionalId, clienteId, escenarioId, proyeccionId, dataKey]);

  if (!res && !loading) return null;

  return (
    <div className="ai-banner" style={compact ? { padding: '12px 14px', gap: '8px' } : undefined}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{
            width: 28, height: 28, borderRadius: 8,
            background: 'linear-gradient(135deg, #8b5cf6, #06b6d4)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', flexShrink: 0
          }}>
            <Sparkles size={15} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: compact ? '0.82rem' : '0.9rem', color: '#e9d5ff' }}>
              {loading ? 'Analizando datos con IA...' : (res?.titulo || 'Sugerencia Inteligente de la IA')}
            </div>
            {!collapsed && res?.resumen && (
              <div style={{ fontSize: compact ? '0.76rem' : '0.82rem', color: 'var(--text-main)', marginTop: '2px', lineHeight: 1.45 }}>
                {res.resumen}
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {res?.pregunta_sugerida && onAskCopilot && (
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '4px 10px', fontSize: '0.74rem' }}
              onClick={() => onAskCopilot(res.pregunta_sugerida, { modulo, productId, regionalId })}
            >
              <MessageSquare size={13} color="var(--accent-cyan)" /> Consultar IA
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            style={{ padding: '4px 8px', fontSize: '0.74rem' }}
            title="Actualizar sugerencia IA"
            onClick={fetchSuggestion}
          >
            <RefreshCw size={13} />
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ padding: '4px 8px', fontSize: '0.74rem' }}
            title={collapsed ? 'Ver sugerencias' : 'Ocultar'}
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          </button>
        </div>
      </div>

      {!collapsed && res?.sugerencias?.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {res.sugerencias.map(sug => {
            const isApplied = appliedId === sug.id;
            return (
              <div key={sug.id} className={`ai-suggestion-item ${sug.tipo || 'info'}`}>
                <div style={{ flex: '1 1 260px' }}>
                  <div style={{ fontWeight: 700, fontSize: compact ? '0.78rem' : '0.84rem', color: '#f8fafc' }}>
                    {sug.etiqueta}
                  </div>
                  {sug.detalle && (
                    <div style={{ fontSize: compact ? '0.73rem' : '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                      {sug.detalle}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {sug.valores_aplicables && onApply && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ padding: '5px 12px', fontSize: '0.76rem' }}
                      onClick={() => {
                        onApply(sug.valores_aplicables);
                        setAppliedId(sug.id);
                        setTimeout(() => setAppliedId(null), 2000);
                      }}
                    >
                      {isApplied ? <><Check size={14} /> Aplicado</> : <><Sparkles size={13} /> Aplicar Sugerencia IA</>}
                    </button>
                  )}

                  {sug.accion_tab && onNavigate && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ padding: '5px 12px', fontSize: '0.76rem', borderColor: 'rgba(56,189,248,0.4)', color: '#38bdf8' }}
                      onClick={() => onNavigate(sug.accion_tab)}
                    >
                      Abrir Módulo →
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
