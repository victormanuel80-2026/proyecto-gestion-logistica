import React from 'react';
import { HelpCircle, Briefcase, Calculator, Sparkles, FileSpreadsheet, ArrowRight } from 'lucide-react';

export default function GuiaFacilModal({ isOpen, onClose, onNavigate, onOpenCopilot }) {
  if (!isOpen) return null;

  const pasos = [
    {
      num: '1',
      title: 'Subir o revisar tus ventas pasadas',
      desc: 'En "Ventas Históricas y Excel" subes tu planilla o registras tus ventas. De aquí salen todos los cálculos automáticos.',
      tab: 'historico',
      icon: FileSpreadsheet,
      color: '#38bdf8',
    },
    {
      num: '2',
      title: 'Hacer la Proyección (Cantidades × Precio Unitario)',
      desc: 'En "Proyección Gerencia → Directorio", escribes o aceptas las cantidades sugeridas por la IA, el Gerente Comercial designa el precio unitario y el Directorio lo aprueba.',
      tab: 'proyeccion',
      icon: Briefcase,
      color: '#34d399',
    },
    {
      num: '3',
      title: 'Ver cómo se sacó cada número paso a paso',
      desc: 'En "¿Cómo se Calcula? (Paso a Paso)" o haciendo clic en "Cómo se sacó" en cualquier pantalla ves las fórmulas y sumas con tus números reales.',
      tab: 'explicacion',
      icon: Calculator,
      color: '#a78bfa',
    },
    {
      num: '4',
      title: 'Pedir sugerencias a la IA en cualquier dato',
      desc: 'En cada pantalla verás recuadros violeta de "Sugerencia de la IA" para aplicar precios, cantidades o metas con 1 clic, o puedes abrir el Copilot IA.',
      action: 'copilot',
      icon: Sparkles,
      color: '#f59e0b',
    },
  ];

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '760px' }}>
        <div className="modal-header">
          <div className="card-title">
            <HelpCircle size={20} color="var(--accent-cyan)" />
            Guía Rápida: Cómo Usar el Sistema en 4 Pasos Sencillos
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '1.2rem', cursor: 'pointer' }}>✕</button>
        </div>

        <div className="modal-body">
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            Este sistema fue diseñado para que cualquier persona (Gerencia, Directorio, Ventas o Administración) pueda proyectar ventas, aprobar presupuestos y entender de dónde sale cada dato sin usar fórmulas complejas de Excel.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '14px' }}>
            {pasos.map(p => {
              const Icon = p.icon;
              return (
                <div key={p.num} className="step-card" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <div className="step-header">
                      <div className="step-number-badge">{p.num}</div>
                      <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Icon size={16} color={p.color} /> {p.title}
                      </div>
                    </div>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '10px', lineHeight: 1.5 }}>
                      {p.desc}
                    </p>
                  </div>

                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ alignSelf: 'flex-start', marginTop: '6px', fontSize: '0.76rem', color: p.color, borderColor: `${p.color}44` }}
                    onClick={() => {
                      onClose();
                      if (p.action === 'copilot') {
                        onOpenCopilot?.();
                      } else if (p.tab) {
                        onNavigate?.(p.tab);
                      }
                    }}
                  >
                    Ir ahora <ArrowRight size={14} />
                  </button>
                </div>
              );
            })}
          </div>

          <div style={{ background: 'rgba(2, 132, 199, 0.1)', borderRadius: '10px', padding: '12px 16px', fontSize: '0.8rem', color: '#bae6fd' }}>
            <strong>Tip rápido:</strong> En la barra lateral izquierda puedes cambiar tu <strong>Rol Activo</strong> (por ejemplo <em>Gerente Comercial</em> o <em>Directorio</em>) para probar el flujo completo de designación y aprobación.
          </div>
        </div>
      </div>
    </div>
  );
}
