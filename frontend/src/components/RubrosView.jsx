import React, { useEffect, useState } from 'react';
import { api } from '../api';
import {
  Compass, CheckCircle2, Sparkles, Building2, ArrowRight, PackageCheck
} from 'lucide-react';

export default function RubrosView({ onRubroChanged, onNavigate }) {
  const [catalogo, setCatalogo] = useState([]);
  const [sectorActual, setSectorActual] = useState('');
  const [loading, setLoading] = useState(true);
  const [activatingKey, setActivatingKey] = useState(null);
  const [cargarDatosEjemplo, setCargarDatosEjemplo] = useState(true);
  const [activatedMsg, setActivatedMsg] = useState(null);

  // Custom rubro builder state
  const [customForm, setCustomForm] = useState({
    sector_personalizado: '',
    empresa_nombre: '',
    moneda: 'Bs.',
    lineas_personalizadas: 'Línea Principal, Línea Premium, Línea Económica, Accesorios',
  });

  const loadCatalog = () => {
    setLoading(true);
    api.getRubrosCatalogo()
      .then(res => {
        setCatalogo(res.rubros || []);
        setSectorActual(res.sector_actual || 'Farmacéutico');
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  };

  useEffect(() => {
    loadCatalog();
  }, []);

  const handleActivateRubro = async (rubroKey, extra = {}) => {
    setActivatingKey(rubroKey);
    setActivatedMsg(null);
    try {
      const res = await api.activarRubro({
        rubro_key: rubroKey,
        cargar_datos_ejemplo: cargarDatosEjemplo,
        ...extra,
      });
      setSectorActual(res.sector);
      setActivatedMsg(res.message || `Rubro '${res.sector}' activado con éxito.`);
      const newCfg = await api.getConfig().catch(() => null);
      onRubroChanged?.(newCfg || { sector: res.sector, empresa_nombre: res.empresa_nombre, moneda: res.moneda });
    } catch (err) {
      alert('Error al activar rubro: ' + err.message);
    } finally {
      setActivatingKey(null);
    }
  };

  const handleCustomSubmit = (e) => {
    e.preventDefault();
    if (!customForm.sector_personalizado.trim()) return;
    handleActivateRubro('personalizado', customForm);
  };

  if (loading && !catalogo.length) {
    return (
      <div className="card" style={{ padding: '60px', textAlign: 'center', color: 'var(--text-muted)' }}>
        ⏳ Cargando centro multi-rubro...
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
      {/* Header Card */}
      <div className="card" style={{
        padding: '22px 24px',
        background: 'linear-gradient(135deg, rgba(2,132,199,0.16), rgba(16,185,129,0.1))',
        border: '1px solid rgba(56,189,248,0.35)'
      }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{
              width: 48, height: 48, borderRadius: 14,
              background: 'linear-gradient(135deg, #0284c7, #10b981)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff'
            }}>
              <Compass size={24} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.16rem', fontWeight: 800 }}>
                Centro Multi-Rubro: Usa el Sistema para Cualquier Negocio o Industria
              </h2>
              <p style={{ fontSize: '0.83rem', color: 'var(--text-muted)', marginTop: '3px' }}>
                Rubro activo actual: <strong style={{ color: '#38bdf8' }}>{sectorActual}</strong>. Elige cualquiera de los rubros listos o crea tu propio rubro personalizado en 1 clic.
              </p>
            </div>
          </div>
        </div>

        {/* Mode Toggle: Full Sample Data vs Labels Only */}
        <div style={{
          marginTop: '16px',
          padding: '12px 16px',
          borderRadius: '10px',
          background: 'rgba(15, 23, 42, 0.72)',
          border: '1px solid var(--border-subtle)',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '16px',
          alignItems: 'center'
        }}>
          <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#cbd5e1' }}>¿Qué deseas actualizar al cambiar de rubro?</span>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.82rem', color: cargarDatosEjemplo ? '#34d399' : 'var(--text-muted)', fontWeight: cargarDatosEjemplo ? 700 : 500 }}>
            <input
              type="radio"
              name="modoRubro"
              checked={cargarDatosEjemplo}
              onChange={() => setCargarDatosEjemplo(true)}
            />
            <span>Cambiar todo: Productos, Clientes, Precios, Proyecciones y Tendencias IA del rubro (Recomendado para explorar)</span>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.82rem', color: !cargarDatosEjemplo ? '#38bdf8' : 'var(--text-muted)', fontWeight: !cargarDatosEjemplo ? 700 : 500 }}>
            <input
              type="radio"
              name="modoRubro"
              checked={!cargarDatosEjemplo}
              onChange={() => setCargarDatosEjemplo(false)}
            />
            <span>Solo adaptar nombre del rubro, moneda, etiquetas y guía IA (Conservar mis productos actuales)</span>
          </label>
        </div>
      </div>

      {/* Confirmation Banner when switched */}
      {activatedMsg && (
        <div className="card" style={{
          padding: '16px 20px',
          background: 'rgba(16, 185, 129, 0.14)',
          border: '1px solid rgba(16, 185, 129, 0.45)',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '12px',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#6ee7b7', fontWeight: 700, fontSize: '0.9rem' }}>
            <CheckCircle2 size={20} />
            <span>{activatedMsg}</span>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary" style={{ fontSize: '0.78rem' }} onClick={() => onNavigate?.('productos')}>
              Ver Productos del Rubro
            </button>
            <button type="button" className="btn btn-secondary" style={{ fontSize: '0.78rem' }} onClick={() => onNavigate?.('tendencias')}>
              Ver Tendencias de Consumo IA
            </button>
            <button type="button" className="btn btn-primary" style={{ fontSize: '0.78rem' }} onClick={() => onNavigate?.('proyeccion')}>
              Ir a Proyección Cant. × Precio <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* 7 Ready-to-Use Industries Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '18px' }}>
        {catalogo.map(rub => {
          const isCurrent = sectorActual.toLowerCase() === rub.sector.toLowerCase();
          const isBusy = activatingKey === rub.key;
          return (
            <div
              key={rub.key}
              className="card"
              style={{
                padding: '20px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '14px',
                border: isCurrent ? '2px solid var(--accent-emerald)' : '1px solid var(--border-subtle)',
                background: isCurrent ? 'rgba(16,185,129,0.07)' : undefined
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontSize: '1.8rem' }}>{rub.icono}</span>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: '0.98rem', color: '#f8fafc' }}>{rub.nombre}</div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-dim)' }}>Moneda base: {rub.moneda}</div>
                    </div>
                  </div>
                  {isCurrent && <span className="badge-tag success">✓ ACTIVO</span>}
                </div>

                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '10px', lineHeight: 1.45 }}>
                  {rub.descripcion}
                </p>

                {rub.ejemplo_productos?.length > 0 && (
                  <div style={{ marginTop: '12px', background: 'rgba(0,0,0,0.22)', padding: '10px 12px', borderRadius: '8px' }}>
                    <div style={{ fontSize: '0.7rem', textTransform: 'uppercase', fontWeight: 700, color: 'var(--accent-cyan)', marginBottom: '4px' }}>
                      Ejemplos de productos incluidos:
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#cbd5e1', lineHeight: 1.45 }}>
                      • {rub.ejemplo_productos.join('\n• ').split('\n').map((txt, i) => <div key={i}>{txt}</div>)}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                className={`btn ${isCurrent ? 'btn-secondary' : 'btn-primary'}`}
                style={{ width: '100%', justifyContent: 'center' }}
                disabled={Boolean(activatingKey)}
                onClick={() => handleActivateRubro(rub.key)}
              >
                <PackageCheck size={16} />
                {isBusy
                  ? 'Adaptando sistema al rubro...'
                  : isCurrent
                    ? 'Recargar Datos de este Rubro'
                    : `Activar Rubro: ${rub.nombre}`}
              </button>
            </div>
          );
        })}
      </div>

      {/* Custom Industry Builder (Any other business!) */}
      <div className="card" style={{ border: '1px solid rgba(139, 92, 246, 0.38)' }}>
        <div className="card-header" style={{ background: 'linear-gradient(90deg, rgba(139, 92, 246, 0.16), transparent)' }}>
          <div>
            <div className="card-title" style={{ color: '#e9d5ff' }}>
              <Building2 size={19} />
              ¿Tu negocio es de otro rubro? Crea Cualquier Rubro Personalizado
            </div>
            <div className="card-subtitle">
              Ideal para Repuestos Automotrices, Cosmética y Belleza, Panadería, Papelería, Muebles, Restaurante, Logística o Servicios.
            </div>
          </div>
        </div>

        <form onSubmit={handleCustomSubmit}>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
              <div>
                <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  Nombre de tu Rubro / Industria *
                </label>
                <input
                  type="text"
                  required
                  className="input-control"
                  placeholder="Ej: Repuestos Automotrices, Cosmética, Panadería..."
                  style={{ width: '100%', marginTop: '4px' }}
                  value={customForm.sector_personalizado}
                  onChange={e => setCustomForm({ ...customForm, sector_personalizado: e.target.value })}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  Nombre de tu Empresa
                </label>
                <input
                  type="text"
                  className="input-control"
                  placeholder="Ej: Comercial Mi Negocio S.R.L."
                  style={{ width: '100%', marginTop: '4px' }}
                  value={customForm.empresa_nombre}
                  onChange={e => setCustomForm({ ...customForm, empresa_nombre: e.target.value })}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  Moneda
                </label>
                <input
                  type="text"
                  className="input-control"
                  placeholder="Ej: Bs., USD, $, S/."
                  style={{ width: '100%', marginTop: '4px' }}
                  value={customForm.moneda}
                  onChange={e => setCustomForm({ ...customForm, moneda: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                Tus Líneas o Familias de Productos (separadas por coma):
              </label>
              <input
                type="text"
                className="input-control"
                placeholder="Ej: Motores, Frenos, Lubricantes, Baterías"
                style={{ width: '100%', marginTop: '4px' }}
                value={customForm.lineas_personalizadas}
                onChange={e => setCustomForm({ ...customForm, lineas_personalizadas: e.target.value })}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-solver" disabled={Boolean(activatingKey)}>
                <Sparkles size={16} />
                {activatingKey === 'personalizado' ? 'Creando y activando rubro...' : 'Crear y Activar Mi Rubro Personalizado'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
