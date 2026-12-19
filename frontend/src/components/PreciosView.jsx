import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { History, Calculator } from 'lucide-react';
import AiSuggestBox from './AiSuggestBox';
import CalculoStepModal from './CalculoStepModal';

export default function PreciosView({ onNavigate, onAskCopilot }) {
  const [productos, setProductos] = useState([]);
  const [selectedProdId, setSelectedProdId] = useState(1);
  const [selectedProd, setSelectedProd] = useState(null);
  const [baseVolumen, setBaseVolumen] = useState(10000);
  const [newPrice, setNewPrice] = useState(0);
  const [elasticity, setElasticity] = useState(-0.5);
  const [justification, setJustification] = useState('Ajuste anual por inflación y costos');
  const [historial, setHistorial] = useState([]);
  const [saving, setSaving] = useState(false);
  const [stepModalOpen, setStepModalOpen] = useState(false);

  useEffect(() => {
    api.getProductos().then(prods => {
      setProductos(prods);
      if (prods.length > 0) {
        setSelectedProdId(prods[0].id);
        setSelectedProd(prods[0]);
        setNewPrice(prods[0].precio_base);
      }
    });
  }, []);

  const loadHistorialAndVol = (prodId) => {
    api.getHistorialPrecios(prodId).then(setHistorial);
    api.getHistoricoVentas(prodId, null, 2025, 500, 0).then(res => {
      const vol = (res.records || []).reduce((acc, r) => acc + (Number(r.cantidad) || 0), 0);
      setBaseVolumen(vol > 0 ? vol : 10000);
    }).catch(() => setBaseVolumen(10000));
  };

  useEffect(() => {
    if (selectedProdId) {
      const p = productos.find(x => x.id === selectedProdId);
      if (p) {
        setSelectedProd(p);
        setNewPrice(p.precio_base);
        loadHistorialAndVol(selectedProdId);
      }
    }
  }, [selectedProdId, productos]);

  const precioActual = selectedProd ? selectedProd.precio_base : 1;
  const pctCambioPrecio = precioActual > 0 ? ((newPrice - precioActual) / precioActual) * 100 : 0;
  const deltaVolumenPct = elasticity * pctCambioPrecio;

  const nuevoVolumen = Math.round(baseVolumen * (1 + deltaVolumenPct / 100));
  const facturacionActual = baseVolumen * precioActual;
  const facturacionNueva = nuevoVolumen * newPrice;
  const impactoFacturacion = facturacionNueva - facturacionActual;

  const handleApplyPriceChange = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.simularPrecio({
        product_id: selectedProdId,
        new_price: parseFloat(newPrice),
        elasticity: parseFloat(elasticity),
        justification: justification,
        user: "Gerente Comercial"
      });
      api.getProductos().then(setProductos);
      loadHistorialAndVol(selectedProdId);
      alert("✓ Cambio de precio y análisis de impacto económico registrados exitosamente.");
    } catch (err) {
      alert("Error al aplicar cambio de precio: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Product Selector */}
      <div className="card" style={{ padding: '16px 20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-muted)' }}>
              Seleccionar Producto:
            </span>
            <select
              className="custom-select"
              style={{ minWidth: '300px', fontWeight: 600 }}
              value={selectedProdId}
              onChange={e => setSelectedProdId(parseInt(e.target.value))}
            >
              {productos.map(p => (
                <option key={p.id} value={p.id}>
                  {p.codigo} - {p.nombre} (Precio Actual: Bs. {p.precio_base.toFixed(2)})
                </option>
              ))}
            </select>
          </div>

          <button type="button" className="btn btn-secondary" onClick={() => setStepModalOpen(true)}>
            <Calculator size={15} color="var(--accent-cyan)" /> Ver Paso a Paso cómo se calcula
          </button>
        </div>
      </div>

      {/* Sugerencia IA de precio óptimo */}
      <AiSuggestBox
        modulo="precios"
        productId={selectedProdId}
        onApply={(vals) => {
          if (vals.new_price !== undefined) setNewPrice(vals.new_price);
          if (vals.elasticity !== undefined) setElasticity(vals.elasticity);
          if (vals.justification) setJustification(vals.justification);
        }}
        onAskCopilot={onAskCopilot}
        onNavigate={onNavigate}
      />

      {/* Two Column Layout */}
      <div className="responsive-two-col">
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">
                <Calculator size={18} color="var(--accent-cyan)" />
                Simulador Dinámico de Precios (Prueba sin riesgo)
              </div>
              <div className="card-subtitle">
                Mueve la barra para ver cuánto cambiarían tus ventas e ingresos antes de guardar el nuevo precio.
              </div>
            </div>
          </div>

          <form onSubmit={handleApplyPriceChange}>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '14px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Precio Actual Base:</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#f8fafc', fontFamily: 'var(--font-mono)' }}>
                    Bs. {precioActual.toFixed(2)}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>
                    Costo Base: Bs. {selectedProd?.costo_base.toFixed(2)} | Vol. 2025: {baseVolumen.toLocaleString()} unid.
                  </div>
                </div>

                <div style={{ background: 'rgba(6, 182, 212, 0.08)', padding: '14px', borderRadius: '8px', border: '1px solid var(--border-glow)' }}>
                  <div style={{ fontSize: '0.74rem', color: 'var(--accent-cyan)', fontWeight: 600 }}>Nuevo Precio Propuesto:</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--accent-cyan)', fontFamily: 'var(--font-mono)' }}>
                    Bs. {parseFloat(newPrice || 0).toFixed(2)}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: pctCambioPrecio >= 0 ? 'var(--accent-emerald)' : 'var(--accent-rose)' }}>
                    Variación: {pctCambioPrecio > 0 ? `+${pctCambioPrecio.toFixed(1)}%` : `${pctCambioPrecio.toFixed(1)}%`}
                  </div>
                </div>
              </div>

              <div>
                <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '6px' }}>
                  <span>Ajustar Nuevo Precio (desliza o escribe):</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent-cyan)' }}>
                    Bs. {parseFloat(newPrice || 0).toFixed(2)}
                  </span>
                </label>
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                  <input
                    type="range"
                    min={Math.max(1, precioActual * 0.6)}
                    max={precioActual * 1.5}
                    step="0.5"
                    value={newPrice}
                    onChange={e => setNewPrice(parseFloat(e.target.value))}
                    style={{ flex: 1, cursor: 'pointer', accentColor: 'var(--accent-cyan)' }}
                  />
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    className="input-control"
                    style={{ width: '95px', textAlign: 'right', fontFamily: 'var(--font-mono)' }}
                    value={newPrice}
                    onChange={e => setNewPrice(parseFloat(e.target.value) || 0)}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }} title="Sensibilidad del cliente al cambio de precio">
                    Sensibilidad (Elasticidad):
                  </label>
                  <input
                    type="number" step="0.05" className="input-control" style={{ width: '100%', marginTop: '4px' }}
                    value={elasticity} onChange={e => setElasticity(parseFloat(e.target.value) || 0)}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Motivo / Justificación:</label>
                  <input
                    type="text" required className="input-control" style={{ width: '100%', marginTop: '4px' }}
                    value={justification} onChange={e => setJustification(e.target.value)}
                  />
                </div>
              </div>

              <div style={{
                background: 'rgba(18, 26, 45, 0.9)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                    Impacto Económico Estimado (Anual)
                  </span>
                  <button
                    type="button"
                    onClick={() => setStepModalOpen(true)}
                    style={{ background: 'none', border: 'none', color: 'var(--accent-cyan)', fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Ver fórmula paso a paso →
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
                  <div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Cambio en Unidades:</div>
                    <div style={{ fontSize: '1rem', fontWeight: 700, color: deltaVolumenPct >= 0 ? 'var(--accent-emerald)' : 'var(--accent-rose)', fontFamily: 'var(--font-mono)' }}>
                      {deltaVolumenPct > 0 ? `+${deltaVolumenPct.toFixed(1)}%` : `${deltaVolumenPct.toFixed(1)}%`}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Volumen Proyectado:</div>
                    <div style={{ fontSize: '1rem', fontWeight: 700, color: '#f8fafc', fontFamily: 'var(--font-mono)' }}>
                      {nuevoVolumen.toLocaleString()} unid
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Impacto en Ingresos:</div>
                    <div style={{ fontSize: '1.05rem', fontWeight: 800, color: impactoFacturacion >= 0 ? 'var(--accent-emerald)' : 'var(--accent-rose)', fontFamily: 'var(--font-mono)' }}>
                      {impactoFacturacion >= 0 ? `+Bs. ${impactoFacturacion.toLocaleString('es-BO', { maximumFractionDigits: 0 })}` : `-Bs. ${Math.abs(impactoFacturacion).toLocaleString('es-BO', { maximumFractionDigits: 0 })}`}
                    </div>
                  </div>
                </div>
              </div>

              <button type="submit" className="btn btn-primary" disabled={saving} style={{ justifyContent: 'center' }}>
                {saving ? 'Guardando...' : 'Aplicar Nuevo Precio & Registrar en Auditoría'}
              </button>
            </div>
          </form>
        </div>

        {/* Price Change Audit History */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <History size={18} color="var(--accent-purple)" />
              Histórico de Cambios de Precio
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>
              {historial.length} Modificaciones
            </span>
          </div>

          <div className="table-responsive">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Precio Ant.</th>
                  <th>Precio Nuevo</th>
                  <th style={{ textAlign: 'right' }}>Impacto Est.</th>
                  <th>Justificación & Usuario</th>
                </tr>
              </thead>
              <tbody>
                {historial.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-dim)' }}>
                      No hay cambios de precio registrados para este producto.
                    </td>
                  </tr>
                ) : (
                  historial.map(h => (
                    <tr key={h.id}>
                      <td><span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem' }}>{(h.fecha_cambio || '').substring(0, 10)}</span></td>
                      <td style={{ fontFamily: 'var(--font-mono)' }}>Bs. {Number(h.precio_anterior).toFixed(2)}</td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent-cyan)' }}>Bs. {Number(h.precio_nuevo).toFixed(2)}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: h.impacto_facturacion >= 0 ? 'var(--accent-emerald)' : 'var(--accent-rose)' }}>
                        Bs. {Number(h.impacto_facturacion).toLocaleString()}
                      </td>
                      <td>
                        <div style={{ fontSize: '0.78rem' }}>{h.justificacion}</div>
                        <div style={{ fontSize: '0.68rem', color: 'var(--text-dim)' }}>Por: {h.usuario}</div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <CalculoStepModal
        isOpen={stepModalOpen}
        onClose={() => setStepModalOpen(false)}
        title={`Paso a Paso: Simulación de Precio (${selectedProd?.nombre || ''})`}
        type="precio"
        params={{ productId: selectedProdId, newPrice, elasticity }}
        onOpenFullPage={() => onNavigate?.('explicacion')}
        onAskCopilot={onAskCopilot}
      />
    </div>
  );
}
