import json
import math
import numpy as np
from typing import Dict, Any, List, Optional
from database import get_db
from forecasting import run_all_models_and_select_best, calculate_metrics


MESES_FISCALES = [
    "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre",
    "Octubre", "Noviembre", "Diciembre", "Enero", "Febrero", "Marzo"
]
FUTURE_LABELS = [
    "2026-Abr", "2026-May", "2026-Jun", "2026-Jul", "2026-Ago", "2026-Sep",
    "2026-Oct", "2026-Nov", "2026-Dic", "2027-Ene", "2027-Feb", "2027-Mar"
]


def _trace_model_details(arr: np.ndarray, labels: List[str], model_info: Dict[str, Any]) -> Dict[str, Any]:
    """Genera trazabilidad matemática paso a paso con números reales según el modelo elegido."""
    name = model_info["name"]
    params = model_info.get("params") or {}
    fitted = model_info["fitted"]
    future = model_info["forecast"]
    n = len(arr)

    steps: List[Dict[str, Any]] = []
    future_formulas: List[Dict[str, Any]] = []

    if "Naive" in name:
        steps.append({
            "titulo": "Regla del Modelo Naive (Último Valor)",
            "en_palabras_simples": "Cada mes se pronostica usando exactamente la venta del mes inmediato anterior.",
            "formula": "Pronóstico(t) = Venta Real(t - 1)",
            "calculo_con_datos": f"El último mes real registrado ({labels[-1]}) fue {arr[-1]:,.0f} unidades. Por lo tanto, los próximos 12 meses proyectan {arr[-1]:,.0f} unidades cada mes.",
        })
        for idx, fv in enumerate(future):
            future_formulas.append({
                "mes": FUTURE_LABELS[idx],
                "formula_sustituida": f"Último real ({labels[-1]}) = {arr[-1]:,.0f}",
                "resultado": fv,
            })

    elif "SMA" in name:
        w = 6 if "6M" in name else 3
        last_chunk = arr[-w:]
        suma = float(np.sum(last_chunk))
        prom = suma / w
        chunk_txt = " + ".join(f"{x:,.0f}" for x in last_chunk)
        steps.append({
            "titulo": f"Promedio Móvil Simple de {w} Meses (SMA {w})",
            "en_palabras_simples": f"Suma las ventas de los últimos {w} meses reales y las divide entre {w} para suavizar picos.",
            "formula": f"Pronóstico = (Suma de los últimos {w} meses) ÷ {w}",
            "calculo_con_datos": f"({chunk_txt}) ÷ {w} = {suma:,.0f} ÷ {w} = {prom:,.2f} unidades",
        })
        for idx, fv in enumerate(future):
            future_formulas.append({
                "mes": FUTURE_LABELS[idx],
                "formula_sustituida": f"{suma:,.0f} ÷ {w}",
                "resultado": fv,
            })

    elif "WMA" in name:
        w = 3
        weights = np.arange(1, w + 1)
        last_chunk = arr[-w:]
        terms = [f"({int(wt)} × {val:,.0f})" for wt, val in zip(weights, last_chunk)]
        num = float(np.sum(last_chunk * weights))
        den = int(np.sum(weights))
        res = num / den
        steps.append({
            "titulo": "Promedio Móvil Ponderado de 3 Meses (WMA)",
            "en_palabras_simples": "Da más peso al mes más reciente (×3), peso medio al penúltimo (×2) y menor al antepenúltimo (×1).",
            "formula": "Pronóstico = (1×Mes₋₃ + 2×Mes₋₂ + 3×Mes₋₁) ÷ (1 + 2 + 3)",
            "calculo_con_datos": f"({' + '.join(terms)}) ÷ {den} = {num:,.0f} ÷ {den} = {res:,.2f} unidades",
        })
        for idx, fv in enumerate(future):
            future_formulas.append({
                "mes": FUTURE_LABELS[idx],
                "formula_sustituida": f"{num:,.0f} ÷ {den}",
                "resultado": fv,
            })

    elif "SES" in name:
        alpha = float(params.get("alpha") or 0.35)
        level = float(arr[0])
        iter_rows = []
        for t in range(1, n):
            prev_l = level
            level = alpha * float(arr[t]) + (1 - alpha) * prev_l
            if t >= max(1, n - 4):
                iter_rows.append(
                    f"{labels[t]}: {alpha}×{arr[t]:,.0f} + {1-alpha:.2f}×{prev_l:,.1f} = {level:,.2f}"
                )
        steps.append({
            "titulo": f"Suavización Exponencial Simple (SES, α = {alpha})",
            "en_palabras_simples": f"Combina el dato real nuevo (peso {alpha*100:.0f}%) con el nivel acumulado anterior (peso {(1-alpha)*100:.0f}%).",
            "formula": "Nivel(t) = α × Real(t) + (1 − α) × Nivel(t − 1)",
            "calculo_con_datos": "Últimas actualizaciones:\n• " + "\n• ".join(iter_rows) + f"\nNivel final Lₙ = {level:,.2f} unidades.",
        })
        for idx, fv in enumerate(future):
            future_formulas.append({
                "mes": FUTURE_LABELS[idx],
                "formula_sustituida": f"Nivel final Lₙ = {level:,.2f}",
                "resultado": fv,
            })

    elif "Holt Lineal" in name:
        alpha = float(params.get("alpha") or 0.38)
        beta = float(params.get("beta") or 0.15)
        level = float(arr[0])
        trend = float(arr[1] - arr[0]) if n > 1 else 0.0
        iter_rows = []
        for t in range(1, n):
            prev_l = level
            prev_t = trend
            level = alpha * float(arr[t]) + (1 - alpha) * (prev_l + prev_t)
            trend = beta * (level - prev_l) + (1 - beta) * prev_t
            if t >= max(1, n - 4):
                iter_rows.append(
                    f"{labels[t]}: Real={arr[t]:,.0f} → Nivel={level:,.1f}, Tendencia={trend:+.2f}"
                )
        steps.append({
            "titulo": f"Holt Lineal con Tendencia (α = {alpha}, β = {beta})",
            "en_palabras_simples": "Calcula dos componentes mes a mes: el Nivel base de ventas y la Tendencia (si las ventas suben o bajan cada mes).",
            "formula": "Nivel(t) = α×Real(t) + (1−α)×(Nivel(t−1)+Tend(t−1)) | Tend(t) = β×(Nivel(t)−Nivel(t−1)) + (1−β)×Tend(t−1)",
            "calculo_con_datos": (
                f"Inicio: Nivel₀ = {arr[0]:,.0f}, Tendencia₀ = {arr[1] - arr[0]:+,.1f}.\n"
                f"Últimos meses:\n• " + "\n• ".join(iter_rows) +
                f"\nValores finales para proyectar: Nivel Final = {level:,.2f}, Tendencia Final = {trend:+.2f} unid/mes."
            ),
        })
        for idx, fv in enumerate(future):
            m = idx + 1
            future_formulas.append({
                "mes": FUTURE_LABELS[idx],
                "formula_sustituida": f"{level:,.2f} + ({m} × {trend:+.2f})",
                "resultado": fv,
            })

    else:
        # Holt-Winters (Aditivo o Multiplicativo)
        alpha = float(params.get("alpha") or 0.30)
        beta = float(params.get("beta") or 0.10)
        gamma = float(params.get("phi") or 0.20)
        mode = "multiplicative" if "Multiplicativo" in name else "additive"
        sp = 12
        if n < sp * 2:
            return _trace_model_details(arr, labels, {**model_info, "name": "Holt Lineal (Tendencia)"})

        seasonals = np.ones(sp)
        if mode == "multiplicative":
            for i in range(sp):
                vals = [arr[i + j * sp] for j in range(n // sp)]
                seasonals[i] = np.mean(vals) / (np.mean(arr) + 1e-6)
        else:
            for i in range(sp):
                vals = [arr[i + j * sp] for j in range(n // sp)]
                seasonals[i] = np.mean(vals) - np.mean(arr)

        level = float(np.mean(arr[:sp]))
        trend = float((np.mean(arr[sp:2 * sp]) - np.mean(arr[:sp])) / sp)

        for t in range(n):
            s_idx = t % sp
            if mode == "multiplicative":
                prev_l = level
                level = alpha * (arr[t] / (seasonals[s_idx] + 1e-6)) + (1 - alpha) * (prev_l + trend)
                trend = beta * (level - prev_l) + (1 - beta) * trend
                seasonals[s_idx] = gamma * (arr[t] / (level + 1e-6)) + (1 - gamma) * seasonals[s_idx]
            else:
                prev_l = level
                level = alpha * (arr[t] - seasonals[s_idx]) + (1 - alpha) * (prev_l + trend)
                trend = beta * (level - prev_l) + (1 - beta) * trend
                seasonals[s_idx] = gamma * (arr[t] - level) + (1 - gamma) * seasonals[s_idx]

        est_desc = "multiplicativo (factor estacional × nivel)" if mode == "multiplicative" else "aditivo (nivel + ajuste estacional)"
        steps.append({
            "titulo": f"{name} (α={alpha}, β={beta}, γ={gamma})",
            "en_palabras_simples": f"Separa tus ventas en 3 partes: Nivel base, Tendencia mensual y Estacionalidad de 12 meses (meses altos y bajos del año), usando ajuste {est_desc}.",
            "formula": (
                "Proyección(m) = (Nivel + m × Tendencia) × Factor_Estacional(mes)"
                if mode == "multiplicative"
                else "Proyección(m) = Nivel + m × Tendencia + Ajuste_Estacional(mes)"
            ),
            "calculo_con_datos": (
                f"1) Nivel base inicial (promedio Año 1): {np.mean(arr[:sp]):,.2f} unid.\n"
                f"2) Tendencia inicial: {(np.mean(arr[sp:2*sp]) - np.mean(arr[:sp])) / sp:+.2f} unid/mes.\n"
                f"3) Tras recorrer los {n} meses reales, los valores finales calibrados son:\n"
                f"   • Nivel Final = {level:,.2f} unid.\n"
                f"   • Tendencia Final = {trend:+.2f} unid/mes.\n"
                f"   • Factores estacionales por mes: " +
                ", ".join(f"M{i+1}={seasonals[i]:.3f}" if mode == "multiplicative" else f"M{i+1}={seasonals[i]:+.1f}" for i in range(12))
            ),
        })
        for idx, fv in enumerate(future):
            m = idx + 1
            s_idx = (n + m - 1) % sp
            s_val = seasonals[s_idx]
            if mode == "multiplicative":
                f_str = f"({level:,.2f} + {m} × {trend:+.2f}) × {s_val:.3f}"
            else:
                f_str = f"{level:,.2f} + ({m} × {trend:+.2f}) + ({s_val:+.2f})"
            future_formulas.append({
                "mes": FUTURE_LABELS[idx],
                "formula_sustituida": f_str,
                "resultado": fv,
            })

    return {
        "steps": steps,
        "future_formulas": future_formulas,
    }


def explain_forecast(product_id: int, regional_id: Optional[int] = None, model_name: Optional[str] = None) -> Dict[str, Any]:
    conn = get_db()
    cursor = conn.cursor()

    prod = cursor.execute("SELECT * FROM productos WHERE id = ?", (product_id,)).fetchone()
    if not prod:
        conn.close()
        return {"error": "Producto no encontrado."}

    where_reg = "AND regional_id = ?" if regional_id else ""
    params = [product_id] + ([regional_id] if regional_id else [])

    raw_count = cursor.execute(
        f"SELECT COUNT(*) FROM historico_ventas WHERE producto_id = ? {where_reg}", params
    ).fetchone()[0]

    rows = cursor.execute(
        f"""
        SELECT anio, mes, SUM(cantidad) as total_qty, SUM(importe) as total_imp
        FROM historico_ventas
        WHERE producto_id = ? {where_reg}
        GROUP BY anio, mes
        ORDER BY anio ASC, mes ASC
        """,
        params,
    ).fetchall()
    conn.close()

    if not rows:
        base_m = 1200 if prod["core"] else 600
        anual_base = base_m * 12
        return {
            "tipo": "forecast",
            "producto": dict(prod),
            "modelo_explicado": "Estimación Base Inicial (Producto Nuevo)",
            "es_mejor_modelo": True,
            "modelos_disponibles": [{"name": "Estimación Base Inicial", "mape": 0.0, "precision": 100.0, "is_best": True}],
            "pasos": [
                {
                    "numero": 1,
                    "titulo": "Verificación de Ventas Históricas",
                    "en_palabras_simples": f"El producto '{prod['nombre']}' es nuevo o aún no tiene ventas pasadas registradas en esta regional.",
                    "formula": "Base Mensual Inicial = 1,200 unid. (Estratégico) o 600 unid. (Estándar)",
                    "calculo_con_datos": f"Se asigna cuota base inicial de {base_m:,} unidades/mes × 12 meses = {anual_base:,} unidades anuales.",
                },
                {
                    "numero": 2,
                    "titulo": "Valorización con Precio Base de Catálogo",
                    "en_palabras_simples": "Multiplica las unidades base por el precio actual registrado en catálogo.",
                    "formula": "Valor Anual Base = Unidades Anuales × Precio Base",
                    "calculo_con_datos": f"{anual_base:,} unid. × {prod['precio_base']:.2f} = {anual_base * prod['precio_base']:,.2f}.",
                },
            ],
            "proyeccion_mensual_detallada": [
                {"mes": FUTURE_LABELS[i], "formula_sustituida": f"Cuota base mensual = {base_m:,}", "resultado": base_m}
                for i in range(12)
            ],
            "tabla_errores_historicos": [],
            "resumen_final": {"total_12m_unidades": anual_base, "mad": 0, "rmse": 0, "mape": 0, "precision": 100},
        }

    series = [float(r["total_qty"]) for r in rows]
    labels = [f"{r['anio']}-M{r['mes']:02d}" for r in rows]
    arr = np.array(series, dtype=float)

    fc = run_all_models_and_select_best(series, forecast_horizon=12)
    selected_model = None
    if model_name:
        selected_model = next((m for m in fc["models"] if m["name"] == model_name), None)
    if not selected_model:
        selected_model = next((m for m in fc["models"] if m["is_best"]), fc["models"][0])

    trace = _trace_model_details(arr, labels, selected_model)

    # Error breakdown table point-by-point
    fitted = selected_model["fitted"]
    error_table = []
    sum_abs = 0.0
    sum_sq = 0.0
    sum_pct = 0.0
    valid_n = 0

    for idx in range(len(series)):
        act = series[idx]
        pred = fitted[idx]
        err = act - pred
        abs_e = abs(err)
        sq_e = err ** 2
        pct_e = (abs_e / act * 100.0) if act > 0 else 0.0
        if act > 0:
            sum_abs += abs_e
            sum_sq += sq_e
            sum_pct += pct_e
            valid_n += 1
        error_table.append({
            "periodo": labels[idx],
            "real": round(act, 2),
            "predicho": round(pred, 2),
            "error": round(err, 2),
            "error_abs": round(abs_e, 2),
            "error_cuad": round(sq_e, 2),
            "error_pct": round(pct_e, 2),
        })

    n_denom = valid_n or 1
    mad_calc = round(sum_abs / n_denom, 2)
    rmse_calc = round(math.sqrt(sum_sq / n_denom), 2)
    mape_calc = round(min(sum_pct / n_denom, 100.0), 2)
    precision_calc = round(max(0.0, 100.0 - mape_calc), 2)
    total_proyectado_12m = round(sum(selected_model["forecast"]), 2)

    return {
        "tipo": "forecast",
        "producto": dict(prod),
        "modelo_explicado": selected_model["name"],
        "es_mejor_modelo": selected_model["is_best"],
        "modelos_disponibles": [
            {"name": m["name"], "mape": m["mape"], "precision": m["precision"], "is_best": m["is_best"]}
            for m in fc["models"]
        ],
        "pasos": [
            {
                "numero": 1,
                "titulo": "Recopilación de Datos Históricos Reales",
                "en_palabras_simples": f"El sistema buscó todas las facturas/ventas guardadas de '{prod['nombre']}' en la base de datos y las agrupó mes por mes.",
                "formula": "Venta_Mes = Suma de todas las cantidades vendidas en ese Año y Mes",
                "calculo_con_datos": (
                    f"Se agruparon {raw_count} registros de ventas en {len(rows)} meses (desde {labels[0]} hasta {labels[-1]}). "
                    f"Suma total histórica: {sum(series):,.0f} unidades | Promedio mensual: {sum(series)/len(series):,.1f} unidades."
                ),
            },
            {
                "numero": 2,
                "titulo": trace["steps"][0]["titulo"],
                "en_palabras_simples": trace["steps"][0]["en_palabras_simples"],
                "formula": trace["steps"][0]["formula"],
                "calculo_con_datos": trace["steps"][0]["calculo_con_datos"],
            },
            {
                "numero": 3,
                "titulo": "Cálculo Paso a Paso de Errores (MAD, RMSE, MAPE y Precisión)",
                "en_palabras_simples": "Para saber qué tan confiable es el modelo, compara lo que habría predicho en el pasado contra lo que realmente se vendió cada mes.",
                "formula": "MAD = Suma(|Error|) ÷ N  |  RMSE = √(Suma(Error²) ÷ N)  |  MAPE = Suma(%Error) ÷ N  |  Precisión = 100% − MAPE",
                "calculo_con_datos": (
                    f"Sobre N = {n_denom} meses válidos:\n"
                    f"• MAD = {sum_abs:,.2f} ÷ {n_denom} = {mad_calc} unidades de desvío promedio.\n"
                    f"• RMSE = √({sum_sq:,.2f} ÷ {n_denom}) = {rmse_calc} unidades.\n"
                    f"• MAPE = {sum_pct:,.2f}% ÷ {n_denom} = {mape_calc}% de error porcentual promedio.\n"
                    f"• Precisión = 100% − {mape_calc}% = {precision_calc}%."
                ),
            },
            {
                "numero": 4,
                "titulo": "Resultado Final Proyectado (Próximos 12 Meses)",
                "en_palabras_simples": "Sumando la proyección de los 12 meses futuros (Abril 2026 a Marzo 2027) obtenemos la demanda anual sugerida.",
                "formula": "Proyección Anual = Mes 1 + Mes 2 + ... + Mes 12",
                "calculo_con_datos": f"Suma de los 12 meses proyectados = {total_proyectado_12m:,.0f} unidades.",
            },
        ],
        "proyeccion_mensual_detallada": trace["future_formulas"],
        "tabla_errores_historicos": error_table,
        "resumen_final": {
            "total_12m_unidades": total_proyectado_12m,
            "mad": mad_calc,
            "rmse": rmse_calc,
            "mape": mape_calc,
            "precision": precision_calc,
        },
    }


def explain_dashboard(gestion_id: int = 1, regional_id: Optional[int] = None, linea: Optional[str] = None) -> Dict[str, Any]:
    conn = get_db()
    cursor = conn.cursor()

    def esc_id(tipo):
        r = cursor.execute(
            "SELECT id FROM presupuesto_escenarios WHERE gestion_id = ? AND tipo_escenario = ? ORDER BY aprobado DESC, id ASC LIMIT 1",
            (gestion_id, tipo),
        ).fetchone()
        return r[0] if r else -1

    e_of = esc_id("OFICIAL")
    e_pr = esc_id("PROYECTADO")
    e_re = esc_id("REAL")

    where_reg_pi = f"AND pi.regional_id = {int(regional_id)}" if regional_id else ""
    linea_sql = linea.replace("'", "''") if linea else None
    where_lin_pi = f"AND p.linea = '{linea_sql}'" if linea else ""

    desglose_prods = cursor.execute(f"""
        SELECT p.codigo, p.nombre,
               COALESCE(SUM(pi.cantidad), 0) as unidades,
               ROUND(COALESCE(AVG(pi.precio), p.precio_base), 2) as precio_prom,
               COALESCE(SUM(pi.valorizacion), 0) as valorizacion
        FROM presupuesto_items pi
        JOIN productos p ON pi.producto_id = p.id
        WHERE pi.escenario_id = {e_of} {where_reg_pi} {where_lin_pi}
        GROUP BY p.id
        ORDER BY valorizacion DESC
    """).fetchall()

    tot_of = sum(r["valorizacion"] for r in desglose_prods)
    tot_of_qty = sum(r["unidades"] for r in desglose_prods)

    row_m6 = cursor.execute(f"""
        SELECT
            COALESCE(SUM(CASE WHEN pi.escenario_id = {e_of} AND pi.mes_fiscal <= 6 THEN pi.valorizacion ELSE 0 END), 0) as meta_m6,
            COALESCE(SUM(CASE WHEN pi.escenario_id = {e_re} AND pi.mes_fiscal <= 6 THEN pi.valorizacion ELSE 0 END), 0) as real_m6,
            COALESCE(SUM(CASE WHEN pi.escenario_id = {e_pr} THEN pi.valorizacion ELSE 0 END), 0) as forecast_tot
        FROM presupuesto_items pi
        JOIN productos p ON pi.producto_id = p.id
        WHERE 1=1 {where_reg_pi} {where_lin_pi}
    """).fetchone()

    meta_m6 = float(row_m6["meta_m6"] or 0)
    real_m6 = float(row_m6["real_m6"] or 0)
    forecast_tot = float(row_m6["forecast_tot"] or 0)
    cump_pct = round((real_m6 / meta_m6 * 100.0), 1) if meta_m6 > 0 else 0.0

    where_reg_hv = f"AND hv.regional_id = {int(regional_id)}" if regional_id else ""
    where_lin_hv = f"AND p.linea = '{linea_sql}'" if linea else ""
    hist_2025 = cursor.execute(f"""
        SELECT COALESCE(SUM(hv.importe), 0) as tot_imp, COALESCE(SUM(hv.cantidad), 0) as tot_qty
        FROM historico_ventas hv
        JOIN productos p ON hv.producto_id = p.id
        WHERE hv.anio = 2025 {where_reg_hv} {where_lin_hv}
    """).fetchone()
    h25_imp = float(hist_2025["tot_imp"] or 0)
    crec_pct = round(((tot_of - h25_imp) / h25_imp * 100.0), 1) if h25_imp > 0 else 0.0

    conn.close()

    return {
        "tipo": "dashboard",
        "pasos": [
            {
                "numero": 1,
                "titulo": "KPI 1 · Presupuesto Oficial (Abril - Marzo)",
                "en_palabras_simples": "Multiplica la cantidad presupuestada de cada producto por su precio en cada mes y suma todos los resultados.",
                "formula": "Presupuesto Oficial = Suma de (Cantidad × Precio) de los 12 meses del Escenario Oficial",
                "calculo_con_datos": f"Sumando los {len(desglose_prods)} productos ({tot_of_qty:,.0f} unidades totales) = Bs. {tot_of:,.2f}.",
            },
            {
                "numero": 2,
                "titulo": "KPI 2 · Venta Real Ejecutada (M01–M06) y % Cumplimiento",
                "en_palabras_simples": "Compara lo vendido realmente de Abril a Septiembre (primeros 6 meses) frente a lo que estaba presupuestado para esos mismos 6 meses.",
                "formula": "Cumplimiento % = (Venta Real M1–M6 ÷ Presupuesto Oficial M1–M6) × 100",
                "calculo_con_datos": f"(Bs. {real_m6:,.2f} ÷ Bs. {meta_m6:,.2f}) × 100 = {cump_pct}%.",
            },
            {
                "numero": 3,
                "titulo": "KPI 3 · Forecast Proyectado IA",
                "en_palabras_simples": "Suma las ventas proyectadas por el motor de Inteligencia Artificial (Escenario PROYECTADO) para los 12 meses.",
                "formula": "Forecast IA = Suma de (Cantidad Proyectada IA × Precio) de los 12 meses",
                "calculo_con_datos": f"Total proyectado por el escenario IA = Bs. {forecast_tot:,.2f}.",
            },
            {
                "numero": 4,
                "titulo": "KPI 4 · Crecimiento Proyectado YoY (vs Año Anterior 2025)",
                "en_palabras_simples": "Mide cuánto % crece o baja el Presupuesto Oficial comparado con lo vendido realmente en todo el año 2025.",
                "formula": "Crecimiento % = ((Presupuesto Oficial − Ventas Reales 2025) ÷ Ventas Reales 2025) × 100",
                "calculo_con_datos": f"((Bs. {tot_of:,.2f} − Bs. {h25_imp:,.2f}) ÷ Bs. {h25_imp:,.2f}) × 100 = {'+' if crec_pct >= 0 else ''}{crec_pct}%.",
            },
        ],
        "desglose_productos": [dict(r) for r in desglose_prods],
        "totales": {
            "presupuesto_oficial": round(tot_of, 2),
            "unidades_oficial": round(tot_of_qty, 0),
            "real_m6": round(real_m6, 2),
            "meta_m6": round(meta_m6, 2),
            "cumplimiento_pct": cump_pct,
            "forecast_total": round(forecast_tot, 2),
            "historico_2025": round(h25_imp, 2),
            "crecimiento_yoy_pct": crec_pct,
        },
    }


def explain_proyeccion(proyeccion_id: int, producto_id: Optional[int] = None) -> Dict[str, Any]:
    conn = get_db()
    cursor = conn.cursor()

    proy = cursor.execute("SELECT * FROM proyecciones_comerciales WHERE id = ?", (proyeccion_id,)).fetchone()
    if not proy:
        conn.close()
        return {"error": "Proyección comercial no encontrada."}

    if producto_id:
        row = cursor.execute("""
            SELECT pi.*, p.codigo, p.nombre, p.linea, p.costo_base, p.precio_base
            FROM proyeccion_comercial_items pi
            JOIN productos p ON pi.producto_id = p.id
            WHERE pi.proyeccion_id = ? AND pi.producto_id = ?
        """, (proyeccion_id, producto_id)).fetchone()
        if not row:
            conn.close()
            return {"error": "Producto no encontrado dentro de esta proyección."}

        hist25 = cursor.execute(
            "SELECT COALESCE(SUM(cantidad), 0) as q, COALESCE(SUM(importe), 0) as imp FROM historico_ventas WHERE producto_id = ? AND anio = 2025",
            (producto_id,),
        ).fetchone()
        conn.close()

        r = dict(row)
        qty = float(r["cantidad_proyectada"] or 0)
        prc = float(r["precio_unitario_designado"] or 0)
        monto = round(qty * prc, 2)
        costo = float(r["costo_base"] or 0)
        utilidad = round((prc - costo) * qty, 2)
        margen_pct = round(((prc - costo) / prc * 100.0), 1) if prc > 0 else 0.0
        q25 = float(hist25["q"] or 0)
        var_qty = round(((qty - q25) / q25 * 100.0), 1) if q25 > 0 else 0.0

        try:
            meses = json.loads(r["meses_json"] or "[]")
        except Exception:
            meses = []
        if not meses or len(meses) != 12:
            base_m = round(qty / 12.0)
            meses = [base_m] * 11 + [max(0, round(qty - base_m * 11))]

        meses_detalle = [
            {
                "mes": MESES_FISCALES[i],
                "cantidad": meses[i],
                "precio_unitario": prc,
                "formula": f"{meses[i]:,.0f} × Bs. {prc:.2f}",
                "subtotal": round(meses[i] * prc, 2),
            }
            for i in range(12)
        ]

        return {
            "tipo": "proyeccion_item",
            "proyeccion": dict(proy),
            "producto": r,
            "pasos": [
                {
                    "numero": 1,
                    "titulo": "Cantidad Anual Proyectada (en número de unidades)",
                    "en_palabras_simples": "Es el total de unidades que el Gerente Comercial proyecta vender en los 12 meses del año fiscal.",
                    "formula": "Cantidad Anual = Suma de las cantidades de Abril a Marzo",
                    "calculo_con_datos": (
                        f"Suma de los 12 meses: {' + '.join(str(int(round(m))) for m in meses)} = {qty:,.0f} unidades.\n"
                        + (f"(Comparado con 2025 que fue {q25:,.0f} unid.: variación de {'+' if var_qty >= 0 else ''}{var_qty}%)." if q25 > 0 else "")
                    ),
                },
                {
                    "numero": 2,
                    "titulo": "Precio Unitario Designado por el Gerente Comercial",
                    "en_palabras_simples": "Es el precio de venta por cada unidad designado por el Gerente Comercial (con opción de tomar la sugerencia IA) para someterlo al Directorio.",
                    "formula": "Precio Unitario Designado (Bs./unidad)",
                    "calculo_con_datos": f"Precio designado = Bs. {prc:.2f} por unidad (Precio catálogo actual: Bs. {r['precio_base']:.2f} | Costo base: Bs. {costo:.2f}).",
                },
                {
                    "numero": 3,
                    "titulo": "Multiplicación: Cantidad × Precio Unitario = Total Proyectado",
                    "en_palabras_simples": "Se multiplica la cantidad proyectada en número por el precio unitario designado.",
                    "formula": "Monto Total Proyectado = Cantidad Proyectada × Precio Unitario Designado",
                    "calculo_con_datos": f"{qty:,.0f} unidades × Bs. {prc:.2f} = Bs. {monto:,.2f}.",
                },
                {
                    "numero": 4,
                    "titulo": "Cálculo de Margen y Utilidad Bruta Esperada",
                    "en_palabras_simples": "Restando el costo de cada unidad al precio unitario sabemos cuánto dinero libre deja el producto para la empresa.",
                    "formula": "Margen % = ((Precio − Costo) ÷ Precio) × 100  |  Utilidad Bruta = (Precio − Costo) × Cantidad",
                    "calculo_con_datos": f"Margen = ((Bs. {prc:.2f} − Bs. {costo:.2f}) ÷ Bs. {prc:.2f}) × 100 = {margen_pct}%  |  Utilidad Bruta = Bs. {utilidad:,.2f}.",
                },
            ],
            "meses_detalle": meses_detalle,
            "resumen": {
                "cantidad": qty,
                "precio_unitario": prc,
                "monto_total": monto,
                "utilidad_bruta": utilidad,
                "margen_pct": margen_pct,
            },
        }
    else:
        rows = cursor.execute("""
            SELECT pi.*, p.codigo, p.nombre, p.costo_base
            FROM proyeccion_comercial_items pi
            JOIN productos p ON pi.producto_id = p.id
            WHERE pi.proyeccion_id = ?
            ORDER BY pi.monto_total DESC
        """, (proyeccion_id,)).fetchall()
        conn.close()
        items = [dict(r) for r in rows]
        tot_qty = sum(r["cantidad_proyectada"] for r in items)
        tot_monto = sum(r["monto_total"] for r in items)
        tot_costo = sum(r["cantidad_proyectada"] * r["costo_base"] for r in items)
        tot_util = tot_monto - tot_costo
        avg_prc = round(tot_monto / tot_qty, 2) if tot_qty > 0 else 0.0

        return {
            "tipo": "proyeccion_total",
            "proyeccion": dict(proy),
            "pasos": [
                {
                    "numero": 1,
                    "titulo": "Cálculo Individual de Cada Producto",
                    "en_palabras_simples": "Para cada producto se multiplica su Cantidad (en unidades) por el Precio Unitario designado por el Gerente Comercial.",
                    "formula": "Total Producto = Cantidad_Producto × Precio_Unitario_Designado",
                    "calculo_con_datos": f"Se calcularon {len(items)} productos. Ejemplo principal: {items[0]['nombre']} → {items[0]['cantidad_proyectada']:,.0f} × Bs. {items[0]['precio_unitario_designado']:.2f} = Bs. {items[0]['monto_total']:,.2f}." if items else "Sin ítems.",
                },
                {
                    "numero": 2,
                    "titulo": "Suma Consolidada para Revisión del Directorio",
                    "en_palabras_simples": "Se suman todas las unidades y todos los montos individuales para obtener el total general que aprueba el Directorio.",
                    "formula": "Gran Total (Bs.) = Suma de todos los Totales por Producto",
                    "calculo_con_datos": f"Total Unidades = {tot_qty:,.0f} unid. | Precio Promedio Ponderado = Bs. {avg_prc:.2f} | Gran Total = Bs. {tot_monto:,.2f} | Utilidad Bruta = Bs. {tot_util:,.2f}.",
                },
            ],
            "items": items,
        }


def explain_precio(product_id: int, new_price: float, elasticity: float = -0.5) -> Dict[str, Any]:
    conn = get_db()
    cursor = conn.cursor()
    prod = cursor.execute("SELECT * FROM productos WHERE id = ?", (product_id,)).fetchone()
    if not prod:
        conn.close()
        return {"error": "Producto no encontrado."}
    vol_row = cursor.execute(
        "SELECT COALESCE(SUM(cantidad), 0) FROM historico_ventas WHERE producto_id = ? AND anio = 2025",
        (product_id,),
    ).fetchone()
    conn.close()

    vol_base = float(vol_row[0] or 0) or 10000.0
    p0 = float(prod["precio_base"] or 1)
    p1 = float(new_price)
    pct_p = ((p1 - p0) / p0) * 100.0
    delta_q_pct = elasticity * pct_p
    vol_nuevo = round(vol_base * (1.0 + delta_q_pct / 100.0), 0)
    fact_act = round(vol_base * p0, 2)
    fact_nueva = round(vol_nuevo * p1, 2)
    impacto = round(fact_nueva - fact_act, 2)

    return {
        "tipo": "precio",
        "producto": dict(prod),
        "pasos": [
            {
                "numero": 1,
                "titulo": "Porcentaje de Cambio en el Precio",
                "en_palabras_simples": "Mide qué porcentaje sube o baja el nuevo precio respecto al precio actual.",
                "formula": "ΔPrecio % = ((Precio Nuevo − Precio Actual) ÷ Precio Actual) × 100",
                "calculo_con_datos": f"((Bs. {p1:.2f} − Bs. {p0:.2f}) ÷ Bs. {p0:.2f}) × 100 = {pct_p:+.2f}%.",
            },
            {
                "numero": 2,
                "titulo": "Efecto en la Demanda según Elasticidad",
                "en_palabras_simples": "La elasticidad indica cuánto cambia el volumen de compra cuando cambia el precio (usualmente negativo: si sube el precio, baja un poco la cantidad).",
                "formula": "ΔVolumen % = Elasticidad × ΔPrecio %",
                "calculo_con_datos": f"({elasticity}) × ({pct_p:+.2f}%) = {delta_q_pct:+.2f}% en unidades vendidas.",
            },
            {
                "numero": 3,
                "titulo": "Nuevo Volumen Proyectado (Unidades)",
                "en_palabras_simples": "Se aplica ese cambio porcentual al volumen vendido en 2025.",
                "formula": "Nuevo Volumen = Volumen Base 2025 × (1 + ΔVolumen% ÷ 100)",
                "calculo_con_datos": f"{vol_base:,.0f} unid. × (1 + ({delta_q_pct:+.2f} ÷ 100)) = {vol_nuevo:,.0f} unidades.",
            },
            {
                "numero": 4,
                "titulo": "Comparación de Facturación e Impacto Neto",
                "en_palabras_simples": "Compara cuánto dinero ingresaba antes vs cuánto ingresará con el nuevo precio y el nuevo volumen.",
                "formula": "Impacto Neto = (Nuevo Volumen × Precio Nuevo) − (Volumen Base × Precio Actual)",
                "calculo_con_datos": (
                    f"Facturación Actual: {vol_base:,.0f} × Bs. {p0:.2f} = Bs. {fact_act:,.2f}\n"
                    f"Facturación Proyectada: {vol_nuevo:,.0f} × Bs. {p1:.2f} = Bs. {fact_nueva:,.2f}\n"
                    f"Impacto Neto = {'+' if impacto >= 0 else ''}Bs. {impacto:,.2f}."
                ),
            },
        ],
    }


def explain_orden_item(cliente_id: int, producto_id: int, anual_target: float, modo: str = "estacional") -> Dict[str, Any]:
    conn = get_db()
    cursor = conn.cursor()
    cli = cursor.execute("SELECT nombre FROM clientes WHERE id = ?", (cliente_id,)).fetchone()
    prod = cursor.execute("SELECT nombre, codigo FROM productos WHERE id = ?", (producto_id,)).fetchone()

    if modo == "uniforme":
        curve = [1.0] * 12
        desc_modo = "Distribución Uniforme (todos los meses pesan igual: 1/12 = 8.33%)."
    elif modo == "historico":
        hist = {
            r[0]: r[1]
            for r in cursor.execute(
                "SELECT mes, SUM(cantidad) FROM historico_ventas WHERE cliente_id = ? AND producto_id = ? GROUP BY mes",
                (cliente_id, producto_id),
            ).fetchall()
        }
        if not hist:
            hist = {
                r[0]: r[1]
                for r in cursor.execute(
                    "SELECT mes, SUM(cantidad) FROM historico_ventas WHERE producto_id = ? GROUP BY mes",
                    (producto_id,),
                ).fetchall()
            }
        curve = [float(hist.get(((mf + 2) % 12) + 1, 0) or 0) for mf in range(1, 13)]
        if sum(curve) <= 0:
            curve = [1.0] * 12
        desc_modo = "Distribución Histórica Real (cada mes recibe peso proporcional a lo que compró históricamente en ese mes)."
    else:
        curve = [0.075, 0.082, 0.105, 0.110, 0.095, 0.085, 0.080, 0.078, 0.092, 0.088, 0.075, 0.085]
        desc_modo = "Curva Estacional del Sector (pondera picos de demanda invernal y cierre de año)."

    conn.close()
    total_w = sum(curve) or 1.0
    detalle = []
    for i in range(12):
        w = curve[i] / total_w
        qty = round(anual_target * w)
        detalle.append({
            "mes": MESES_FISCALES[i],
            "peso_pct": round(w * 100, 2),
            "formula": f"{anual_target:,.0f} × {w*100:.2f}%",
            "cantidad": qty,
        })

    return {
        "tipo": "orden_item",
        "cliente": cli["nombre"] if cli else f"Cliente #{cliente_id}",
        "producto": f"{prod['codigo']} - {prod['nombre']}" if prod else f"Producto #{producto_id}",
        "pasos": [
            {
                "numero": 1,
                "titulo": "Selección de Curva de Pesos Mensuales",
                "en_palabras_simples": desc_modo,
                "formula": "Porcentaje_Mes = Peso_Mes ÷ Suma_Total_de_Pesos × 100",
                "calculo_con_datos": f"Cuota Anual a repartir: {anual_target:,.0f} unidades en 12 meses fiscales (Abril a Marzo).",
            },
            {
                "numero": 2,
                "titulo": "Cálculo de Unidades por Cada Mes",
                "en_palabras_simples": "Multiplica la cuota anual por el porcentaje que representa cada mes.",
                "formula": "Cantidad_Mes = Redondear(Cuota_Anual × (Peso_Mes ÷ Suma_Pesos))",
                "calculo_con_datos": f"Ejemplo Abril (M01): {anual_target:,.0f} × {detalle[0]['peso_pct']}% = {detalle[0]['cantidad']:,} unidades.",
            },
        ],
        "detalle_mensual": detalle,
    }
