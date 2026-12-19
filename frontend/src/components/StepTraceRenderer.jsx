import React, { useState } from 'react';
import { Calculator, ChevronDown, ChevronUp, Sparkles, CheckCircle2 } from 'lucide-react';

export default function StepTraceRenderer({ data, moneda = 'Bs.', onAskCopilot = null }) {
  const [showErrorTable, setShowErrorTable] = useState(false);

  if (!data) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Steps Cards */}
      {data.pasos?.map((p, idx) => (
        <div key={idx} className="step-card">
          <div className="step-header">
            <div className="step-number-badge">{p.numero || idx + 1}</div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.96rem', color: '#f8fafc' }}>{p.titulo}</div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                {p.en_palabras_simples}
              </div>
            </div>
          </div>

          {p.formula && (
            <div>
              <div style={{ fontSize: '0.7rem', textTransform: 'uppercase', fontWeight: 700, color: 'var(--accent-cyan)', marginBottom: '4px' }}>
                Fórmula aplicada:
              </div>
              <div className="formula-box">{p.formula}</div>
            </div>
          )}

          {p.calculo_con_datos && (
            <div>
              <div style={{ fontSize: '0.7rem', textTransform: 'uppercase', fontWeight: 700, color: 'var(--accent-emerald)', marginBottom: '4px' }}>
                Procedimiento con tus números reales:
              </div>
              <div className="calculation-real-box">{p.calculo_con_datos}</div>
            </div>
          )}
        </div>
      ))}

      {/* Desglose mensual Forecast */}
      {data.proyeccion_mensual_detallada?.length > 0 && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <Calculator size={16} color="var(--accent-cyan)" />
              Cálculo Mes por Mes de los Próximos 12 Meses
            </div>
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--accent-emerald)' }}>
              Total 12M: {data.resumen_final?.total_12m_unidades?.toLocaleString()} unid.
            </span>
          </div>
          <div className="table-responsive">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Mes Futuro</th>
                  <th>Operación con Números Reales</th>
                  <th style={{ textAlign: 'right' }}>Resultado (Unidades)</th>
                </tr>
              </thead>
              <tbody>
                {data.proyeccion_mensual_detallada.map((row, i) => (
                  <tr key={i}>
                    <td><strong>{row.mes}</strong></td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: '#7dd3fc' }}>
                      {row.formula_sustituida}
                    </td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent-emerald)' }}>
                      {Number(row.resultado).toLocaleString()} unid.
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tabla de verificación de errores históricos */}
      {data.tabla_errores_historicos?.length > 0 && (
        <div className="card">
          <div className="card-header" style={{ cursor: 'pointer' }} onClick={() => setShowErrorTable(!showErrorTable)}>
            <div>
              <div className="card-title">
                Tabla de Verificación Mes a Mes de los Errores (MAD, RMSE, MAPE)
              </div>
              <div className="card-subtitle">
                Compara lo real contra lo predicho en los {data.tabla_errores_historicos.length} meses históricos
              </div>
            </div>
            <button type="button" className="btn btn-secondary" style={{ fontSize: '0.76rem' }}>
              {showErrorTable ? <><ChevronUp size={14} /> Ocultar tabla</> : <><ChevronDown size={14} /> Ver los {data.tabla_errores_historicos.length} meses</>}
            </button>
          </div>
          {showErrorTable && (
            <div className="table-responsive">
              <table className="modern-table" style={{ fontSize: '0.78rem' }}>
                <thead>
                  <tr>
                    <th>Periodo</th>
                    <th style={{ textAlign: 'right' }}>Real (Y)</th>
                    <th style={{ textAlign: 'right' }}>Predicho (Ŷ)</th>
                    <th style={{ textAlign: 'right' }}>Error (Y−Ŷ)</th>
                    <th style={{ textAlign: 'right' }}>|Error|</th>
                    <th style={{ textAlign: 'right' }}>Error²</th>
                    <th style={{ textAlign: 'right' }}>% Error</th>
                  </tr>
                </thead>
                <tbody>
                  {data.tabla_errores_historicos.map((r, i) => (
                    <tr key={i}>
                      <td style={{ fontFamily: 'var(--font-mono)' }}>{r.periodo}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{r.real.toLocaleString()}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{r.predicho.toLocaleString()}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{r.error}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: '#7dd3fc' }}>{r.error_abs}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{r.error_cuad.toLocaleString()}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: 'var(--accent-amber)' }}>{r.error_pct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Desglose mensual Proyección por Producto (Cantidades x Precio) */}
      {data.meses_detalle?.length > 0 && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <CheckCircle2 size={16} color="var(--accent-emerald)" />
              Detalle Mensual: Cantidad × Precio Unitario Designado
            </div>
          </div>
          <div className="table-responsive">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Mes Fiscal</th>
                  <th style={{ textAlign: 'right' }}>Cantidad (Unid.)</th>
                  <th style={{ textAlign: 'right' }}>Precio Unit.</th>
                  <th>Operación</th>
                  <th style={{ textAlign: 'right' }}>Subtotal ({moneda})</th>
                </tr>
              </thead>
              <tbody>
                {data.meses_detalle.map((m, i) => (
                  <tr key={i}>
                    <td><strong>{m.mes}</strong></td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{Number(m.cantidad).toLocaleString()}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{moneda} {Number(m.precio_unitario).toFixed(2)}</td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: '#7dd3fc' }}>{m.formula}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent-emerald)' }}>
                      {moneda} {Number(m.subtotal).toLocaleString('es-BO', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Desglose total Proyección (todos los productos) */}
      {data.items?.length > 0 && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">Suma por Producto (Cantidad × Precio Unitario Designado)</div>
          </div>
          <div className="table-responsive">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th style={{ textAlign: 'right' }}>Cantidad</th>
                  <th style={{ textAlign: 'right' }}>Precio Unit.</th>
                  <th style={{ textAlign: 'right' }}>Total ({moneda})</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((it, i) => (
                  <tr key={i}>
                    <td><strong>{it.codigo}</strong> · {it.nombre}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{Number(it.cantidad_proyectada).toLocaleString()}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{moneda} {Number(it.precio_unitario_designado).toFixed(2)}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent-cyan)' }}>
                      {moneda} {Number(it.monto_total).toLocaleString('es-BO', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Desglose Dashboard por producto */}
      {data.desglose_productos?.length > 0 && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">Detalle de los Sumandos del Presupuesto Oficial</div>
          </div>
          <div className="table-responsive">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th style={{ textAlign: 'right' }}>Unidades Totales</th>
                  <th style={{ textAlign: 'right' }}>Precio Prom.</th>
                  <th style={{ textAlign: 'right' }}>Valorización ({moneda})</th>
                </tr>
              </thead>
              <tbody>
                {data.desglose_productos.map((r, i) => (
                  <tr key={i}>
                    <td><strong>{r.codigo}</strong> · {r.nombre}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{Number(r.unidades).toLocaleString()}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{moneda} {Number(r.precio_prom).toFixed(2)}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent-emerald)' }}>
                      {moneda} {Number(r.valorizacion).toLocaleString('es-BO', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Desglose mensual Orden x Item */}
      {data.detalle_mensual?.length > 0 && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">Reparto Paso a Paso por Mes (Orden × Ítem)</div>
          </div>
          <div className="table-responsive">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Mes</th>
                  <th style={{ textAlign: 'right' }}>Peso %</th>
                  <th>Operación</th>
                  <th style={{ textAlign: 'right' }}>Unidades</th>
                </tr>
              </thead>
              <tbody>
                {data.detalle_mensual.map((d, i) => (
                  <tr key={i}>
                    <td><strong>{d.mes}</strong></td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{d.peso_pct}%</td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: '#7dd3fc' }}>{d.formula}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent-cyan)' }}>
                      {Number(d.cantidad).toLocaleString()} unid.
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {onAskCopilot && (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="btn btn-solver"
            onClick={() => onAskCopilot('Explícame con recomendaciones qué debería ajustar con base en estos cálculos')}
          >
            <Sparkles size={15} /> Pedir recomendación a la IA sobre este cálculo
          </button>
        </div>
      )}
    </div>
  );
}
