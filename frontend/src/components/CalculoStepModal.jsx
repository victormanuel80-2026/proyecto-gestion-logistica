import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { Calculator, ArrowUpRight } from 'lucide-react';
import StepTraceRenderer from './StepTraceRenderer';

export default function CalculoStepModal({
  isOpen,
  onClose,
  title = 'Procedimiento Paso a Paso: ¿Cómo se sacó este dato?',
  type, // 'forecast' | 'dashboard' | 'proyeccion' | 'precio' | 'orden_item'
  params = {},
  moneda = 'Bs.',
  onOpenFullPage = null,
  onAskCopilot = null,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const paramsKey = JSON.stringify(params);

  useEffect(() => {
    if (!isOpen || !type) return;
    setLoading(true);
    setError(null);

    let req;
    if (type === 'forecast') {
      req = api.explainForecast(params.productId, params.regionalId, params.modelName);
    } else if (type === 'dashboard') {
      req = api.explainDashboard(params.gestionId || 1, params.regionalId, params.linea);
    } else if (type === 'proyeccion') {
      req = api.explainProyeccion(params.proyeccionId, params.productoId);
    } else if (type === 'precio') {
      req = api.explainPrecio(params.productId, params.newPrice, params.elasticity);
    } else if (type === 'orden_item') {
      req = api.explainOrdenItem(params.clienteId, params.productoId, params.anualTarget, params.modo || 'estacional');
    }

    if (!req) {
      setLoading(false);
      return;
    }

    req.then(res => {
      setData(res);
      setLoading(false);
    }).catch(err => {
      setError(err.message);
      setLoading(false);
    });
  }, [isOpen, type, paramsKey]);

  if (!isOpen) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '860px' }}>
        <div className="modal-header">
          <div className="card-title">
            <Calculator size={18} color="var(--accent-cyan)" />
            <span>{title}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {onOpenFullPage && (
              <button
                type="button"
                className="btn btn-secondary"
                style={{ padding: '5px 10px', fontSize: '0.75rem' }}
                onClick={() => {
                  onClose();
                  onOpenFullPage();
                }}
              >
                <ArrowUpRight size={14} /> Abrir Vista Completa
              </button>
            )}
            <button
              onClick={onClose}
              style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '1.2rem', cursor: 'pointer' }}
            >
              ✕
            </button>
          </div>
        </div>

        <div className="modal-body">
          {loading ? (
            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
              ⏳ Calculando procedimiento paso a paso con datos reales...
            </div>
          ) : error ? (
            <div style={{ padding: '20px', color: 'var(--accent-rose)' }}>
              No se pudo cargar la explicación: {error}
            </div>
          ) : (
            <StepTraceRenderer
              data={data}
              moneda={moneda}
              onAskCopilot={onAskCopilot ? (q) => { onClose(); onAskCopilot(q, { type, params }); } : null}
            />
          )}
        </div>
      </div>
    </div>
  );
}
