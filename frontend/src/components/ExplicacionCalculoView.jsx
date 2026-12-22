import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { Cpu, DollarSign, BarChart3, Network, Briefcase, BookOpen, RefreshCw } from 'lucide-react';
import StepTraceRenderer from './StepTraceRenderer';
import AiSuggestBox from './AiSuggestBox';

const TOPICS = [
  { id: 'forecast', label: '1. Pronósticos IA y Errores (AutoML)', icon: Cpu, desc: 'Cómo se calculan las ventas futuras, MAD, RMSE, MAPE y Precisión %.' },
  { id: 'proyeccion', label: '2. Proyección Cantidades × Precio Unitario', icon: Briefcase, desc: 'Cómo se multiplica cantidad en número × precio designado por Gerencia y aprobado por Directorio.' },
  { id: 'dashboard', label: '3. Indicadores del Dashboard', icon: BarChart3, desc: 'De dónde salen el Presupuesto Oficial, Cumplimiento % y Crecimiento YoY.' },
  { id: 'precio', label: '4. Simulador de Precios y Elasticidad', icon: DollarSign, desc: 'Cómo cambia la cantidad vendida y el dinero total al subir o bajar un precio.' },
  { id: 'orden_item', label: '5. Reparto Mensual por Cliente (Orden × Ítem)', icon: Network, desc: 'Cómo se divide la cuota anual de un cliente entre Abril y Marzo.' },
];

export default function ExplicacionCalculoView({ regionalId, linea, onAskCopilot, onNavigate }) {
  const [topic, setTopic] = useState('forecast');
  const [productos, setProductos] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [proyecciones, setProyecciones] = useState([]);
  const [config, setConfig] = useState({});
  const [mastersReady, setMastersReady] = useState(false);

  // Parameters
  const [selectedProdId, setSelectedProdId] = useState(null);
  const [selectedModelName, setSelectedModelName] = useState('');
  const [selectedProyId, setSelectedProyId] = useState(null);
  const [selectedProyProdId, setSelectedProyProdId] = useState('');
  const [selectedClienteId, setSelectedClienteId] = useState(null);
  const [anualTarget, setAnualTarget] = useState(2400);
  const [ordenModo, setOrdenModo] = useState('estacional');
  const [simPrice, setSimPrice] = useState(20);
  const [simElasticity, setSimElasticity] = useState(-0.5);

  const [traceData, setTraceData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const loadMasters = async () => {
    setLoading(true);
    const [prods, clis, proys, cfg] = await Promise.all([
      api.getProductos().catch(() => []),
      api.getClientes().catch(() => []),
      api.getProyecciones().catch(() => []),
      api.getConfig().catch(() => ({})),
    ]);

    const safeProds = Array.isArray(prods) ? prods : [];
    const safeClis = Array.isArray(clis) ? clis : [];
    const safeProys = Array.isArray(proys) ? proys : [];

    setProductos(safeProds);
    setClientes(safeClis);
    setProyecciones(safeProys);
    setConfig(cfg || {});

    if (safeProds.length > 0) {
      setSelectedProdId(safeProds[0].id);
      setSimPrice(Number((Number(safeProds[0].precio_base || 20) * 1.05).toFixed(2)));
    }
    if (safeClis.length > 0) setSelectedClienteId(safeClis[0].id);
    if (safeProys.length > 0) setSelectedProyId(safeProys[0].id);
    setMastersReady(true);
  };

  useEffect(() => {
    loadMasters();
  }, []);

  const loadExplanation = async () => {
    if (!mastersReady) return;
    setLoading(true);
    setErrorMsg('');
    try {
      let res = null;
      const pid = selectedProdId || productos[0]?.id;
      const cid = selectedClienteId || clientes[0]?.id;
      const proyId = selectedProyId || proyecciones[0]?.id || 1;

      if (topic === 'forecast') {
        if (!pid) throw new Error('No hay productos activos para calcular.');
        res = await api.explainForecast(pid, regionalId || null, selectedModelName || null);
      } else if (topic === 'dashboard') {
        res = await api.explainDashboard(1, regionalId || null, linea || null);
      } else if (topic === 'proyeccion') {
        res = await api.explainProyeccion(proyId, selectedProyProdId ? parseInt(selectedProyProdId) : null);
      } else if (topic === 'precio') {
        if (!pid) throw new Error('Selecciona un producto.');
        res = await api.explainPrecio(pid, simPrice || 1, simElasticity);
      } else if (topic === 'orden_item') {
        if (!pid || !cid) throw new Error('Selecciona cliente y producto.');
        res = await api.explainOrdenItem(cid, pid, anualTarget || 0, ordenModo);
      }
      setTraceData(res);
    } catch (err) {
      setErrorMsg(err.message || 'No se pudo generar el cálculo en este momento.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (mastersReady) {
      loadExplanation();
    }
  }, [
    mastersReady, topic, selectedProdId, selectedModelName, regionalId, linea,
    selectedProyId, selectedProyProdId, selectedClienteId, anualTarget, ordenModo, simPrice, simElasticity
  ]);

  const moneda = config.moneda || 'Bs.';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Intro Card */}
      <div className="card" style={{ padding: '18px 22px', background: 'linear-gradient(135deg, rgba(2,132,199,0.12), rgba(139,92,246,0.08))' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ width: 42, height: 42, borderRadius: 12, background: 'linear-gradient(135deg, #0284c7, #06b6d4)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
              <BookOpen size={22} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 800 }}>Cómo Se Saca Cada Número (Explicación Paso a Paso)</h2>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Rubro activo: <strong>{config.sector || 'Comercial'}</strong> · Elige cualquier cálculo para ver la fórmula en palabras simples y la operación con tus datos reales.
              </p>
            </div>
          </div>

          <button type="button" className="btn btn-secondary" onClick={loadExplanation}>
            <RefreshCw size={14} /> Recalcular Ahora
          </button>
        </div>
      </div>

      {/* Topic Selector Cards */}
      <div className="quick-action-grid">
        {TOPICS.map(t => {
          const Icon = t.icon;
          const active = topic === t.id;
          return (
            <button
              key={t.id}
              type="button"
              className="quick-action-card"
              onClick={() => setTopic(t.id)}
              style={{
                borderColor: active ? 'var(--accent-cyan)' : undefined,
                background: active ? 'rgba(6, 182, 212, 0.14)' : undefined,
              }}
            >
              <Icon size={20} color={active ? 'var(--accent-cyan)' : 'var(--text-muted)'} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.84rem', color: active ? '#38bdf8' : '#f8fafc' }}>{t.label}</div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '3px' }}>{t.desc}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter Controls depending on Topic */}
      <div className="card" style={{ padding: '16px 20px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', alignItems: 'flex-end' }}>
          {(topic === 'forecast' || topic === 'precio' || topic === 'orden_item') && (
            <div style={{ flex: '1 1 260px' }}>
              <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Producto ({productos.length} disponibles):</label>
              <select
                className="custom-select"
                style={{ width: '100%', marginTop: '4px' }}
                value={selectedProdId || ''}
                onChange={e => {
                  const id = parseInt(e.target.value);
                  setSelectedProdId(id);
                  setSelectedModelName('');
                  const found = productos.find(x => x.id === id);
                  if (found) setSimPrice(Number((found.precio_base * 1.05).toFixed(2)));
                }}
              >
                {productos.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.codigo} - {p.nombre} ({moneda} {Number(p.precio_base || 0).toFixed(2)})
                  </option>
                ))}
              </select>
            </div>
          )}

          {topic === 'forecast' && traceData?.modelos_disponibles && (
            <div style={{ flex: '1 1 260px' }}>
              <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Modelo Estadístico a Explicar:</label>
              <select
                className="custom-select"
                style={{ width: '100%', marginTop: '4px' }}
                value={selectedModelName}
                onChange={e => setSelectedModelName(e.target.value)}
              >
                <option value="">Automático (Mejor Modelo: {traceData.modelo_explicado})</option>
                {traceData.modelos_disponibles.map((m, idx) => (
                  <option key={idx} value={m.name}>
                    {m.name} (Precisión: {m.precision}%){m.is_best ? ' ★' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {topic === 'proyeccion' && (
            <>
              <div style={{ flex: '1 1 260px' }}>
                <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Proyección Comercial:</label>
                <select
                  className="custom-select"
                  style={{ width: '100%', marginTop: '4px' }}
                  value={selectedProyId || ''}
                  onChange={e => setSelectedProyId(parseInt(e.target.value))}
                >
                  {proyecciones.map(pr => (
                    <option key={pr.id} value={pr.id}>{pr.titulo} ({pr.estado})</option>
                  ))}
                </select>
              </div>
              <div style={{ flex: '1 1 260px' }}>
                <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Detalle por Producto o Suma Total:</label>
                <select
                  className="custom-select"
                  style={{ width: '100%', marginTop: '4px' }}
                  value={selectedProyProdId}
                  onChange={e => setSelectedProyProdId(e.target.value)}
                >
                  <option value="">Todos los productos (Suma Total General)</option>
                  {productos.map(p => (
                    <option key={p.id} value={p.id}>{p.codigo} - {p.nombre}</option>
                  ))}
                </select>
              </div>
            </>
          )}

          {topic === 'precio' && (
            <>
              <div style={{ width: '160px' }}>
                <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Nuevo Precio ({moneda}):</label>
                <input
                  type="number"
                  step="0.5"
                  className="input-control"
                  style={{ width: '100%', marginTop: '4px' }}
                  value={simPrice}
                  onChange={e => setSimPrice(parseFloat(e.target.value) || 0)}
                />
              </div>
              <div style={{ width: '160px' }}>
                <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Elasticidad:</label>
                <input
                  type="number"
                  step="0.05"
                  className="input-control"
                  style={{ width: '100%', marginTop: '4px' }}
                  value={simElasticity}
                  onChange={e => setSimElasticity(parseFloat(e.target.value) || 0)}
                />
              </div>
            </>
          )}

          {topic === 'orden_item' && (
            <>
              <div style={{ flex: '1 1 220px' }}>
                <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Cliente:</label>
                <select
                  className="custom-select"
                  style={{ width: '100%', marginTop: '4px' }}
                  value={selectedClienteId || ''}
                  onChange={e => setSelectedClienteId(parseInt(e.target.value))}
                >
                  {clientes.map(c => (
                    <option key={c.id} value={c.id}>{c.nombre}</option>
                  ))}
                </select>
              </div>
              <div style={{ width: '150px' }}>
                <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Cuota Anual (Unid.):</label>
                <input
                  type="number"
                  className="input-control"
                  style={{ width: '100%', marginTop: '4px' }}
                  value={anualTarget}
                  onChange={e => setAnualTarget(parseFloat(e.target.value) || 0)}
                />
              </div>
              <div style={{ width: '180px' }}>
                <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Modo de Reparto:</label>
                <select
                  className="custom-select"
                  style={{ width: '100%', marginTop: '4px' }}
                  value={ordenModo}
                  onChange={e => setOrdenModo(e.target.value)}
                >
                  <option value="estacional">Curva Estacional</option>
                  <option value="historico">Histórico del Cliente</option>
                  <option value="uniforme">Uniforme (Partes iguales)</option>
                </select>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Contextual AI Suggestion */}
      {mastersReady && (
        <AiSuggestBox
          modulo={topic === 'precio' ? 'precios' : topic === 'dashboard' ? 'dashboard' : topic === 'orden_item' ? 'orden_item' : topic === 'proyeccion' ? 'proyeccion' : 'forecast'}
          productId={topic === 'dashboard' ? null : selectedProdId}
          regionalId={regionalId}
          clienteId={topic === 'orden_item' ? selectedClienteId : null}
          compact
          onNavigate={onNavigate}
          onAskCopilot={onAskCopilot}
        />
      )}

      {/* Step Trace Content */}
      {loading ? (
        <div className="card" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
          ⏳ Conectando con base de datos y calculando procedimiento paso a paso...
        </div>
      ) : errorMsg ? (
        <div className="card" style={{ padding: '24px', color: 'var(--accent-rose)' }}>
          ⚠️ {errorMsg}
        </div>
      ) : (
        <StepTraceRenderer
          data={traceData}
          moneda={moneda}
          onAskCopilot={(q) => onAskCopilot?.(q, { topic, selectedProdId })}
        />
      )}
    </div>
  );
}
