import React, { useState, useEffect } from 'react';
import {
  BarChart3, Pill, FileSpreadsheet, Calendar, Network,
  Cpu, Globe, DollarSign, ShieldCheck, Sparkles, Database,
  Settings, Calculator, Briefcase, HelpCircle, Menu, X, Compass, TrendingUp
} from 'lucide-react';

import { api } from './api';
import DashboardView from './components/DashboardView';
import ProductosView from './components/ProductosView';
import PresupuestoView from './components/PresupuestoView';
import HistoricoVentasView from './components/HistoricoVentasView';
import ForecastSolverView from './components/ForecastSolverView';
import OrdenItemView from './components/OrdenItemView';
import MercadoCupView from './components/MercadoCupView';
import PreciosView from './components/PreciosView';
import DataMasterView from './components/DataMasterView';
import ConfiguracionView from './components/ConfiguracionView';
import AuditoriaView from './components/AuditoriaView';
import ProyeccionComercialView from './components/ProyeccionComercialView';
import ExplicacionCalculoView from './components/ExplicacionCalculoView';
import TendenciasConsumoIAView from './components/TendenciasConsumoIAView';
import RubrosView from './components/RubrosView';
import CopilotModal from './components/CopilotModal';
import GuiaFacilModal from './components/GuiaFacilModal';

const ACTIVE_ROLES = [
  { label: 'Gerente Comercial (Lic. Carlos Montero)', value: 'Lic. Carlos Montero (Gerente Comercial)', short: 'GC' },
  { label: 'Directorio Ejecutivo', value: 'Directorio Ejecutivo', short: 'DR' },
  { label: 'Planificador de Demanda', value: 'Ing. David Terrazas (Planificador)', short: 'PD' },
  { label: 'Administrador General', value: 'Administrador General', short: 'AD' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [config, setConfig] = useState({
    empresa_nombre: 'Mi Empresa S.A.',
    empresa_slogan: 'Commercial Intelligence & IA',
    sector: 'Farmacéutico',
    moneda: 'Bs.'
  });

  // Global Filters
  const [selectedRegional, setSelectedRegional] = useState('');
  const [selectedLinea, setSelectedLinea] = useState('');
  const [regionalesDisponibles, setRegionalesDisponibles] = useState([]);
  const [lineasDisponibles, setLineasDisponibles] = useState([]);

  // Copilot, Guide & Mobile Nav
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [copilotInitialQuery, setCopilotInitialQuery] = useState('');
  const [copilotContext, setCopilotContext] = useState(null);
  const [guiaOpen, setGuiaOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Active User / Role
  const [activeUser, setActiveUser] = useState(() => {
    try {
      return localStorage.getItem('erp_active_user') || ACTIVE_ROLES[0].value;
    } catch {
      return ACTIVE_ROLES[0].value;
    }
  });

  const refreshGlobalOptions = () => {
    api.getConfig().then(cfg => {
      if (cfg) setConfig(cfg);
    }).catch(() => {});
    api.getRegionales().then(regs => {
      if (Array.isArray(regs)) setRegionalesDisponibles(regs);
    }).catch(() => {});
    api.getProductos().then(prods => {
      if (Array.isArray(prods) && prods.length) {
        setLineasDisponibles([...new Set(prods.map(p => p.linea).filter(Boolean))]);
      }
    }).catch(() => {});
  };

  useEffect(() => {
    refreshGlobalOptions();
  }, []);

  const handleUserChange = (val) => {
    setActiveUser(val);
    try {
      localStorage.setItem('erp_active_user', val);
    } catch {}
  };

  const openCopilotWith = (query = '', ctx = null) => {
    setCopilotInitialQuery(query);
    setCopilotContext(ctx || { modulo: activeTab, regionalId: selectedRegional, linea: selectedLinea });
    setCopilotOpen(true);
  };

  const handleNavigate = (tab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const handleRubroUpdated = (newCfg) => {
    if (newCfg) setConfig(prev => ({ ...prev, ...newCfg }));
    setSelectedLinea('');
    refreshGlobalOptions();
  };

  const navGroups = [
    {
      title: 'Inicio y Multi-Rubro',
      items: [
        { id: 'dashboard', label: 'Inicio y Dashboard', icon: BarChart3, badge: 'En Vivo' },
        { id: 'rubros', label: 'Cambiar de Rubro / Negocio', icon: Compass, badge: 'Multi-Rubro' },
        { id: 'explicacion', label: '¿Cómo se Calcula?', icon: Calculator, badge: 'Paso a Paso' },
      ]
    },
    {
      title: 'Planificación y Aprobación',
      items: [
        { id: 'proyeccion', label: 'Proyección Gerencia → Dir.', icon: Briefcase, badge: 'Cant × Precio' },
        { id: 'presupuesto', label: 'Presupuesto Fiscal', icon: Calendar, badge: '5 Escenarios' },
        { id: 'orden_item', label: 'Planificación Cliente', icon: Network },
      ]
    },
    {
      title: 'Inteligencia e IA',
      items: [
        { id: 'tendencias', label: 'Tendencias de Consumo IA', icon: TrendingUp, badge: 'Guía IA' },
        { id: 'forecast', label: 'Pronósticos IA y Solver', icon: Cpu, badge: 'AutoML' },
        { id: 'precios', label: 'Simulador de Precios', icon: DollarSign },
        { id: 'mercado', label: 'Estudio de Mercado', icon: Globe },
      ]
    },
    {
      title: 'Datos y Administración',
      items: [
        { id: 'productos', label: 'Catálogo de Artículos', icon: Pill },
        { id: 'historico', label: 'Ventas Históricas & Excel', icon: FileSpreadsheet },
        { id: 'data_master', label: 'Gestor de Tablas', icon: Database, badge: '12' },
        { id: 'configuracion', label: 'Configuración Empresa', icon: Settings },
        { id: 'auditoria', label: 'Auditoría y Usuarios', icon: ShieldCheck },
      ]
    }
  ];

  const currentRoleShort = ACTIVE_ROLES.find(r => r.value === activeUser)?.short || 'US';

  return (
    <div className="app-container">
      {/* Sidebar Navigation */}
      <aside className={`sidebar ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="brand-header" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <div className="brand-logo-icon">
              {config.empresa_nombre ? config.empresa_nombre.charAt(0).toUpperCase() : 'E'}
            </div>
            <div className="brand-info" style={{ minWidth: 0 }}>
              <h2 title={config.empresa_nombre} style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {config.empresa_nombre}
              </h2>
              <p>{config.sector || 'ERP Comercial'}</p>
            </div>
          </div>
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Cerrar menú"
          >
            <X size={16} />
          </button>
        </div>

        <nav className="nav-menu">
          {navGroups.map((grp, gIdx) => (
            <React.Fragment key={gIdx}>
              <div className="nav-section-title">{grp.title}</div>
              {grp.items.map(item => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <div
                    key={item.id}
                    className={`nav-item ${isActive ? 'active' : ''}`}
                    onClick={() => handleNavigate(item.id)}
                  >
                    <Icon size={17} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.label}</span>
                    {item.badge && <span className="nav-item-badge">{item.badge}</span>}
                  </div>
                );
              })}
            </React.Fragment>
          ))}
        </nav>

        {/* User Role Switcher Footer */}
        <div className="sidebar-footer">
          <div className="user-pill" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div className="user-avatar">{currentRoleShort}</div>
              <div className="user-details">
                <h4 style={{ fontSize: '0.75rem' }}>Modo / Rol Activo</h4>
                <span>● Moneda: {config.moneda || 'Bs.'}</span>
              </div>
            </div>
            <select
              className="custom-select"
              style={{ width: '100%', fontSize: '0.74rem', padding: '5px 8px' }}
              value={activeUser}
              onChange={e => handleUserChange(e.target.value)}
            >
              {ACTIVE_ROLES.map(r => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="main-wrapper">
        {/* Sticky Top Header with Global Filters */}
        <header className="top-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menú"
            >
              <Menu size={18} />
            </button>
            <div className="header-title-zone">
              <h1>{config.empresa_nombre} · Planificación Comercial & IA</h1>
              <p style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span>Rubro: <strong>{config.sector || 'Comercial'}</strong></span>
                <button
                  type="button"
                  onClick={() => handleNavigate('rubros')}
                  style={{
                    background: 'rgba(6,182,212,0.16)', border: '1px solid rgba(6,182,212,0.4)',
                    color: '#38bdf8', borderRadius: '12px', padding: '1px 8px', fontSize: '0.7rem',
                    fontWeight: 700, cursor: 'pointer'
                  }}
                  title="Cambiar a cualquier otro rubro o negocio"
                >
                  Cambiar rubro
                </button>
                <span>| Gestión 2026-2027 (Abril – Marzo)</span>
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {/* Global Filters Bar */}
            <div className="global-filters">
              <div className="filter-group">
                <label>Regional:</label>
                <select
                  className="custom-select"
                  value={selectedRegional}
                  onChange={e => setSelectedRegional(e.target.value)}
                >
                  <option value="">Nacional (Todas)</option>
                  {regionalesDisponibles.map(r => (
                    <option key={r.id} value={r.id}>{r.nombre}</option>
                  ))}
                </select>
              </div>

              <div className="filter-group">
                <label>Línea:</label>
                <select
                  className="custom-select"
                  value={selectedLinea}
                  onChange={e => setSelectedLinea(e.target.value)}
                >
                  <option value="">Todas las Líneas</option>
                  {lineasDisponibles.map((l, i) => (
                    <option key={i} value={l}>{l}</option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '8px 12px', fontSize: '0.82rem' }}
              onClick={() => setGuiaOpen(true)}
              title="Aprende a usar el sistema en 4 pasos sencillos"
            >
              <HelpCircle size={16} color="var(--accent-cyan)" /> Guía Fácil
            </button>

            <button className="copilot-trigger-btn" onClick={() => openCopilotWith('')}>
              <Sparkles size={16} />
              <span>Copilot IA</span>
            </button>
          </div>
        </header>

        {/* View Routing */}
        <section className="content-body">
          {activeTab === 'dashboard' && (
            <DashboardView
              regionalId={selectedRegional ? parseInt(selectedRegional) : null}
              linea={selectedLinea || null}
              onNavigate={handleNavigate}
              onAskCopilot={openCopilotWith}
            />
          )}

          {activeTab === 'rubros' && (
            <RubrosView
              onRubroChanged={handleRubroUpdated}
              onNavigate={handleNavigate}
            />
          )}

          {activeTab === 'tendencias' && (
            <TendenciasConsumoIAView
              regionalId={selectedRegional ? parseInt(selectedRegional) : null}
              linea={selectedLinea || null}
              onNavigate={handleNavigate}
              onAskCopilot={openCopilotWith}
            />
          )}

          {activeTab === 'explicacion' && (
            <ExplicacionCalculoView
              regionalId={selectedRegional ? parseInt(selectedRegional) : null}
              linea={selectedLinea || null}
              onNavigate={handleNavigate}
              onAskCopilot={openCopilotWith}
            />
          )}

          {activeTab === 'proyeccion' && (
            <ProyeccionComercialView
              onNavigate={handleNavigate}
              onAskCopilot={openCopilotWith}
            />
          )}

          {activeTab === 'productos' && (
            <ProductosView onNavigate={handleNavigate} onAskCopilot={openCopilotWith} />
          )}

          {activeTab === 'historico' && (
            <HistoricoVentasView
              regionalId={selectedRegional ? parseInt(selectedRegional) : null}
              onNavigate={handleNavigate}
              onAskCopilot={openCopilotWith}
            />
          )}

          {activeTab === 'presupuesto' && (
            <PresupuestoView
              regionalId={selectedRegional ? parseInt(selectedRegional) : null}
              linea={selectedLinea || null}
              onNavigate={handleNavigate}
              onAskCopilot={openCopilotWith}
            />
          )}

          {activeTab === 'orden_item' && (
            <OrdenItemView onNavigate={handleNavigate} onAskCopilot={openCopilotWith} />
          )}

          {activeTab === 'forecast' && (
            <ForecastSolverView
              regionalId={selectedRegional ? parseInt(selectedRegional) : null}
              onNavigate={handleNavigate}
              onAskCopilot={openCopilotWith}
            />
          )}

          {activeTab === 'mercado' && (
            <MercadoCupView onNavigate={handleNavigate} onAskCopilot={openCopilotWith} />
          )}

          {activeTab === 'precios' && (
            <PreciosView onNavigate={handleNavigate} onAskCopilot={openCopilotWith} />
          )}

          {activeTab === 'data_master' && (
            <DataMasterView />
          )}

          {activeTab === 'configuracion' && (
            <ConfiguracionView onConfigSaved={handleRubroUpdated} />
          )}

          {activeTab === 'auditoria' && (
            <AuditoriaView />
          )}
        </section>
      </main>

      {/* AI Copilot Modal Drawer */}
      <CopilotModal
        isOpen={copilotOpen}
        onClose={() => { setCopilotOpen(false); setCopilotInitialQuery(''); }}
        initialQuery={copilotInitialQuery}
        context={copilotContext}
        onNavigate={handleNavigate}
      />

      {/* Easy Guide Modal */}
      <GuiaFacilModal
        isOpen={guiaOpen}
        onClose={() => setGuiaOpen(false)}
        onNavigate={handleNavigate}
        onOpenCopilot={() => openCopilotWith('')}
      />
    </div>
  );
}
