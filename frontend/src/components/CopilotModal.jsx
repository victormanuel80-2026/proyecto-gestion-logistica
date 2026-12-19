import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { Bot, Send, Sparkles, ArrowRight, ListChecks } from 'lucide-react';

export default function CopilotModal({
  isOpen,
  onClose,
  initialQuery = '',
  context = null,
  onNavigate = null,
}) {
  const [query, setQuery] = useState('');
  const [messages, setMessages] = useState([
    {
      sender: 'copilot',
      title: '¡Hola! Soy tu Asistente IA Comercial',
      summary: 'Estoy conectado en vivo a tus ventas, proyecciones de Gerencia y Directorio, presupuestos, precios y mercado. Pregúntame sobre cualquier producto, ciudad, cliente o pídemelo paso a paso.',
      recommendation: 'Elige una sugerencia rápida abajo o escribe tu pregunta con total confianza.',
      sugerencias_ia: [
        '¿Cómo se calculó Paracetamol Forte?',
        '¿Cuál es el estado de la proyección del Gerente Comercial y Directorio?',
      ]
    }
  ]);
  const [loading, setLoading] = useState(false);

  const handleSend = async (textToSend) => {
    const q = (textToSend ?? query).trim();
    if (!q) return;

    const userMsg = { sender: 'user', text: q };
    setMessages(prev => [...prev, userMsg]);
    if (!textToSend) setQuery('');
    setLoading(true);

    try {
      const res = await api.askCopilot(q, context);
      setMessages(prev => [...prev, { sender: 'copilot', ...res }]);
    } catch (err) {
      setMessages(prev => [...prev, {
        sender: 'copilot',
        title: 'Error de Consulta',
        summary: 'No se pudo procesar la consulta: ' + err.message
      }]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && initialQuery) {
      handleSend(initialQuery);
    }
  }, [isOpen, initialQuery]);

  if (!isOpen) return null;

  const quickPrompts = [
    "¿Cuáles productos tienen problemas o desvíos negativos?",
    "Estado de proyección Gerente Comercial y Directorio",
    "¿Cómo se calculó Paracetamol Forte?",
    "¿Qué productos tienen menor margen para ajustar precio?",
    "Generar propuesta de presupuesto 2026-2027",
    "Analizar oportunidades de mercado Retail y CUP"
  ];

  return (
    <div className="modal-overlay" style={{ justifyContent: 'flex-end', padding: 0 }}>
      <div className="modal-content" style={{
        maxWidth: '580px',
        height: '100vh',
        maxHeight: '100vh',
        borderRadius: '24px 0 0 24px',
        animation: 'slideInRight 0.3s ease-out'
      }}>
        {/* Header */}
        <div className="modal-header" style={{ background: 'linear-gradient(90deg, #0f172a, #1e1b4b)' }}>
          <div className="card-title" style={{ color: '#fff' }}>
            <div style={{
              width: 32, height: 32, borderRadius: 8, background: 'linear-gradient(135deg, #0284c7, #8b5cf6)',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <Bot size={18} color="#fff" />
            </div>
            Asistente IA Copilot Comercial
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '1.2rem', cursor: 'pointer' }}>
            ✕
          </button>
        </div>

        {/* Message Thread */}
        <div className="modal-body" style={{ flex: 1, overflowY: 'auto', padding: '20px', gap: '16px' }}>
          {/* Quick Prompts Chips */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', textTransform: 'uppercase', fontWeight: 700 }}>
              Consultas Rápidas (1 clic):
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {quickPrompts.map((p, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSend(p)}
                  className="btn btn-secondary"
                  style={{ fontSize: '0.73rem', padding: '4px 10px', borderRadius: '14px', background: 'rgba(56, 189, 248, 0.08)' }}
                >
                  <Sparkles size={12} color="var(--accent-cyan)" /> {p}
                </button>
              ))}
            </div>
          </div>

          {/* Messages */}
          {messages.map((m, idx) => {
            if (m.sender === 'user') {
              return (
                <div key={idx} style={{ alignSelf: 'flex-end', maxWidth: '85%', background: 'linear-gradient(135deg, #0284c7, #0369a1)', color: '#fff', padding: '10px 14px', borderRadius: '14px 14px 2px 14px', fontSize: '0.84rem' }}>
                  {m.text}
                </div>
              );
            }

            return (
              <div key={idx} style={{
                alignSelf: 'flex-start',
                width: '100%',
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid var(--border-subtle)',
                padding: '16px',
                borderRadius: '14px 14px 14px 2px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px'
              }}>
                {m.title && (
                  <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--accent-cyan)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Bot size={16} /> {m.title}
                  </div>
                )}

                <div style={{ fontSize: '0.84rem', lineHeight: '1.5', color: '#e2e8f0' }}>
                  {m.summary}
                </div>

                {/* Step-by-step trace if returned */}
                {m.pasos && Array.isArray(m.pasos) && m.pasos.length > 0 && (
                  <div style={{
                    background: 'rgba(2, 132, 199, 0.09)',
                    border: '1px solid rgba(56, 189, 248, 0.25)',
                    borderRadius: '8px',
                    padding: '10px 12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px'
                  }}>
                    <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#7dd3fc', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <ListChecks size={14} /> Procedimiento / Detalle:
                    </div>
                    {m.pasos.map((paso, pIdx) => (
                      <div key={pIdx} style={{ fontSize: '0.78rem', color: '#e2e8f0', lineHeight: 1.4 }}>
                        • {paso}
                      </div>
                    ))}
                  </div>
                )}

                {/* Optional Data Table */}
                {m.data && Array.isArray(m.data) && m.data.length > 0 && (
                  <div style={{ overflowX: 'auto', background: 'rgba(0,0,0,0.25)', borderRadius: '8px', padding: '8px' }}>
                    <table style={{ width: '100%', fontSize: '0.74rem', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.12)', color: 'var(--text-muted)' }}>
                          {Object.keys(m.data[0]).map((k, hIdx) => (
                            <th key={hIdx} style={{ padding: '4px 6px', textAlign: 'left', textTransform: 'capitalize' }}>
                              {k.replace(/_/g, ' ')}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {m.data.slice(0, 6).map((row, rIdx) => (
                          <tr key={rIdx} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                            {Object.entries(row).map(([, v], cIdx) => (
                              <td key={cIdx} style={{ padding: '4px 6px', color: cIdx === 0 ? 'var(--accent-cyan)' : 'inherit' }}>
                                {typeof v === 'number' ? v.toLocaleString() : String(v)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {m.recommendation && (
                  <div style={{
                    background: 'rgba(16, 185, 129, 0.1)',
                    borderLeft: '3px solid var(--accent-emerald)',
                    padding: '8px 12px',
                    borderRadius: '0 6px 6px 0',
                    fontSize: '0.78rem',
                    color: '#a7f3d0'
                  }}>
                    <strong style={{ color: 'var(--accent-emerald)' }}>Sugerencia IA:</strong> {m.recommendation}
                  </div>
                )}

                {/* Action button to jump directly to module */}
                {m.accion_sugerida && onNavigate && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ alignSelf: 'flex-start', padding: '5px 12px', fontSize: '0.76rem' }}
                    onClick={() => {
                      onNavigate(m.accion_sugerida.tab);
                      onClose();
                    }}
                  >
                    {m.accion_sugerida.label} <ArrowRight size={14} />
                  </button>
                )}

                {/* Follow-up AI suggestions */}
                {m.sugerencias_ia && m.sugerencias_ia.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '2px' }}>
                    {m.sugerencias_ia.map((s, sIdx) => (
                      <button
                        key={sIdx}
                        type="button"
                        onClick={() => handleSend(s)}
                        style={{
                          background: 'rgba(139, 92, 246, 0.14)',
                          border: '1px solid rgba(139, 92, 246, 0.35)',
                          color: '#e9d5ff',
                          borderRadius: '12px',
                          padding: '3px 10px',
                          fontSize: '0.72rem',
                          cursor: 'pointer'
                        }}
                      >
                        ✨ {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {loading && (
            <div style={{ fontSize: '0.8rem', color: 'var(--accent-cyan)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Sparkles size={16} /> Analizando base de datos comercial y calculando indicadores...
            </div>
          )}
        </div>

        {/* Input Bar */}
        <div style={{ padding: '16px', borderTop: '1px solid var(--border-subtle)', background: 'rgba(15, 23, 42, 0.95)' }}>
          <form onSubmit={(e) => { e.preventDefault(); handleSend(); }} style={{ display: 'flex', gap: '8px' }}>
            <input
              type="text"
              className="input-control"
              placeholder="Pregunta sobre cualquier producto, ciudad, proyección o fórmula..."
              style={{ flex: 1 }}
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <Send size={16} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
