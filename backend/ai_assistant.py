import math
from typing import Dict, Any, List, Optional
from database import get_db
from forecasting import run_all_models_and_select_best


def _safe_float(val, default=0.0) -> float:
    try:
        if val is None or val == "":
            return default
        return float(val)
    except (ValueError, TypeError):
        return default


def _normalize_text(s: str) -> str:
    if not s:
        return ""
    replacements = (
        ("á", "a"), ("é", "e"), ("í", "i"), ("ó", "o"), ("ú", "u"),
        ("ü", "u"), ("ñ", "n")
    )
    out = s.lower()
    for a, b in replacements:
        out = out.replace(a, b)
    return out


def compute_product_ai_recommendation(cursor, product_id: int, regional_id: Optional[int] = None) -> Dict[str, Any]:
    """
    Calcula recomendación IA completa (cantidad proyectada 12M, desglose mensual y precio unitario óptimo)
    a partir del histórico real de ventas, AutoML, costos/márgenes y mercado CUP.
    """
    prod = cursor.execute("SELECT * FROM productos WHERE id = ?", (product_id,)).fetchone()
    if not prod:
        return {}

    prod_d = dict(prod)
    where_reg = "AND regional_id = ?" if regional_id else ""
    params = [product_id] + ([regional_id] if regional_id else [])

    rows = cursor.execute(
        f"""
        SELECT anio, mes, SUM(cantidad) as total_qty
        FROM historico_ventas
        WHERE producto_id = ? {where_reg}
        GROUP BY anio, mes
        ORDER BY anio ASC, mes ASC
        """,
        params,
    ).fetchall()

    hist_2025_row = cursor.execute(
        f"""
        SELECT COALESCE(SUM(cantidad), 0) as qty_2025,
               COALESCE(SUM(importe), 0) as imp_2025
        FROM historico_ventas
        WHERE producto_id = ? AND anio = 2025 {where_reg}
        """,
        params,
    ).fetchone()
    venta_2025_qty = float(hist_2025_row["qty_2025"] or 0)
    venta_2025_imp = float(hist_2025_row["imp_2025"] or 0)

    series = [float(r["total_qty"]) for r in rows]
    best_model_name = "Referencia Línea Base"
    precision_pct = 90.0
    meses_sugeridos: List[int] = []

    if len(series) >= 3:
        fc = run_all_models_and_select_best(series, forecast_horizon=12)
        best_m = next((m for m in fc["models"] if m["is_best"]), fc["models"][0])
        best_model_name = best_m["name"]
        precision_pct = float(best_m["precision"])
        meses_sugeridos = [max(0, int(round(x))) for x in best_m["forecast"]]
        cantidad_sugerida = sum(meses_sugeridos)
    elif venta_2025_qty > 0:
        cantidad_sugerida = int(round(venta_2025_qty * 1.08))
        base_m = int(round(cantidad_sugerida / 12.0))
        meses_sugeridos = [base_m] * 11 + [max(0, cantidad_sugerida - base_m * 11)]
        best_model_name = "Base Histórica + 8% Crecimiento"
    else:
        cantidad_sugerida = 14400 if prod_d.get("core") else 7200
        base_m = int(round(cantidad_sugerida / 12.0))
        meses_sugeridos = [base_m] * 12
        best_model_name = "Estimación Inicial Catálogo"

    # Buscar índice de evolución en mercado CUP
    cup_row = cursor.execute(
        """
        SELECT indice_evolucion, market_share_valores, marca
        FROM auditoria_mercado_cup
        WHERE LOWER(molecula) LIKE ? AND LOWER(laboratorio) LIKE '%propio%'
        ORDER BY id DESC LIMIT 1
        """,
        (f"%{(prod_d.get('molecula') or '').split()[0].lower()}%",),
    ).fetchone()
    ie_cup = float(cup_row["indice_evolucion"]) if cup_row else None
    ms_cup = float(cup_row["market_share_valores"]) if cup_row else None

    precio_base = float(prod_d.get("precio_base") or 0)
    costo_base = float(prod_d.get("costo_base") or 0)
    margen_actual = ((precio_base - costo_base) / precio_base * 100.0) if precio_base > 0 else 0.0

    objetivo_margen = 0.56 if (prod_d.get("core") or "Ética" in (prod_d.get("linea") or "") or "Cardio" in (prod_d.get("linea") or "")) else 0.48

    if precio_base <= 0:
        precio_sugerido = round(costo_base / (1.0 - objetivo_margen), 2) if costo_base > 0 else 10.0
        razon_precio = f"Calculado para lograr un margen objetivo de {round(objetivo_margen * 100)}% sobre el costo base."
    elif margen_actual < objetivo_margen * 100:
        precio_objetivo = costo_base / (1.0 - objetivo_margen)
        precio_tope = precio_base * 1.08
        precio_sugerido = round(min(precio_objetivo, precio_tope), 2)
        razon_precio = (
            f"Tu margen actual ({margen_actual:.1f}%) está por debajo del objetivo ({objetivo_margen*100:.0f}%). "
            f"Se sugiere ajustar a Bs. {precio_sugerido:.2f} (+{((precio_sugerido/precio_base)-1)*100:.1f}%)."
        )
    elif ie_cup is not None and ie_cup >= 105:
        precio_sugerido = round(precio_base * 1.035, 2)
        razon_precio = (
            f"Producto con fuerte liderazgo en mercado (IE={ie_cup}, Share={ms_cup}%). "
            f"Permite ajuste de +3.5% sin perder tracción comercial."
        )
    elif ie_cup is not None and ie_cup < 95:
        precio_sugerido = round(precio_base, 2)
        razon_precio = (
            f"Índice de evolución competitivo bajo ({ie_cup} < 100). Se recomienda mantener precio en Bs. {precio_base:.2f} para proteger volumen."
        )
    else:
        precio_sugerido = round(precio_base * 1.025, 2)
        razon_precio = f"Ajuste moderado de +2.5% por inflación manteniendo margen saludable ({margen_actual:.1f}%)."

    # Elasticidad sugerida según línea
    linea_txt = (prod_d.get("linea") or "").lower()
    if "cardio" in linea_txt or "hospital" in linea_txt:
        elasticidad_sugerida = -0.30
    elif "ética" in linea_txt or "etica" in linea_txt or "gastro" in linea_txt:
        elasticidad_sugerida = -0.45
    else:
        elasticidad_sugerida = -0.60

    monto_sugerido = round(cantidad_sugerida * precio_sugerido, 2)
    variacion_qty_pct = round(((cantidad_sugerida - venta_2025_qty) / venta_2025_qty) * 100, 1) if venta_2025_qty > 0 else 0.0

    motivo = (
        f"Modelo ganador '{best_model_name}' (precisión {precision_pct:.1f}%) proyecta {cantidad_sugerida:,} unidades"
        + (f" ({'+' if variacion_qty_pct >= 0 else ''}{variacion_qty_pct}% vs 2025)" if venta_2025_qty > 0 else "")
        + f". {razon_precio}"
    )

    return {
        "producto_id": product_id,
        "codigo": prod_d["codigo"],
        "nombre": prod_d["nombre"],
        "linea": prod_d["linea"],
        "core": bool(prod_d["core"]),
        "venta_2025_qty": round(venta_2025_qty, 0),
        "venta_2025_imp": round(venta_2025_imp, 2),
        "precio_actual": round(precio_base, 2),
        "costo_base": round(costo_base, 2),
        "margen_actual_pct": round(margen_actual, 1),
        "best_model_name": best_model_name,
        "precision_pct": round(precision_pct, 1),
        "cantidad_sugerida": cantidad_sugerida,
        "meses_sugeridos": meses_sugeridos,
        "precio_sugerido": precio_sugerido,
        "monto_sugerido": monto_sugerido,
        "elasticidad_sugerida": elasticidad_sugerida,
        "ie_cup": ie_cup,
        "ms_cup": ms_cup,
        "motivo": motivo,
        "razon_precio": razon_precio,
    }


def get_contextual_suggestions(payload: Dict[str, Any]) -> Dict[str, Any]:
    """
    Genera sugerencias IA concretas y aplicables para cualquier módulo o dato de la aplicación.
    """
    modulo = (payload.get("modulo") or "general").lower()
    product_id = payload.get("product_id")
    regional_id = payload.get("regional_id")
    cliente_id = payload.get("cliente_id")
    escenario_id = payload.get("escenario_id")
    data = payload.get("data") or {}

    conn = get_db()
    cursor = conn.cursor()

    try:
        # 1. Dashboard: 3 insights clave accionables
        if modulo == "dashboard":
            # Mejor y peor regional
            regs = cursor.execute("""
                SELECT r.nombre,
                       COALESCE(SUM(CASE WHEN pi.escenario_id = 1 AND pi.mes_fiscal <= 6 THEN pi.valorizacion ELSE 0 END), 0) as meta,
                       COALESCE(SUM(CASE WHEN pi.escenario_id = 4 AND pi.mes_fiscal <= 6 THEN pi.valorizacion ELSE 0 END), 0) as real
                FROM regionales r
                LEFT JOIN presupuesto_items pi ON r.id = pi.regional_id
                GROUP BY r.id
            """).fetchall()
            reg_eval = []
            for r in regs:
                if r["meta"] > 0:
                    reg_eval.append((r["nombre"], round(r["real"] / r["meta"] * 100, 1), r["real"], r["meta"]))
            reg_eval.sort(key=lambda x: x[1])

            proy_pend = cursor.execute(
                "SELECT COUNT(*) FROM proyecciones_comerciales WHERE estado = 'DESIGNADO_GERENCIA'"
            ).fetchone()[0]

            low_margin = cursor.execute(
                "SELECT codigo, nombre, ROUND((precio_base - costo_base)*100.0/NULLIF(precio_base,0), 1) as m FROM productos ORDER BY m ASC LIMIT 1"
            ).fetchone()

            sugerencias = []
            if reg_eval:
                peor = reg_eval[0]
                mejor = reg_eval[-1]
                sugerencias.append({
                    "id": "reg_focus",
                    "tipo": "warning" if peor[1] < 95 else "info",
                    "etiqueta": f"Foco en Regional {peor[0]} ({peor[1]}% cumplimiento)",
                    "detalle": f"Mientras {mejor[0]} lidera con {mejor[1]}%, {peor[0]} está en {peor[1]}%. Conviene revisar cuotas o promociones en {peor[0]}.",
                })
            if proy_pend > 0:
                sugerencias.append({
                    "id": "dir_pend",
                    "tipo": "opportunity",
                    "etiqueta": f"{proy_pend} proyección(es) esperando aprobación del Directorio",
                    "detalle": "El Gerente Comercial ya designó cantidades y precios unitarios. Ingresa a 'Proyección Gerencia → Directorio' para revisar y aprobar.",
                    "accion_tab": "proyeccion",
                })
            if low_margin:
                sugerencias.append({
                    "id": "margin_tip",
                    "tipo": "opportunity",
                    "etiqueta": f"Revisar margen de {low_margin['nombre']} ({low_margin['m']}%)",
                    "detalle": f"Es el producto con menor margen bruto actual. Puedes simular un ajuste de precio unitario en el Simulador de Precios.",
                    "accion_tab": "precios",
                })

            return {
                "titulo": "Sugerencias Inteligentes de la IA para Hoy",
                "resumen": "Analicé tus ventas reales, regionales, márgenes y aprobaciones pendientes para recomendarte los siguientes pasos:",
                "sugerencias": sugerencias,
                "pregunta_sugerida": "¿Qué productos tienen desvíos negativos este semestre?",
            }

        # 2. Proyección Gerencia -> Directorio (por producto o general)
        if modulo == "proyeccion":
            if product_id:
                rec = compute_product_ai_recommendation(cursor, int(product_id), regional_id)
                if not rec:
                    return {"titulo": "Sin datos", "resumen": "Producto no encontrado.", "sugerencias": []}
                return {
                    "titulo": f"Sugerencia IA para {rec['codigo']} · {rec['nombre']}",
                    "resumen": rec["motivo"],
                    "sugerencias": [
                        {
                            "id": "apply_both",
                            "tipo": "opportunity",
                            "etiqueta": f"Aplicar {rec['cantidad_sugerida']:,} unid. × Bs. {rec['precio_sugerido']:.2f} = Bs. {rec['monto_sugerido']:,.2f}",
                            "detalle": f"Basado en {rec['best_model_name']} ({rec['precision_pct']}% precisión) y análisis de margen/mercado.",
                            "valores_aplicables": {
                                "cantidad_proyectada": rec["cantidad_sugerida"],
                                "precio_unitario_designado": rec["precio_sugerido"],
                                "meses_json": rec["meses_sugeridos"],
                            },
                        }
                    ],
                    "pregunta_sugerida": f"¿Cómo se calculó el pronóstico de {rec['nombre']}?",
                }
            else:
                prods = cursor.execute("SELECT id FROM productos WHERE activo = 1 ORDER BY core DESC, id ASC").fetchall()
                recs = [compute_product_ai_recommendation(cursor, r["id"], regional_id) for r in prods]
                total_u = sum(r["cantidad_sugerida"] for r in recs if r)
                total_m = sum(r["monto_sugerido"] for r in recs if r)
                return {
                    "titulo": "Sugerencia IA Global para Cantidades y Precios Unitarios",
                    "resumen": f"La IA calculó el escenario óptimo para los {len(recs)} productos: {total_u:,} unidades totales valorizadas en Bs. {total_m:,.2f}.",
                    "sugerencias": [
                        {
                            "id": "fill_all_ai",
                            "tipo": "opportunity",
                            "etiqueta": "Llenar automáticamente toda la tabla con cantidades y precios IA",
                            "detalle": "Puedes aplicar la recomendación a todos los productos y luego el Gerente Comercial ajusta manualmente antes de enviar al Directorio.",
                            "valores_aplicables": {"items": recs},
                        }
                    ],
                    "pregunta_sugerida": "Dame un resumen de la proyección comercial y qué recomienda la IA",
                }

        # 3. Forecast & Solver
        if modulo == "forecast" and product_id:
            rec = compute_product_ai_recommendation(cursor, int(product_id), regional_id)
            rows = cursor.execute(
                "SELECT SUM(cantidad) as q FROM historico_ventas WHERE producto_id = ? GROUP BY anio, mes ORDER BY anio, mes",
                (int(product_id),),
            ).fetchall()
            vals = [float(r["q"]) for r in rows]
            n = len(vals)
            mean_v = sum(vals) / n if n else 1
            std_v = math.sqrt(sum((x - mean_v) ** 2 for x in vals) / n) if n else 0
            cv = (std_v / mean_v * 100) if mean_v > 0 else 0

            if n >= 24 and cv > 12:
                rec_model = "holt_winters"
                rec_model_label = "Holt-Winters Estacional (12M)"
                why_model = f"Tienes {n} meses de historia y una variación estacional notable (CV={cv:.1f}%), por lo que Holt-Winters captura picos y valles del año."
            elif n >= 6:
                rec_model = "holt_linear"
                rec_model_label = "Holt Lineal (Nivel + Tendencia)"
                why_model = f"Serie estable (CV={cv:.1f}%) con tendencia sostenida; Holt Lineal evita sobreajuste."
            else:
                rec_model = "ses"
                rec_model_label = "Suavización Exponencial Simple (SES)"
                why_model = "Al haber pocos datos históricos, SES es el modelo más seguro y estable."

            rec_metric = "mape" if min(vals or [1]) > 0 else "rmse"
            return {
                "titulo": f"Consejo IA para el Pronóstico de {rec.get('nombre', '')}",
                "resumen": why_model,
                "sugerencias": [
                    {
                        "id": "solver_rec",
                        "tipo": "opportunity",
                        "etiqueta": f"Usar Solver con '{rec_model_label}' y minimizar {rec_metric.upper()}",
                        "detalle": f"Proyección anual sugerida por AutoML ({rec.get('best_model_name')}): {rec.get('cantidad_sugerida', 0):,} unidades con {rec.get('precision_pct', 0)}% de precisión.",
                        "valores_aplicables": {"model_type": rec_model, "target_metric": rec_metric},
                    }
                ],
                "pregunta_sugerida": f"¿Cómo se calculó el MAPE y el pronóstico de {rec.get('nombre', '')}?",
            }

        # 4. Simulador de Precios
        if modulo == "precios" and product_id:
            rec = compute_product_ai_recommendation(cursor, int(product_id))
            if not rec:
                return {"titulo": "Sin datos", "resumen": "Producto no encontrado.", "sugerencias": []}
            vol = rec["venta_2025_qty"] or 10000
            p0 = rec["precio_actual"]
            el = rec["elasticidad_sugerida"]
            p_sug = rec["precio_sugerido"]
            pct_p = ((p_sug - p0) / p0) if p0 else 0
            dq_pct = el * pct_p * 100
            new_q = vol * (1 + dq_pct / 100)
            impact = round(new_q * p_sug - vol * p0, 2)
            return {
                "titulo": f"Sugerencia IA de Precio y Elasticidad · {rec['nombre']}",
                "resumen": rec["razon_precio"],
                "sugerencias": [
                    {
                        "id": "price_rec",
                        "tipo": "opportunity",
                        "etiqueta": f"Probar Precio Sugerido: Bs. {p_sug:.2f} (Elasticidad {el})",
                        "detalle": f"Para la línea '{rec['linea']}', la elasticidad típica estimada es {el}. Impacto estimado en facturación anual: {'+' if impact >= 0 else ''}Bs. {impact:,.2f}.",
                        "valores_aplicables": {
                            "new_price": p_sug,
                            "elasticity": el,
                            "justification": f"Ajuste sugerido por IA ({rec['razon_precio'][:80]})",
                        },
                    }
                ],
                "pregunta_sugerida": f"¿Cómo afecta subir el precio de {rec['nombre']}?",
            }

        # 5. Orden x Item
        if modulo == "orden_item" and product_id and cliente_id:
            hist_cli = cursor.execute(
                """
                SELECT COALESCE(SUM(CASE WHEN anio = 2025 THEN cantidad ELSE 0 END), 0) as q25,
                       COUNT(DISTINCT mes) as meses_activos
                FROM historico_ventas
                WHERE cliente_id = ? AND producto_id = ?
                """,
                (int(cliente_id), int(product_id)),
            ).fetchone()
            cli = cursor.execute("SELECT nombre, canal FROM clientes WHERE id = ?", (int(cliente_id),)).fetchone()
            prod = cursor.execute("SELECT nombre, linea FROM productos WHERE id = ?", (int(product_id),)).fetchone()
            q25 = float(hist_cli["q25"] or 0)
            meses_act = int(hist_cli["meses_activos"] or 0)

            if q25 > 0:
                cuota_sug = int(round(q25 * 1.09))
                modo_sug = "historico" if meses_act >= 6 else "estacional"
                msg = (
                    f"{cli['nombre']} compró {q25:,.0f} unidades de {prod['nombre']} en 2025 ({meses_act} meses con compras). "
                    f"La IA recomienda una cuota de {cuota_sug:,} unid. (+9% crecimiento) usando distribución '{modo_sug}'."
                )
            else:
                cuota_sug = 1800
                modo_sug = "estacional"
                msg = (
                    f"{cli['nombre']} no registra compras previas de {prod['nombre']} en el histórico. "
                    f"La IA sugiere iniciar con una cuota piloto de {cuota_sug:,} unidades con curva estacional del sector."
                )
            return {
                "titulo": "Sugerencia IA de Cuota por Cliente y Producto",
                "resumen": msg,
                "sugerencias": [
                    {
                        "id": "orden_rec",
                        "tipo": "opportunity",
                        "etiqueta": f"Aplicar cuota sugerida: {cuota_sug:,} unidades (modo {modo_sug})",
                        "detalle": "Puedes ajustar el número manualmente después si negociaste un acuerdo especial con el cliente.",
                        "valores_aplicables": {"anual_target": cuota_sug, "modo": modo_sug},
                    }
                ],
                "pregunta_sugerida": f"¿Cuánto compró {cli['nombre']} el último año?",
            }

        # 6. Presupuesto
        if modulo == "presupuesto":
            if product_id:
                rec = compute_product_ai_recommendation(cursor, int(product_id), regional_id)
                esc_row = cursor.execute(
                    f"""
                    SELECT COALESCE(SUM(cantidad), 0) as qty, COALESCE(SUM(valorizacion), 0) as val
                    FROM presupuesto_items
                    WHERE escenario_id = ? AND producto_id = ? {"AND regional_id = ?" if regional_id else ""}
                    """,
                    [int(escenario_id or 1), int(product_id)] + ([int(regional_id)] if regional_id else []),
                ).fetchone()
                actual_qty = float(esc_row["qty"] or 0)
                diff = rec["cantidad_sugerida"] - actual_qty
                pct_diff = round((diff / actual_qty) * 100, 1) if actual_qty > 0 else 0
                return {
                    "titulo": f"Sugerencia IA Presupuesto · {rec['nombre']}",
                    "resumen": (
                        f"El escenario actual tiene {actual_qty:,.0f} unid., mientras que el motor AutoML ({rec['best_model_name']}) "
                        f"estima {rec['cantidad_sugerida']:,} unid. ({'+' if pct_diff >= 0 else ''}{pct_diff}% de diferencia)."
                    ),
                    "sugerencias": [
                        {
                            "id": "budget_prod_rec",
                            "tipo": "opportunity" if abs(pct_diff) > 3 else "info",
                            "etiqueta": f"Precio sugerido Bs. {rec['precio_sugerido']:.2f} | Demanda IA {rec['cantidad_sugerida']:,} unid.",
                            "detalle": rec["motivo"],
                            "valores_aplicables": {"pct_ajuste": pct_diff, "cantidad": rec["cantidad_sugerida"]},
                        }
                    ],
                }
            return {
                "titulo": "Sugerencia IA sobre el Presupuesto Fiscal",
                "resumen": "Puedes hacer clic en el botón '💡 IA' en cualquier fila de producto para comparar ese producto contra la demanda estadística proyectada, o pedir una propuesta global.",
                "sugerencias": [
                    {
                        "id": "budget_tip_1",
                        "tipo": "info",
                        "etiqueta": "Recomendación: Usa 'Copiar Escenario' antes de hacer cambios grandes",
                        "detalle": "Así conservas intacto el Presupuesto Oficial aprobado mientras pruebas variaciones +5% o -5%.",
                    }
                ],
                "pregunta_sugerida": "Generar propuesta de presupuesto 2026-2027 con crecimiento ponderado",
            }

        # 7. Formulario CRUD (Productos u otras tablas)
        if modulo == "crud_form":
            entidad = payload.get("entidad") or ""
            if entidad == "productos":
                costo = _safe_float(data.get("costo_base"), 0)
                precio = _safe_float(data.get("precio_base"), 0)
                linea = data.get("linea") or ""
                is_core = bool(data.get("core")) or ("ética" in linea.lower() or "cardio" in linea.lower())
                target_m = 0.56 if is_core else 0.48
                precio_rec = round(costo / (1 - target_m), 2) if costo > 0 else (precio or 25.0)
                margen_act = round(((precio - costo) / precio) * 100, 1) if precio > 0 and costo > 0 else 0
                return {
                    "titulo": "Sugerencia IA para Nuevo / Edición de Producto",
                    "resumen": (
                        f"Con un costo base de Bs. {costo:.2f}, la IA sugiere un precio mínimo recomendado de Bs. {precio_rec:.2f} "
                        f"para alcanzar un margen saludable del {round(target_m*100)}%."
                        + (f" Tu precio ingresado da {margen_act}% de margen." if precio > 0 and costo > 0 else "")
                    ),
                    "sugerencias": [
                        {
                            "id": "crud_prod_rec",
                            "tipo": "opportunity",
                            "etiqueta": f"Aplicar Precio Recomendado: Bs. {precio_rec:.2f}",
                            "detalle": f"Sugerencia de clasificación estratégica CORE: {'Sí (Línea prioritaria)' if is_core else 'Estándar'}.",
                            "valores_aplicables": {
                                "precio_base": precio_rec,
                                "core": 1 if is_core else 0,
                                "activo": 1,
                            },
                        }
                    ],
                }
            elif entidad == "historico_ventas":
                pid = data.get("producto_id")
                qty = _safe_float(data.get("cantidad"), 0)
                prc = _safe_float(data.get("precio_unitario"), 0)
                if pid:
                    p = cursor.execute("SELECT precio_base, nombre FROM productos WHERE id = ?", (int(pid),)).fetchone()
                    if p:
                        return {
                            "titulo": f"Sugerencia IA para Venta de {p['nombre']}",
                            "resumen": f"El precio base actual en catálogo es Bs. {p['precio_base']:.2f}. Si registras {qty or 100} unidades, el importe sería Bs. {(qty or 100) * (prc or p['precio_base']):,.2f}.",
                            "sugerencias": [
                                {
                                    "id": "fill_price",
                                    "tipo": "info",
                                    "etiqueta": f"Usar precio unitario de catálogo: Bs. {p['precio_base']:.2f}",
                                    "detalle": "Evita errores de digitación usando el precio vigente del producto.",
                                    "valores_aplicables": {"precio_unitario": p["precio_base"], "fuente": "MANUAL"},
                                }
                            ],
                        }
            return {
                "titulo": "Asistente de Llenado IA",
                "resumen": "Completa los campos marcados con (*). Los totales e importes se calculan automáticamente al guardar.",
                "sugerencias": [],
            }

        # 8. Mercado CUP
        if modulo == "mercado":
            rows = cursor.execute(
                "SELECT marca, laboratorio, market_share_valores, indice_evolucion FROM auditoria_mercado_cup ORDER BY indice_evolucion DESC"
            ).fetchall()
            nuestras = [dict(r) for r in rows if "propio" in (r["laboratorio"] or "").lower()]
            comp_fuerte = [dict(r) for r in rows if "propio" not in (r["laboratorio"] or "").lower() and r["indice_evolucion"] >= 100]
            sugerencias = []
            if nuestras:
                top_n = nuestras[0]
                sugerencias.append({
                    "id": "cup_top",
                    "tipo": "opportunity",
                    "etiqueta": f"Potenciar líder propio: {top_n['marca']} (IE {top_n['indice_evolucion']})",
                    "detalle": f"Tiene {top_n['market_share_valores']}% de share y crece por encima del mercado. Recomendado priorizar stock y visibilidad.",
                })
            if comp_fuerte:
                c0 = comp_fuerte[0]
                sugerencias.append({
                    "id": "cup_comp",
                    "tipo": "warning",
                    "etiqueta": f"Vigilar competidor en ascenso: {c0['marca']} ({c0['laboratorio']})",
                    "detalle": f"Tiene IE de {c0['indice_evolucion']} y {c0['market_share_valores']}% de share. Evalúa promociones defensivas.",
                })
            return {
                "titulo": "Sugerencias IA de Inteligencia de Mercado",
                "resumen": "Lectura automática de Market Share (%) e Índice de Evolución (IE > 100 = gana mercado).",
                "sugerencias": sugerencias,
                "pregunta_sugerida": "Analizar oportunidades de mercado Retail y CUP",
            }

        # 9. Histórico de Ventas
        if modulo == "historico":
            anios = cursor.execute(
                "SELECT anio, COUNT(*) as filas, SUM(cantidad) as qty, SUM(importe) as imp FROM historico_ventas GROUP BY anio ORDER BY anio DESC"
            ).fetchall()
            top_p = cursor.execute(
                "SELECT p.nombre, SUM(hv.importe) as imp FROM historico_ventas hv JOIN productos p ON hv.producto_id = p.id GROUP BY p.id ORDER BY imp DESC LIMIT 1"
            ).fetchone()
            sugerencias = []
            if len(anios) >= 2:
                a_new, a_old = anios[0], anios[1]
                crec = ((a_new["imp"] - a_old["imp"]) / a_old["imp"] * 100) if a_old["imp"] else 0
                sugerencias.append({
                    "id": "hist_yoy",
                    "tipo": "info",
                    "etiqueta": f"Crecimiento histórico {a_old['anio']} → {a_new['anio']}: {'+' if crec >= 0 else ''}{crec:.1f}%",
                    "detalle": f"En {a_new['anio']} se facturó Bs. {a_new['imp']:,.2f} ({a_new['qty']:,.0f} unidades).",
                })
            if top_p:
                sugerencias.append({
                    "id": "hist_top",
                    "tipo": "opportunity",
                    "etiqueta": f"Producto estrella histórico: {top_p['nombre']}",
                    "detalle": f"Acumula Bs. {top_p['imp']:,.2f} en ventas históricas. Verifica su proyección en Gerencia → Directorio.",
                    "accion_tab": "proyeccion",
                })
            return {
                "titulo": "Análisis IA del Histórico de Ventas",
                "resumen": "Resumen automático de tus ventas cargadas para ayudarte a elegir la mejor base de proyección.",
                "sugerencias": sugerencias,
                "pregunta_sugerida": "¿Cómo se calcula el crecimiento anual YoY?",
            }

        # 10. Productos
        if modulo == "productos":
            bajo = cursor.execute(
                "SELECT codigo, nombre, precio_base, costo_base, ROUND((precio_base - costo_base)*100.0/NULLIF(precio_base,0), 1) as m FROM productos ORDER BY m ASC LIMIT 1"
            ).fetchone()
            alto = cursor.execute(
                "SELECT codigo, nombre, ROUND((precio_base - costo_base)*100.0/NULLIF(precio_base,0), 1) as m FROM productos ORDER BY m DESC LIMIT 1"
            ).fetchone()
            sugerencias = []
            if bajo:
                sugerencias.append({
                    "id": "prod_low",
                    "tipo": "warning" if bajo["m"] < 55 else "info",
                    "etiqueta": f"Menor margen: {bajo['nombre']} ({bajo['m']}%)",
                    "detalle": f"Precio Bs. {bajo['precio_base']:.2f} vs Costo Bs. {bajo['costo_base']:.2f}. Puedes simular un nuevo precio en 'Simulador de Precios'.",
                })
            if alto:
                sugerencias.append({
                    "id": "prod_high",
                    "tipo": "opportunity",
                    "etiqueta": f"Mayor rentabilidad: {alto['nombre']} ({alto['m']}%)",
                    "detalle": "Conviene impulsar su volumen en la proyección de Gerencia Comercial.",
                })
            return {
                "titulo": "Sugerencias IA sobre el Catálogo",
                "resumen": "Revisé los precios base, costos y márgenes brutos de todos tus artículos activos.",
                "sugerencias": sugerencias,
                "pregunta_sugerida": "¿Qué productos tienen el menor y mayor margen?",
            }

        return {
            "titulo": "Asistente IA Listo",
            "resumen": "Selecciona cualquier producto, escenario o consulta para recibir recomendaciones automáticas.",
            "sugerencias": [],
        }
    finally:
        conn.close()


def ask_copilot(query: str, context: dict = None) -> dict:
    """
    Motor Copilot Asistente Comercial IA mejorado.
    Interpreta consultas sobre productos específicos, regionales, clientes, proyecciones
    Gerencia/Directorio, precios/márgenes, mercado CUP, desvíos y explicaciones paso a paso.
    """
    raw_q = (query or "").strip()
    q = _normalize_text(raw_q)
    conn = get_db()
    cursor = conn.cursor()

    try:
        # ------------------------------------------------------------------
        # 0. Detectar entidad mencionada (producto, regional, cliente)
        # ------------------------------------------------------------------
        prods = cursor.execute("SELECT * FROM productos").fetchall()
        matched_prod = None
        for p in prods:
            code_n = _normalize_text(p["codigo"])
            name_n = _normalize_text(p["nombre"])
            mol_n = _normalize_text(p["molecula"])
            first_word = name_n.split()[0] if name_n else ""
            if (code_n and code_n in q) or (len(first_word) >= 4 and first_word in q) or (len(mol_n) >= 5 and mol_n.split()[0] in q):
                matched_prod = dict(p)
                break

        regs = cursor.execute("SELECT * FROM regionales").fetchall()
        matched_reg = None
        for r in regs:
            r_n = _normalize_text(r["nombre"])
            r_first = r_n.split()[0]
            if (len(r_first) >= 4 and r_first in q) or _normalize_text(r["codigo"]) in q:
                matched_reg = dict(r)
                break

        clis = cursor.execute("SELECT * FROM clientes").fetchall()
        matched_cli = None
        for c in clis:
            c_words = [w for w in _normalize_text(c["nombre"]).split() if len(w) >= 5 and w not in ("cadena", "farmacias", "farmacia", "clinica", "hospital", "corporativo")]
            if any(w in q for w in c_words):
                matched_cli = dict(c)
                break

        # ------------------------------------------------------------------
        # 0B. Consultas sobre Tendencias de Consumo o Cambio de Rubro
        # ------------------------------------------------------------------
        if any(k in q for k in ["tendencia", "consumo", "consumidor", "temporada", "auge", "rubro", "sector", "industria"]):
            cfg_rows = {r["clave"]: r["valor"] for r in cursor.execute("SELECT clave, valor FROM configuracion").fetchall()}
            sec = cfg_rows.get("sector", "Farmacéutico")
            mon = cfg_rows.get("moneda", "Bs.")
            top_growth = cursor.execute("""
                SELECT p.codigo, p.nombre, p.linea,
                       COALESCE(SUM(CASE WHEN hv.anio = 2025 THEN hv.cantidad ELSE 0 END), 0) as q25,
                       COALESCE(SUM(CASE WHEN hv.anio = 2024 THEN hv.cantidad ELSE 0 END), 0) as q24
                FROM productos p
                LEFT JOIN historico_ventas hv ON p.id = hv.producto_id
                WHERE p.activo = 1
                GROUP BY p.id
                ORDER BY (q25 - q24) DESC
                LIMIT 5
            """).fetchall()
            data_t = []
            for r in top_growth:
                c_pct = round(((r["q25"] - r["q24"]) / (r["q24"] or 1)) * 100.0, 1) if r["q24"] else 8.0
                data_t.append({
                    "Producto": f"{r['codigo']} {r['nombre'][:24]}",
                    "Línea": r["linea"],
                    "Unid. 2025": round(r["q25"], 0),
                    "Tendencia": f"{'+' if c_pct >= 0 else ''}{c_pct}%",
                })
            return {
                "type": "consumer_trends",
                "title": f"Guía IA de Tendencias de Consumo · Rubro {sec}",
                "summary": (
                    f"Actualmente trabajas en el rubro '{sec}' (moneda {mon}). "
                    f"Los productos con mayor aceleración de consumo en tu catálogo son encabezados por '{top_growth[0]['nombre'] if top_growth else 'N/A'}'. "
                    f"Además puedes cambiar a cualquier otro rubro (Alimentos, Supermercado, Tecnología, Ferretería, Moda, Agro o Personalizado) desde 'Multi-Rubro / Negocio'."
                ),
                "pasos": [
                    "1. En 'Tendencias de Consumo IA' ves qué meses del año son Pico (alta venta) y Valle (baja venta) en tu rubro.",
                    "2. Cada producto se clasifica automáticamente en: En Auge, Producto Ancla, Estacional o En Desaceleración.",
                    "3. En 'Multi-Rubro / Negocio' puedes adaptar todo el sistema a cualquier industria en 1 clic.",
                ],
                "data": data_t,
                "recommendation": "Abre el apartado 'Tendencias de Consumo IA' para ver el calendario de compra mes a mes y las recomendaciones de inventario y precio por producto.",
                "sugerencias_ia": [
                    "¿Cómo se calculó el pronóstico del producto líder?",
                    "Ver estado de proyección del Gerente Comercial y Directorio",
                ],
                "accion_sugerida": {"tab": "tendencias", "label": "Abrir Tendencias de Consumo IA"},
            }

        # ------------------------------------------------------------------
        # 1. Consulta sobre cómo se calcula / procedimiento / fórmula
        # ------------------------------------------------------------------
        if any(k in q for k in ["como se calcul", "como se sac", "procedimiento", "formula", "paso a paso", "de donde sal"]):
            if matched_prod:
                rec = compute_product_ai_recommendation(cursor, matched_prod["id"], matched_reg["id"] if matched_reg else None)
                precio = matched_prod["precio_base"]
                costo = matched_prod["costo_base"]
                margen = ((precio - costo) / precio * 100) if precio > 0 else 0
                pasos = [
                    f"Paso 1 (Datos históricos): Se sumaron las ventas históricas mensuales de {matched_prod['nombre']} en `historico_ventas` (Año 2025: {rec['venta_2025_qty']:,.0f} unidades = Bs. {rec['venta_2025_imp']:,.2f}).",
                    f"Paso 2 (Modelo AutoML): Se evaluaron 8 modelos estadísticos y ganó '{rec['best_model_name']}' con {rec['precision_pct']}% de precisión, proyectando {rec['cantidad_sugerida']:,} unidades para los próximos 12 meses.",
                    f"Paso 3 (Valorización por Precio Unitario): {rec['cantidad_sugerida']:,} unidades × Bs. {rec['precio_sugerido']:.2f} = Bs. {rec['monto_sugerido']:,.2f}.",
                    f"Paso 4 (Margen): ((Bs. {precio:.2f} - Bs. {costo:.2f}) ÷ Bs. {precio:.2f}) × 100 = {margen:.1f}%.",
                ]
                return {
                    "type": "calculation",
                    "title": f"Procedimiento Paso a Paso: {matched_prod['codigo']} · {matched_prod['nombre']}",
                    "summary": f"Así se obtienen los números proyectados y financieros de {matched_prod['nombre']}:",
                    "pasos": pasos,
                    "data": [
                        {"Concepto": "Venta 2025 (Unidades)", "Valor": f"{rec['venta_2025_qty']:,.0f} unid."},
                        {"Concepto": "Proyección IA 12M (Unidades)", "Valor": f"{rec['cantidad_sugerida']:,} unid."},
                        {"Concepto": "Precio Unitario Base / Sugerido", "Valor": f"Bs. {precio:.2f} / Bs. {rec['precio_sugerido']:.2f}"},
                        {"Concepto": "Total Proyectado (Cant × Precio)", "Valor": f"Bs. {rec['monto_sugerido']:,.2f}"},
                    ],
                    "recommendation": "Abre el módulo '¿Cómo se Calcula? (Paso a Paso)' para ver todas las iteraciones mes por mes y verificar cada división.",
                    "sugerencias_ia": [
                        f"Ver detalles de proyección de {matched_prod['nombre']}",
                        "¿Qué precio unitario sugieres para este producto?",
                    ],
                    "accion_sugerida": {"tab": "explicacion", "label": "Abrir Paso a Paso Completo"},
                }

            return {
                "type": "calculation",
                "title": "Cómo Calcula el Sistema Cada Dato",
                "summary": "Cada número del ERP sigue una fórmula transparente y verificable a partir de tus datos reales:",
                "pasos": [
                    "1. Proyección Comercial: Total (Bs.) = Cantidad en Unidades × Precio Unitario Designado por Gerencia.",
                    "2. Pronóstico IA (AutoML): Compite 8 modelos (Naive, SMA, WMA, SES, Holt, Holt-Winters Aditivo/Multiplicativo) y elige el de menor error MAPE.",
                    "3. Precisión (%): 100% − MAPE, donde MAPE es el promedio de |Real − Predicho| ÷ Real × 100.",
                    "4. Cumplimiento (%): (Venta Real M1–M6 ÷ Presupuesto Oficial M1–M6) × 100.",
                    "5. Simulador de Precios: ΔVolumen% = Elasticidad × ΔPrecio%; Nuevo Total = Nuevo Volumen × Nuevo Precio.",
                ],
                "recommendation": "Entra a la pestaña '¿Cómo se Calcula? (Paso a Paso)' en el menú izquierdo para elegir cualquier producto o indicador y ver las sumas y divisiones exactas.",
                "sugerencias_ia": [
                    "¿Cómo se calculó Paracetamol Forte?",
                    "¿Cuál es el estado de la proyección del Gerente Comercial y Directorio?",
                ],
                "accion_sugerida": {"tab": "explicacion", "label": "Ir a ¿Cómo se Calcula?"},
            }

        # ------------------------------------------------------------------
        # 2. Consulta específica sobre un PRODUCTO
        # ------------------------------------------------------------------
        if matched_prod and not any(k in q for k in ["problema", "desvio", "mercado", "cup"]):
            rec = compute_product_ai_recommendation(cursor, matched_prod["id"], matched_reg["id"] if matched_reg else None)
            pres = cursor.execute(
                """
                SELECT
                    COALESCE(SUM(CASE WHEN escenario_id = 1 THEN valorizacion ELSE 0 END), 0) as of_val,
                    COALESCE(SUM(CASE WHEN escenario_id = 1 THEN cantidad ELSE 0 END), 0) as of_qty,
                    COALESCE(SUM(CASE WHEN escenario_id = 4 AND mes_fiscal <= 6 THEN valorizacion ELSE 0 END), 0) as real_m6,
                    COALESCE(SUM(CASE WHEN escenario_id = 1 AND mes_fiscal <= 6 THEN valorizacion ELSE 0 END), 0) as of_m6
                FROM presupuesto_items WHERE producto_id = ?
                """,
                (matched_prod["id"],),
            ).fetchone()
            cump = round((pres["real_m6"] / pres["of_m6"] * 100), 1) if pres["of_m6"] else 0.0

            pasos = [
                f"Precio actual: Bs. {matched_prod['precio_base']:.2f} | Costo: Bs. {matched_prod['costo_base']:.2f} | Margen bruto: {rec['margen_actual_pct']}%.",
                f"Ventas históricas 2025: {rec['venta_2025_qty']:,.0f} unidades (Bs. {rec['venta_2025_imp']:,.2f}).",
                f"Presupuesto Oficial 2026-2027: {pres['of_qty']:,.0f} unidades (Bs. {pres['of_val']:,.2f}). Cumplimiento M1–M6: {cump}%.",
                f"Sugerencia IA (modelo {rec['best_model_name']}, precisión {rec['precision_pct']}%): Proyectar {rec['cantidad_sugerida']:,} unidades a Bs. {rec['precio_sugerido']:.2f} = Bs. {rec['monto_sugerido']:,.2f}.",
            ]
            return {
                "type": "product_analysis",
                "title": f"Análisis Integral IA · {matched_prod['codigo']} {matched_prod['nombre']}",
                "summary": f"{matched_prod['nombre']} pertenece a {matched_prod['linea']}{' (Producto CORE estratégico)' if matched_prod['core'] else ''}. {rec['motivo']}",
                "pasos": pasos,
                "data": [
                    {"Indicador": "Venta 2025", "Dato": f"{rec['venta_2025_qty']:,.0f} unid. (Bs. {rec['venta_2025_imp']:,.2f})"},
                    {"Indicador": "Cumplimiento Semestral", "Dato": f"{cump}%"},
                    {"Indicador": "Cantidad Sugerida IA", "Dato": f"{rec['cantidad_sugerida']:,} unid."},
                    {"Indicador": "Precio Unitario Sugerido IA", "Dato": f"Bs. {rec['precio_sugerido']:.2f}"},
                    {"Indicador": "Valorización Proyectada IA", "Dato": f"Bs. {rec['monto_sugerido']:,.2f}"},
                ],
                "recommendation": rec["razon_precio"],
                "sugerencias_ia": [
                    f"¿Cómo se calculó {matched_prod['nombre']}?",
                    "¿Cuál es el estado de la proyección del Directorio?",
                ],
            }

        # ------------------------------------------------------------------
        # 3. Consulta sobre Proyección Gerencia / Directorio / Cantidades
        # ------------------------------------------------------------------
        if any(k in q for k in ["proyeccion", "gerente", "directorio", "aprob", "designad", "unitario", "cantidad"]):
            proys = cursor.execute("""
                SELECT pc.*,
                       COALESCE(SUM(pi.cantidad_proyectada), 0) as total_qty,
                       COALESCE(SUM(pi.monto_total), 0) as total_monto,
                       COUNT(pi.id) as skus
                FROM proyecciones_comerciales pc
                LEFT JOIN proyeccion_comercial_items pi ON pc.id = pi.proyeccion_id
                GROUP BY pc.id
                ORDER BY pc.id DESC
            """).fetchall()

            if proys:
                act = dict(proys[0])
                items_top = cursor.execute("""
                    SELECT p.codigo, p.nombre, pi.cantidad_proyectada, pi.precio_unitario_designado, pi.monto_total
                    FROM proyeccion_comercial_items pi
                    JOIN productos p ON pi.producto_id = p.id
                    WHERE pi.proyeccion_id = ?
                    ORDER BY pi.monto_total DESC LIMIT 5
                """, (act["id"],)).fetchall()

                estado_label = {
                    "BORRADOR": "En Borrador (editable por equipo)",
                    "DESIGNADO_GERENCIA": "Designado por Gerente Comercial · Pendiente aprobación del Directorio",
                    "APROBADO_DIRECTORIO": "Aprobado por Directorio",
                    "OBSERVADO": "Observado por Directorio · Requiere ajuste de Gerencia",
                }.get(act["estado"], act["estado"])

                return {
                    "type": "projection",
                    "title": f"Estado de Proyección por Cantidades y Precio Unitario",
                    "summary": (
                        f"La proyección más reciente '{act['titulo']}' está en estado: {estado_label}. "
                        f"Suma {act['total_qty']:,.0f} unidades totales por un monto de Bs. {act['total_monto']:,.2f} en {act['skus']} productos."
                    ),
                    "pasos": [
                        f"Responsable Gerencia Comercial: {act['gerente_comercial'] or 'Por asignar'}.",
                        f"Aprobación Directorio: {act['aprobado_por_directorio'] or 'Pendiente de firma/acta'}.",
                        "Cálculo aplicado en cada ítem: Cantidad Proyectada (en número) × Precio Unitario Designado = Monto Total.",
                    ],
                    "data": [
                        {
                            "Producto": f"{r['codigo']} {r['nombre'][:22]}",
                            "Cant. (Unid)": round(r["cantidad_proyectada"], 0),
                            "Precio Unit.": f"Bs. {r['precio_unitario_designado']:.2f}",
                            "Total (Bs.)": f"Bs. {r['monto_total']:,.2f}",
                        }
                        for r in items_top
                    ],
                    "recommendation": (
                        "Ingresa al apartado 'Proyección Gerencia → Directorio' para usar las sugerencias de la IA por producto, designar precios unitarios o registrar la aprobación del Directorio."
                    ),
                    "sugerencias_ia": [
                        "¿Qué productos tienen menor margen para ajustar precio?",
                        "¿Cómo se calcula el monto proyectado?",
                    ],
                    "accion_sugerida": {"tab": "proyeccion", "label": "Ir a Proyección Gerencia → Directorio"},
                }

        # ------------------------------------------------------------------
        # 4. Consulta sobre Regional específica
        # ------------------------------------------------------------------
        if matched_reg:
            reg_id = matched_reg["id"]
            row_r = cursor.execute("""
                SELECT
                    COALESCE(SUM(CASE WHEN escenario_id = 1 AND mes_fiscal <= 6 THEN valorizacion ELSE 0 END), 0) as meta_m6,
                    COALESCE(SUM(CASE WHEN escenario_id = 4 AND mes_fiscal <= 6 THEN valorizacion ELSE 0 END), 0) as real_m6,
                    COALESCE(SUM(CASE WHEN escenario_id = 1 THEN valorizacion ELSE 0 END), 0) as meta_anual
                FROM presupuesto_items WHERE regional_id = ?
            """, (reg_id,)).fetchone()
            cump = round((row_r["real_m6"] / row_r["meta_m6"] * 100), 1) if row_r["meta_m6"] else 0
            top_reg_prods = cursor.execute("""
                SELECT p.nombre, SUM(pi.cantidad) as qty, SUM(pi.valorizacion) as val
                FROM presupuesto_items pi
                JOIN productos p ON pi.producto_id = p.id
                WHERE pi.regional_id = ? AND pi.escenario_id = 1
                GROUP BY p.id ORDER BY val DESC LIMIT 4
            """, (reg_id,)).fetchall()
            return {
                "type": "regional",
                "title": f"Diagnóstico Regional · {matched_reg['nombre']}",
                "summary": (
                    f"La regional {matched_reg['nombre']} (responsable: {matched_reg['responsable']}) registra un cumplimiento semestral de {cump}% "
                    f"(Bs. {row_r['real_m6']:,.2f} reales vs Bs. {row_r['meta_m6']:,.2f} presupuestados) y una meta anual de Bs. {row_r['meta_anual']:,.2f}."
                ),
                "data": [
                    {"Producto": r["nombre"], "Unidades": round(r["qty"], 0), "Meta Anual": f"Bs. {r['val']:,.2f}"}
                    for r in top_reg_prods
                ],
                "recommendation": (
                    f"{'Excelente desempeño en ' + matched_reg['nombre'] + '. Mantener stock en cadenas clave.' if cump >= 98 else 'Se recomienda refuerzo comercial con clientes principales en ' + matched_reg['nombre'] + '.'}"
                ),
                "sugerencias_ia": [
                    "¿Cuáles productos tienen desvíos negativos?",
                    "Generar propuesta de presupuesto 2026-2027",
                ],
            }

        # ------------------------------------------------------------------
        # 5. Consulta sobre Cliente específico
        # ------------------------------------------------------------------
        if matched_cli:
            cli_hist = cursor.execute("""
                SELECT p.nombre, SUM(hv.cantidad) as qty, SUM(hv.importe) as imp
                FROM historico_ventas hv
                JOIN productos p ON hv.producto_id = p.id
                WHERE hv.cliente_id = ? AND hv.anio = 2025
                GROUP BY p.id ORDER BY imp DESC LIMIT 5
            """, (matched_cli["id"],)).fetchall()
            tot_imp = sum(r["imp"] for r in cli_hist)
            tot_qty = sum(r["qty"] for r in cli_hist)
            return {
                "type": "client",
                "title": f"Perfil Comercial · {matched_cli['nombre']}",
                "summary": (
                    f"Cliente del canal '{matched_cli['canal']}' ({matched_cli['tipo_cliente']}). "
                    f"En 2025 compró {tot_qty:,.0f} unidades por Bs. {tot_imp:,.2f}."
                ),
                "data": [
                    {"Producto": r["nombre"], "Unid. 2025": round(r["qty"], 0), "Importe": f"Bs. {r['imp']:,.2f}"}
                    for r in cli_hist
                ],
                "recommendation": f"Puedes distribuir su cuota anual mes a mes en 'Planificación por Cliente (Orden × Ítem)' con sugerencia automática de la IA (+9%).",
                "sugerencias_ia": [
                    "¿Cuáles productos tienen problemas?",
                    "Ver estado de proyección del Directorio",
                ],
            }

        # ------------------------------------------------------------------
        # 6. Consulta sobre Precios y Márgenes
        # ------------------------------------------------------------------
        if any(k in q for k in ["precio", "margen", "elasticidad", "rentab", "costo"]):
            rows = cursor.execute("""
                SELECT codigo, nombre, precio_base, costo_base,
                       ROUND((precio_base - costo_base) * 100.0 / NULLIF(precio_base, 0), 1) as margen_pct
                FROM productos
                ORDER BY margen_pct ASC
            """).fetchall()
            low_list = [dict(r) for r in rows[:4]]
            avg_m = sum(r["margen_pct"] or 0 for r in rows) / len(rows) if rows else 0
            return {
                "type": "pricing",
                "title": "Análisis IA de Precios y Márgenes Brutos",
                "summary": (
                    f"El margen bruto promedio del catálogo es {avg_m:.1f}%. "
                    f"El producto más ajustado es '{rows[0]['nombre']}' ({rows[0]['margen_pct']}%) y el más rentable es '{rows[-1]['nombre']}' ({rows[-1]['margen_pct']}%)."
                ),
                "pasos": [
                    "Fórmula de Margen Bruto % = ((Precio Unitario − Costo Base) ÷ Precio Unitario) × 100.",
                    "Para productos estratégicos CORE se recomienda mantener margen >= 56%.",
                ],
                "data": [
                    {
                        "Producto": f"{r['codigo']} {r['nombre'][:22]}",
                        "Precio": f"Bs. {r['precio_base']:.2f}",
                        "Costo": f"Bs. {r['costo_base']:.2f}",
                        "Margen": f"{r['margen_pct']}%",
                    }
                    for r in low_list
                ],
                "recommendation": "Usa el 'Simulador de Precios' o el módulo 'Proyección Gerencia → Directorio' para aplicar los precios unitarios sugeridos por la IA.",
                "sugerencias_ia": [
                    f"¿Cómo se calculó {rows[0]['nombre']}?",
                    "Ver proyección por cantidades y precio unitario",
                ],
            }

        # ------------------------------------------------------------------
        # 7. Intención original 1: Productos con problemas o desvíos negativos
        # ------------------------------------------------------------------
        if any(k in q for k in ["problema", "desvio", "bajo", "alerta", "riesgo", "caida", "menos"]):
            cursor.execute("""
                SELECT p.codigo, p.nombre, p.linea, p.core,
                       SUM(pi_oficial.valorizacion) as val_oficial,
                       SUM(pi_real.valorizacion) as val_real,
                       ROUND((SUM(pi_real.valorizacion) / (SUM(pi_oficial.valorizacion) + 1e-6)) * 100, 1) as cumplimiento_pct
                FROM productos p
                JOIN presupuesto_items pi_oficial ON p.id = pi_oficial.producto_id AND pi_oficial.escenario_id = 1
                LEFT JOIN presupuesto_items pi_real ON p.id = pi_real.producto_id AND pi_real.escenario_id = 4 AND pi_real.mes_fiscal <= 6
                WHERE pi_oficial.mes_fiscal <= 6
                GROUP BY p.id
                HAVING cumplimiento_pct < 98.0
                ORDER BY cumplimiento_pct ASC
            """)
            rows = cursor.fetchall()
            items = [
                {
                    "codigo": r["codigo"],
                    "nombre": r["nombre"],
                    "linea": r["linea"],
                    "presupuesto_sem": round(r["val_oficial"], 2),
                    "real_sem": round(r["val_real"], 2) if r["val_real"] else 0,
                    "cumplimiento_pct": r["cumplimiento_pct"],
                }
                for r in rows
            ]

            if items:
                summary = (
                    f"He detectado {len(items)} productos con ejecución por debajo del 98% en el primer semestre fiscal. "
                    f"El caso prioritario es '{items[0]['nombre']}' ({items[0]['codigo']}) con {items[0]['cumplimiento_pct']}%."
                )
                recommendation = "Coordinar con los KAMs regionales una campaña comercial o revisión de inventario y evaluar ajuste en la proyección de cantidades."
            else:
                summary = "Excelente noticia: Todos los productos cumplen o superan el 98% de la cuota semestral presupuestada."
                recommendation = "Mantener el ritmo de abastecimiento para evitar quiebres de stock en el segundo semestre."

            return {
                "type": "diagnostic",
                "title": "Diagnóstico de Cumplimiento Presupuestario",
                "summary": summary,
                "pasos": [
                    "Se comparó la suma Real ejecutada M1–M6 (Escenario REAL) contra la meta M1–M6 (Escenario OFICIAL).",
                    "Fórmula: Cumplimiento % = (Real M1–M6 ÷ Oficial M1–M6) × 100.",
                ],
                "data": items,
                "recommendation": recommendation,
                "sugerencias_ia": [
                    f"Analizar producto {items[0]['nombre']}" if items else "Resumen ejecutivo",
                    "Generar propuesta de presupuesto 2026-2027",
                ],
            }

        # ------------------------------------------------------------------
        # 8. Intención original 2: Propuesta o Generación de Presupuesto
        # ------------------------------------------------------------------
        if any(k in q for k in ["propuesta", "generar presupuesto", "meta", "crecimiento", "forecast"]):
            cursor.execute("""
                SELECT p.linea, COUNT(DISTINCT p.id) as total_skus,
                       SUM(hv.importe) as total_historico
                FROM productos p
                JOIN historico_ventas hv ON p.id = hv.producto_id AND hv.anio = 2025
                GROUP BY p.linea
            """)
            lineas = cursor.fetchall()
            propuesta = []
            total_hist = 0
            total_prop = 0

            for l in lineas:
                hist_val = l["total_historico"] or 0
                growth_rate = 0.095 if ("Ética" in l["linea"] or "Cardio" in l["linea"]) else 0.075
                prop_val = round(hist_val * (1.0 + growth_rate), 2)
                total_hist += hist_val
                total_prop += prop_val

                propuesta.append({
                    "linea": l["linea"],
                    "skus": l["total_skus"],
                    "venta_2025": round(hist_val, 2),
                    "crecimiento_pct": round(growth_rate * 100, 1),
                    "propuesta_2026_2027": prop_val,
                })

            growth_tot = round(((total_prop / (total_hist or 1)) - 1) * 100, 2)
            summary = (
                f"Propuesta generada para Gestión 2026-2027 (Abril - Marzo): "
                f"Bs. {total_prop:,.2f} consolidados (+{growth_tot}% sobre 2025). "
                f"Se priorizan Líneas Ética y Cardiometabólica (+9.5%) y el resto con +7.5%."
            )
            return {
                "type": "proposal",
                "title": "Propuesta Inteligente de Presupuesto Gestión 2026-2027",
                "summary": summary,
                "pasos": [
                    "Se tomó la facturación real 2025 por línea de negocio.",
                    "Se aplicó +9.5% a líneas estratégicas (Ética y Cardiometabólica) y +7.5% a las demás.",
                ],
                "data": propuesta,
                "recommendation": "Puedes llevar esta propuesta por cantidades y precios unitarios al módulo 'Proyección Gerencia → Directorio' para su aprobación formal.",
                "sugerencias_ia": [
                    "Ver estado de proyección para el Directorio",
                    "¿Qué productos tienen menor margen?",
                ],
            }

        # ------------------------------------------------------------------
        # 9. Intención original 3: Oportunidades de Mercado y Retail CUP
        # ------------------------------------------------------------------
        if any(k in q for k in ["mercado", "cup", "retail", "share", "oportunidad", "competencia"]):
            cursor.execute("""
                SELECT mercado, marca, laboratorio, market_share_valores, indice_evolucion
                FROM auditoria_mercado_cup
                ORDER BY indice_evolucion DESC
            """)
            items = [dict(r) for r in cursor.fetchall()]
            top = items[0] if items else {"marca": "N/A", "indice_evolucion": 100, "market_share_valores": 0}
            summary = (
                f"En la auditoría Retail/CUP, la marca con mayor dinamismo es '{top['marca']}' "
                f"(Índice de Evolución {top['indice_evolucion']} y {top['market_share_valores']}% de Market Share). "
                f"Un IE > 100 significa que crece más rápido que su competencia directa."
            )
            return {
                "type": "market_insight",
                "title": "Oportunidades de Crecimiento en Mercado",
                "summary": summary,
                "data": items,
                "recommendation": "Capitalizar marcas con IE > 105 mediante visibilidad en cadenas y proteger aquellas con IE < 100 manteniendo precios competitivos.",
                "sugerencias_ia": [
                    "¿Qué productos tienen menor margen?",
                    "¿Cuáles productos tienen problemas de cumplimiento?",
                ],
            }

        # ------------------------------------------------------------------
        # 10. Resumen Ejecutivo General (Fallback inteligente)
        # ------------------------------------------------------------------
        venta_anual = cursor.execute("SELECT SUM(importe) FROM historico_ventas WHERE anio = 2025").fetchone()[0] or 0
        prod_count = cursor.execute("SELECT COUNT(*) FROM productos WHERE activo = 1").fetchone()[0] or 0
        core_count = cursor.execute("SELECT COUNT(*) FROM productos WHERE core = 1").fetchone()[0] or 0
        cli_count = cursor.execute("SELECT COUNT(*) FROM clientes").fetchone()[0] or 0
        reg_count = cursor.execute("SELECT COUNT(*) FROM regionales").fetchone()[0] or 0
        proy_pend = cursor.execute("SELECT COUNT(*) FROM proyecciones_comerciales WHERE estado = 'DESIGNADO_GERENCIA'").fetchone()[0] or 0

        summary = (
            f"El sistema opera con {prod_count} productos activos ({core_count} estratégicos CORE), "
            f"{cli_count} clientes en {reg_count} regionales y una facturación histórica 2025 de Bs. {venta_anual:,.2f}. "
            + (f"Además tienes {proy_pend} proyección(es) designada(s) por Gerencia Comercial pendiente(s) de aprobación del Directorio. " if proy_pend else "")
            + "Puedes preguntarme por cualquier producto, regional, cliente, margen, o pedirme que te explique paso a paso cómo se calculó un dato."
        )
        return {
            "type": "overview",
            "title": "Resumen Comercial Ejecutivo",
            "summary": summary,
            "data": [
                {"Indicador": "Facturación Anual 2025", "Valor": f"Bs. {venta_anual:,.2f}"},
                {"Indicador": "Productos Activos / CORE", "Valor": f"{prod_count} / {core_count}"},
                {"Indicador": "Proyecciones Pendientes Directorio", "Valor": f"{proy_pend}"},
                {"Indicador": "Regionales / Clientes", "Valor": f"{reg_count} / {cli_count}"},
            ],
            "recommendation": "Prueba preguntar por un producto (ej. 'Paracetamol' o 'Losartán'), una ciudad ('Santa Cruz'), o '¿Cómo se calculó el forecast?'.",
            "sugerencias_ia": [
                "¿Cómo se calculó Paracetamol Forte?",
                "Estado de proyección Gerente Comercial y Directorio",
                "¿Qué productos tienen menor margen?",
            ],
        }
    finally:
        conn.close()
