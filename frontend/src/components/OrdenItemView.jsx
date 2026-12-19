import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { Network, Package, Sliders, Calculator } from 'lucide-react';
import AiSuggestBox from './AiSuggestBox';
import CalculoStepModal from './CalculoStepModal';

export default function OrdenItemView({ onNavigate, onAskCopilot }) {
  const [clientes, setClientes] = useState([]);
  const [productos, setProductos] = useState([]);
  const [selectedCliente, setSelectedCliente] = useState(1);
  const [selectedProducto, setSelectedProducto] = useState(1);
  const [planItems, setPlanItems] = useState([]);
  const [anualTarget, setAnualTarget] = useState(2500);
  const [modo, setModo] = useState('estacional');
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [stepModalOpen, setStepModalOpen] = useState(false);

  useEffect(() => {
    Promise.all([api.getClientes(), api.getProductos()]).then(([cls, prods]) => {
      setClientes(cls);
      setProductos(prods);
      if (cls.length > 0) setSelectedCliente(cls[0].id);
      if (prods.length > 0) setSelectedProducto(prods[0].id);
    });
  }, []);

  const loadPlan = () => {
    if (!selectedCliente || !selectedProducto) return;
    setLoading(true);
    api.getPlanOrdenItem(selectedCliente, selectedProducto)
      .then(res => {
        setPlanItems(res);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  };

  useEffect(() => {
    loadPlan();
  }, [selectedCliente, selectedProducto]);

  const handleAutoDistribute = async (overrideTarget = null, overrideModo = null) => {
    setLoading(true);
    try {
      await api.distributeOrdenItem({
        cliente_id: selectedCliente,
        producto_id: selectedProducto,
        anual_target: overrideTarget !== null ? overrideTarget : anualTarget,
        modo: overrideModo || modo,
      });
      setSuccessMsg("Distribución aplicada con éxito ✓");
      setTimeout(() => setSuccessMsg(''), 3000);
      loadPlan();
    } catch (err) {
      alert("Error al distribuir: " + err.message);
      setLoading(false);
    }
  };

  const mesesNombres = ["Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre", "Enero", "Febrero", "Marzo"];
  const totalUnidades = planItems.reduce((acc, cur) => acc + cur.cantidad, 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Control Configuration Card */}
      <div className="card" style={{ padding: '20px' }}>
        <div className="card-header" style={{ padding: '0 0 16px 0', borderBottom: '1px solid var(--border-subtle)', marginBottom: '16px', flexWrap: 'wrap' }}>
          <div>
            <div className="card-title">
              <Network size={18} color="var(--accent-cyan)" />
              Planificación por Cliente y Producto (Orden × Ítem)
            </div>
            <div className="card-subtitle">
              Elige un cliente, un producto y la meta anual en unidades: el sistema la reparte mes a mes automáticamente.
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {successMsg && (
              <span style={{ color: 'var(--accent-emerald)', fontWeight: 700, fontSize: '0.85rem' }}>
                {successMsg}
              </span>
            )}
            <button type="button" className="btn btn-secondary" onClick={() => setStepModalOpen(true)}>
              <Calculator size={15} color="var(--accent-cyan)" /> ¿Cómo se repartió?
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', alignItems: 'flex-end' }}>
          <div>
            <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600 }}>1. Seleccionar Cliente:</label>
            <select
              className="custom-select" style={{ width: '100%', marginTop: '4px' }}
              value={selectedCliente} onChange={e => setSelectedCliente(parseInt(e.target.value))}
            >
              {clientes.map(c => (
                <option key={c.id} value={c.id}>{c.nombre} ({c.canal})</option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600 }}>2. Seleccionar Producto:</label>
            <select
              className="custom-select" style={{ width: '100%', marginTop: '4px' }}
              value={selectedProducto} onChange={e => setSelectedProducto(parseInt(e.target.value))}
            >
              {productos.map(p => (
                <option key={p.id} value={p.id}>{p.codigo} - {p.nombre}</option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600 }}>3. Cuota Anual (Unidades):</label>
            <input
              type="number" className="input-control" style={{ width: '100%', marginTop: '4px' }}
              value={anualTarget} onChange={e => setAnualTarget(parseFloat(e.target.value) || 0)}
            />
          </div>

          <div>
            <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600 }}>4. Forma de Repartir:</label>
            <select
              className="custom-select" style={{ width: '100%', marginTop: '4px' }}
              value={modo} onChange={e => setModo(e.target.value)}
            >
              <option value="estacional">Curva Estacional (Picos del año)</option>
              <option value="historico">Según Histórico de ese Cliente</option>
              <option value="uniforme">Partes Iguales (1/12 cada mes)</option>
            </select>
          </div>

          <div>
            <button
              className="btn btn-primary"
              onClick={() => handleAutoDistribute()}
              disabled={loading}
              style={{ width: '100%', justifyContent: 'center' }}
            >
              <Sliders size={16} /> Distribuir Meses
            </button>
          </div>
        </div>
      </div>

      {/* Sugerencia IA para Cliente x Producto */}
      <AiSuggestBox
        modulo="orden_item"
        clienteId={selectedCliente}
        productId={selectedProducto}
        onApply={(vals) => {
          const nextT = vals.anual_target ?? anualTarget;
          const nextM = vals.modo || modo;
          setAnualTarget(nextT);
          setModo(nextM);
          handleAutoDistribute(nextT, nextM);
        }}
        onAskCopilot={onAskCopilot}
        onNavigate={onNavigate}
      />

      {/* Monthly Distribution Table */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <Package size={18} color="var(--accent-cyan)" />
            Desglose Mensual Ciclo Fiscal (Gestión Abril - Marzo)
          </div>
          <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--accent-cyan)', fontFamily: 'var(--font-mono)' }}>
            Total Asignado: {totalUnidades.toLocaleString()} unidades
          </span>
        </div>

        <div className="table-responsive">
          <table className="modern-table">
            <thead>
              <tr>
                <th>Mes Fiscal</th>
                <th>Periodo</th>
                <th style={{ textAlign: 'right' }}>% del Año</th>
                <th style={{ textAlign: 'right' }}>Cantidad Planificada</th>
                <th>Curva de Distribución</th>
              </tr>
            </thead>
            <tbody>
              {planItems.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-dim)' }}>
                    Este cliente y producto aún no tienen cuotas generadas. Usa la Sugerencia IA arriba o haz clic en "Distribuir Meses".
                  </td>
                </tr>
              ) : (
                planItems.map(item => {
                  const mesLabel = mesesNombres[item.mes_fiscal - 1];
                  const pct = item.porcentaje_distribucion || 0;
                  return (
                    <tr key={item.id}>
                      <td>
                        <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent-purple)' }}>
                          M{String(item.mes_fiscal).padStart(2, '0')}
                        </span>
                      </td>
                      <td><strong>{mesLabel}</strong></td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                        {pct}%
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent-cyan)' }}>
                        {item.cantidad.toLocaleString()} unid
                      </td>
                      <td style={{ width: '40%' }}>
                        <div style={{ width: '100%', height: '8px', background: 'rgba(255,255,255,0.06)', borderRadius: '4px', overflow: 'hidden' }}>
                          <div style={{
                            width: `${Math.min(pct * 7, 100)}%`,
                            height: '100%',
                            background: 'linear-gradient(90deg, #0284c7, #38bdf8)',
                            borderRadius: '4px'
                          }} />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <CalculoStepModal
        isOpen={stepModalOpen}
        onClose={() => setStepModalOpen(false)}
        title="¿Cómo se calculó la Distribución Orden × Ítem?"
        type="orden_item"
        params={{ clienteId: selectedCliente, productoId: selectedProducto, anualTarget: totalUnidades || anualTarget, modo }}
        onOpenFullPage={() => onNavigate?.('explicacion')}
        onAskCopilot={onAskCopilot}
      />
    </div>
  );
}
