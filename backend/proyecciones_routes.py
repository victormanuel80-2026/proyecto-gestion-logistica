import json
from datetime import datetime
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

from database import get_db, log_audit
from ai_assistant import compute_product_ai_recommendation

router = APIRouter(prefix="/api")


def _now_str() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def _actor(request: Request, fallback: str) -> str:
    return request.headers.get("X-User", "").strip() or fallback


def _log_proy_event(cursor, proy_id: int, accion: str, actor: str, rol: str, comentario: str):
    sums = cursor.execute(
        "SELECT COALESCE(SUM(cantidad_proyectada), 0), COALESCE(SUM(monto_total), 0) FROM proyeccion_comercial_items WHERE proyeccion_id = ?",
        (proy_id,),
    ).fetchone()
    cursor.execute(
        """
        INSERT INTO proyeccion_aprobaciones_log
        (proyeccion_id, accion, actor, rol, comentario, resumen_total_unidades, resumen_total_monto, timestamp)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (proy_id, accion, actor, rol, comentario, float(sums[0] or 0), float(sums[1] or 0), _now_str()),
    )


def ensure_proyeccion_seed():
    """
    Si aún no existe ninguna proyección comercial por cantidades y precio unitario,
    crea una proyección inicial realista basada en el histórico + IA para que el usuario
    pueda ver, editar, designar como Gerente Comercial y aprobar como Directorio de inmediato.
    """
    conn = get_db()
    cursor = conn.cursor()
    try:
        cnt_proy = cursor.execute("SELECT COUNT(*) FROM proyecciones_comerciales").fetchone()[0]
        cnt_prod = cursor.execute("SELECT COUNT(*) FROM productos WHERE activo = 1").fetchone()[0]
        if cnt_proy > 0 or cnt_prod == 0:
            return

        gestion = cursor.execute("SELECT id FROM gestiones_fiscales ORDER BY activa DESC, id DESC LIMIT 1").fetchone()
        gestion_id = gestion[0] if gestion else 1

        now = _now_str()
        cursor.execute(
            """
            INSERT INTO proyecciones_comerciales
            (gestion_id, titulo, descripcion, estado, gerente_comercial, fecha_designacion, comentario_gerencia, created_at, updated_at)
            VALUES (?, ?, ?, 'DESIGNADO_GERENCIA', ?, ?, ?, ?, ?)
            """,
            (
                gestion_id,
                "Proyección Comercial Cantidades × Precio 2026-2027",
                "Proyección anual en unidades y precio unitario designado por Gerencia Comercial para aprobación del Directorio.",
                "Lic. Carlos Montero (Gerente Comercial)",
                now,
                "Cantidades proyectadas con apoyo del motor AutoML y precios unitarios ajustados según margen y mercado CUP. Se eleva al Directorio para su aprobación.",
                now,
                now,
            ),
        )
        proy_id = cursor.lastrowid

        prods = cursor.execute("SELECT id FROM productos WHERE activo = 1 ORDER BY core DESC, id ASC").fetchall()
        for p in prods:
            rec = compute_product_ai_recommendation(cursor, p["id"])
            if not rec:
                continue
            qty = int(rec["cantidad_sugerida"])
            prc = float(rec["precio_sugerido"])
            monto = round(qty * prc, 2)
            cursor.execute(
                """
                INSERT INTO proyeccion_comercial_items
                (proyeccion_id, producto_id, cantidad_proyectada, precio_unitario_designado, monto_total, meses_json,
                 ia_cantidad_sugerida, ia_precio_sugerido, ia_motivo, notas, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    proy_id,
                    p["id"],
                    qty,
                    prc,
                    monto,
                    json.dumps(rec["meses_sugeridos"]),
                    qty,
                    prc,
                    rec["motivo"],
                    "Base inicial con sugerencia IA revisada por Gerencia",
                    now,
                ),
            )

        _log_proy_event(
            cursor,
            proy_id,
            "DESIGNAR_GERENCIA",
            "Lic. Carlos Montero",
            "GERENTE_COMERCIAL",
            "Proyección inicial designada por Gerencia Comercial y enviada a revisión del Directorio.",
        )
        conn.commit()
    finally:
        conn.close()


# --- Schemas ---
class CreateProyeccionRequest(BaseModel):
    titulo: str
    descripcion: Optional[str] = ""
    gestion_id: int = 1
    modo_inicial: str = "ia"  # ia | historico | cero
    crecimiento_pct: float = 8.0
    gerente_comercial: Optional[str] = "Lic. Carlos Montero (Gerente Comercial)"


class UpdateProyeccionItemRequest(BaseModel):
    cantidad_proyectada: float
    precio_unitario_designado: float
    meses_json: Optional[List[float]] = None
    notas: Optional[str] = ""


class AplicarIaRequest(BaseModel):
    producto_id: Optional[int] = None
    aplicar_cantidad: bool = True
    aplicar_precio: bool = True


class DesignarGerenciaRequest(BaseModel):
    gerente_comercial: str
    comentario: Optional[str] = ""


class AprobarDirectorioRequest(BaseModel):
    aprobado_por_directorio: str
    acta_directorio: Optional[str] = ""
    comentario: Optional[str] = ""
    sincronizar_presupuesto_oficial: bool = True


class ObservarDirectorioRequest(BaseModel):
    revisor: str
    comentario: str


@router.get("/proyecciones")
def list_proyecciones():
    ensure_proyeccion_seed()
    conn = get_db()
    rows = conn.execute(
        """
        SELECT pc.*,
               COUNT(pi.id) as total_productos,
               COALESCE(SUM(pi.cantidad_proyectada), 0) as total_unidades,
               COALESCE(SUM(pi.monto_total), 0) as total_monto
        FROM proyecciones_comerciales pc
        LEFT JOIN proyeccion_comercial_items pi ON pc.id = pi.proyeccion_id
        GROUP BY pc.id
        ORDER BY pc.id DESC
        """
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


@router.post("/proyecciones")
def create_proyeccion(req: CreateProyeccionRequest, request: Request):
    conn = get_db()
    cursor = conn.cursor()
    now = _now_str()

    cursor.execute(
        """
        INSERT INTO proyecciones_comerciales
        (gestion_id, titulo, descripcion, estado, gerente_comercial, created_at, updated_at)
        VALUES (?, ?, ?, 'BORRADOR', ?, ?, ?)
        """,
        (req.gestion_id, req.titulo, req.descripcion or "", req.gerente_comercial or "Gerente Comercial", now, now),
    )
    proy_id = cursor.lastrowid

    prods = cursor.execute("SELECT id, precio_base FROM productos WHERE activo = 1 ORDER BY core DESC, id ASC").fetchall()
    for p in prods:
        rec = compute_product_ai_recommendation(cursor, p["id"])
        ia_qty = int(rec.get("cantidad_sugerida") or 0)
        ia_prc = float(rec.get("precio_sugerido") or p["precio_base"] or 0)
        ia_meses = rec.get("meses_sugeridos") or [0] * 12

        if req.modo_inicial == "ia":
            qty = ia_qty
            prc = ia_prc
            meses = ia_meses
        elif req.modo_inicial == "historico":
            v25 = float(rec.get("venta_2025_qty") or 0)
            qty = int(round(v25 * (1.0 + req.crecimiento_pct / 100.0))) if v25 > 0 else ia_qty
            base_m = int(round(qty / 12.0))
            meses = [base_m] * 11 + [max(0, qty - base_m * 11)]
            prc = float(p["precio_base"] or ia_prc)
        else:
            qty = 0
            prc = float(p["precio_base"] or 0)
            meses = [0] * 12

        monto = round(qty * prc, 2)
        cursor.execute(
            """
            INSERT INTO proyeccion_comercial_items
            (proyeccion_id, producto_id, cantidad_proyectada, precio_unitario_designado, monto_total, meses_json,
             ia_cantidad_sugerida, ia_precio_sugerido, ia_motivo, notas, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                proy_id,
                p["id"],
                qty,
                prc,
                monto,
                json.dumps(meses),
                ia_qty,
                ia_prc,
                rec.get("motivo", ""),
                "",
                now,
            ),
        )

    _log_proy_event(cursor, proy_id, "CREAR", _actor(request, req.gerente_comercial or "Gerente Comercial"), "GERENTE_COMERCIAL", f"Creación en modo '{req.modo_inicial}'.")
    conn.commit()
    conn.close()
    log_audit("Gerente Comercial", "PROYECCION_COMERCIAL", "CREATE", {"proyeccion_id": proy_id, "titulo": req.titulo})
    return {"success": True, "id": proy_id}


@router.get("/proyecciones/{proy_id}")
def get_proyeccion_detail(proy_id: int):
    ensure_proyeccion_seed()
    conn = get_db()
    cursor = conn.cursor()

    proy = cursor.execute("SELECT * FROM proyecciones_comerciales WHERE id = ?", (proy_id,)).fetchone()
    if not proy:
        conn.close()
        raise HTTPException(404, "Proyección comercial no encontrada.")

    # Asegurar que si hay productos activos nuevos aparezcan en la proyección
    existing_pids = {
        r[0]
        for r in cursor.execute(
            "SELECT producto_id FROM proyeccion_comercial_items WHERE proyeccion_id = ?", (proy_id,)
        ).fetchall()
    }
    all_prods = cursor.execute("SELECT id, precio_base FROM productos WHERE activo = 1").fetchall()
    added_new = False
    for p in all_prods:
        if p["id"] not in existing_pids:
            rec = compute_product_ai_recommendation(cursor, p["id"])
            cursor.execute(
                """
                INSERT INTO proyeccion_comercial_items
                (proyeccion_id, producto_id, cantidad_proyectada, precio_unitario_designado, monto_total, meses_json,
                 ia_cantidad_sugerida, ia_precio_sugerido, ia_motivo, updated_at)
                VALUES (?, ?, 0, ?, 0, ?, ?, ?, ?, ?)
                """,
                (
                    proy_id,
                    p["id"],
                    float(p["precio_base"] or 0),
                    json.dumps([0] * 12),
                    int(rec.get("cantidad_sugerida") or 0),
                    float(rec.get("precio_sugerido") or p["precio_base"] or 0),
                    rec.get("motivo", ""),
                    _now_str(),
                ),
            )
            added_new = True
    if added_new:
        conn.commit()

    rows = cursor.execute(
        """
        SELECT pi.*,
               p.codigo, p.nombre, p.linea, p.categoria, p.core, p.precio_base, p.costo_base, p.presentacion,
               COALESCE((SELECT SUM(hv.cantidad) FROM historico_ventas hv WHERE hv.producto_id = p.id AND hv.anio = 2025), 0) as venta_2025_qty,
               COALESCE((SELECT SUM(hv.importe) FROM historico_ventas hv WHERE hv.producto_id = p.id AND hv.anio = 2025), 0) as venta_2025_imp
        FROM proyeccion_comercial_items pi
        JOIN productos p ON pi.producto_id = p.id
        WHERE pi.proyeccion_id = ?
        ORDER BY p.core DESC, p.id ASC
        """,
        (proy_id,),
    ).fetchall()

    items = []
    tot_qty = 0.0
    tot_monto = 0.0
    tot_costo = 0.0
    tot_2025_imp = 0.0
    tot_2025_qty = 0.0

    for r in rows:
        d = dict(r)
        try:
            meses = json.loads(d.get("meses_json") or "[]")
        except Exception:
            meses = []
        if len(meses) != 12:
            base_m = int(round((d["cantidad_proyectada"] or 0) / 12.0))
            meses = [base_m] * 11 + [max(0, int(round((d["cantidad_proyectada"] or 0) - base_m * 11)))]
        d["meses"] = meses
        prc = float(d["precio_unitario_designado"] or 0)
        cst = float(d["costo_base"] or 0)
        qty = float(d["cantidad_proyectada"] or 0)
        d["margen_pct"] = round(((prc - cst) / prc * 100.0), 1) if prc > 0 else 0.0
        d["utilidad_bruta"] = round((prc - cst) * qty, 2)

        tot_qty += qty
        tot_monto += float(d["monto_total"] or 0)
        tot_costo += cst * qty
        tot_2025_imp += float(d["venta_2025_imp"] or 0)
        tot_2025_qty += float(d["venta_2025_qty"] or 0)
        items.append(d)

    logs = [
        dict(l)
        for l in cursor.execute(
            "SELECT * FROM proyeccion_aprobaciones_log WHERE proyeccion_id = ? ORDER BY id DESC",
            (proy_id,),
        ).fetchall()
    ]
    conn.close()

    return {
        "proyeccion": dict(proy),
        "resumen": {
            "total_productos": len(items),
            "total_unidades": round(tot_qty, 0),
            "total_monto": round(tot_monto, 2),
            "precio_promedio_ponderado": round(tot_monto / tot_qty, 2) if tot_qty > 0 else 0.0,
            "utilidad_bruta_total": round(tot_monto - tot_costo, 2),
            "margen_promedio_pct": round(((tot_monto - tot_costo) / tot_monto * 100.0), 1) if tot_monto > 0 else 0.0,
            "venta_2025_qty": round(tot_2025_qty, 0),
            "venta_2025_imp": round(tot_2025_imp, 2),
            "crecimiento_vs_2025_pct": round(((tot_monto - tot_2025_imp) / tot_2025_imp * 100.0), 1) if tot_2025_imp > 0 else 0.0,
        },
        "items": items,
        "logs": logs,
    }


@router.put("/proyecciones/{proy_id}/producto/{producto_id}")
def update_proyeccion_item(proy_id: int, producto_id: int, req: UpdateProyeccionItemRequest, request: Request):
    conn = get_db()
    cursor = conn.cursor()
    proy = cursor.execute("SELECT estado FROM proyecciones_comerciales WHERE id = ?", (proy_id,)).fetchone()
    if not proy:
        conn.close()
        raise HTTPException(404, "Proyección no encontrada.")
    if proy["estado"] == "APROBADO_DIRECTORIO":
        conn.close()
        raise HTTPException(409, "Esta proyección ya fue aprobada por el Directorio. Usa 'Reabrir para Revisión' para modificarla.")

    qty = max(0.0, round(float(req.cantidad_proyectada), 0))
    prc = max(0.0, round(float(req.precio_unitario_designado), 2))
    monto = round(qty * prc, 2)

    if req.meses_json and len(req.meses_json) == 12:
        meses = [max(0, int(round(float(x)))) for x in req.meses_json]
        qty = float(sum(meses))
        monto = round(qty * prc, 2)
    else:
        existing = cursor.execute(
            "SELECT meses_json, cantidad_proyectada FROM proyeccion_comercial_items WHERE proyeccion_id = ? AND producto_id = ?",
            (proy_id, producto_id),
        ).fetchone()
        old_meses = []
        if existing and existing["meses_json"]:
            try:
                old_meses = json.loads(existing["meses_json"])
            except Exception:
                old_meses = []
        old_sum = sum(old_meses) if len(old_meses) == 12 else 0
        if old_sum > 0 and qty > 0:
            scaled = [int(round(m * (qty / old_sum))) for m in old_meses]
            diff = int(qty) - sum(scaled)
            scaled[-1] = max(0, scaled[-1] + diff)
            meses = scaled
        else:
            base_m = int(qty // 12)
            rem = int(qty - base_m * 12)
            meses = [base_m + (1 if i < rem else 0) for i in range(12)]

    now = _now_str()
    cursor.execute(
        """
        UPDATE proyeccion_comercial_items
        SET cantidad_proyectada = ?, precio_unitario_designado = ?, monto_total = ?,
            meses_json = ?, notas = ?, updated_at = ?
        WHERE proyeccion_id = ? AND producto_id = ?
        """,
        (qty, prc, monto, json.dumps(meses), req.notas or "", now, proy_id, producto_id),
    )
    cursor.execute("UPDATE proyecciones_comerciales SET updated_at = ? WHERE id = ?", (now, proy_id))
    conn.commit()
    conn.close()

    log_audit(_actor(request, "Gerente Comercial"), "PROYECCION_COMERCIAL", "UPDATE_ITEM", {
        "proyeccion_id": proy_id, "producto_id": producto_id, "cantidad": qty, "precio": prc, "monto": monto
    })
    return {"success": True, "cantidad_proyectada": qty, "precio_unitario_designado": prc, "monto_total": monto, "meses": meses}


@router.post("/proyecciones/{proy_id}/aplicar-ia")
def aplicar_sugerencia_ia_proyeccion(proy_id: int, req: AplicarIaRequest, request: Request):
    conn = get_db()
    cursor = conn.cursor()
    proy = cursor.execute("SELECT estado FROM proyecciones_comerciales WHERE id = ?", (proy_id,)).fetchone()
    if not proy:
        conn.close()
        raise HTTPException(404, "Proyección no encontrada.")
    if proy["estado"] == "APROBADO_DIRECTORIO":
        conn.close()
        raise HTTPException(409, "Esta proyección ya está aprobada por el Directorio.")

    q = "SELECT id, producto_id, cantidad_proyectada, precio_unitario_designado, meses_json FROM proyeccion_comercial_items WHERE proyeccion_id = ?"
    params: List[Any] = [proy_id]
    if req.producto_id:
        q += " AND producto_id = ?"
        params.append(req.producto_id)
    rows = cursor.execute(q, params).fetchall()

    now = _now_str()
    updated = 0
    for r in rows:
        rec = compute_product_ai_recommendation(cursor, r["producto_id"])
        if not rec:
            continue
        qty = float(rec["cantidad_sugerida"]) if req.aplicar_cantidad else float(r["cantidad_proyectada"])
        prc = float(rec["precio_sugerido"]) if req.aplicar_precio else float(r["precio_unitario_designado"])
        meses_str = json.dumps(rec["meses_sugeridos"]) if req.aplicar_cantidad else r["meses_json"]
        monto = round(qty * prc, 2)
        cursor.execute(
            """
            UPDATE proyeccion_comercial_items
            SET cantidad_proyectada = ?, precio_unitario_designado = ?, monto_total = ?,
                meses_json = ?, ia_cantidad_sugerida = ?, ia_precio_sugerido = ?, ia_motivo = ?, updated_at = ?
            WHERE id = ?
            """,
            (qty, prc, monto, meses_str, rec["cantidad_sugerida"], rec["precio_sugerido"], rec["motivo"], now, r["id"]),
        )
        updated += 1

    _log_proy_event(
        cursor,
        proy_id,
        "APLICAR_SUGERENCIA_IA",
        _actor(request, "Asistente IA"),
        "IA",
        f"Sugerencias de IA aplicadas a {updated} producto(s) (cantidades={'Sí' if req.aplicar_cantidad else 'No'}, precios={'Sí' if req.aplicar_precio else 'No'}).",
    )
    conn.commit()
    conn.close()
    return {"success": True, "updated": updated}


@router.post("/proyecciones/{proy_id}/designar")
def designar_por_gerente_comercial(proy_id: int, req: DesignarGerenciaRequest, request: Request):
    conn = get_db()
    cursor = conn.cursor()
    proy = cursor.execute("SELECT * FROM proyecciones_comerciales WHERE id = ?", (proy_id,)).fetchone()
    if not proy:
        conn.close()
        raise HTTPException(404, "Proyección no encontrada.")
    if proy["estado"] == "APROBADO_DIRECTORIO":
        conn.close()
        raise HTTPException(409, "Esta proyección ya fue aprobada por el Directorio.")

    sums = cursor.execute(
        "SELECT COALESCE(SUM(cantidad_proyectada), 0), COALESCE(SUM(monto_total), 0) FROM proyeccion_comercial_items WHERE proyeccion_id = ?",
        (proy_id,),
    ).fetchone()
    if (sums[0] or 0) <= 0:
        conn.close()
        raise HTTPException(400, "Debes ingresar cantidades mayores a 0 antes de designar y enviar al Directorio.")

    now = _now_str()
    cursor.execute(
        """
        UPDATE proyecciones_comerciales
        SET estado = 'DESIGNADO_GERENCIA',
            gerente_comercial = ?,
            fecha_designacion = ?,
            comentario_gerencia = ?,
            updated_at = ?
        WHERE id = ?
        """,
        (req.gerente_comercial.strip() or "Gerente Comercial", now, req.comentario or "", now, proy_id),
    )
    _log_proy_event(
        cursor,
        proy_id,
        "DESIGNAR_GERENCIA",
        req.gerente_comercial.strip() or "Gerente Comercial",
        "GERENTE_COMERCIAL",
        req.comentario or "Cantidades y precios unitarios designados por el Gerente Comercial para aprobación del Directorio.",
    )
    conn.commit()
    conn.close()
    log_audit(req.gerente_comercial, "PROYECCION_COMERCIAL", "DESIGNAR_GERENCIA", {"proyeccion_id": proy_id, "monto": sums[1]})
    return {"success": True, "estado": "DESIGNADO_GERENCIA", "fecha_designacion": now}


@router.post("/proyecciones/{proy_id}/aprobar")
def aprobar_por_directorio(proy_id: int, req: AprobarDirectorioRequest, request: Request):
    conn = get_db()
    cursor = conn.cursor()
    proy = cursor.execute("SELECT * FROM proyecciones_comerciales WHERE id = ?", (proy_id,)).fetchone()
    if not proy:
        conn.close()
        raise HTTPException(404, "Proyección no encontrada.")

    now = _now_str()
    cursor.execute(
        """
        UPDATE proyecciones_comerciales
        SET estado = 'APROBADO_DIRECTORIO',
            aprobado_por_directorio = ?,
            acta_directorio = ?,
            fecha_aprobacion = ?,
            comentario_directorio = ?,
            updated_at = ?
        WHERE id = ?
        """,
        (req.aprobado_por_directorio.strip() or "Directorio Ejecutivo", req.acta_directorio or "", now, req.comentario or "", now, proy_id),
    )

    synced_items = 0
    if req.sincronizar_presupuesto_oficial:
        esc = cursor.execute(
            "SELECT id FROM presupuesto_escenarios WHERE gestion_id = ? AND tipo_escenario = 'OFICIAL' ORDER BY aprobado DESC, id ASC LIMIT 1",
            (proy["gestion_id"],),
        ).fetchone()
        if esc:
            esc_id = esc["id"]
            regs = cursor.execute("SELECT id, cuota_anual_base FROM regionales ORDER BY id ASC").fetchall()
            tot_cuota = sum(float(r["cuota_anual_base"] or 0) for r in regs)
            if tot_cuota > 0:
                reg_weights = [(r["id"], float(r["cuota_anual_base"] or 0) / tot_cuota) for r in regs]
            else:
                reg_weights = [(r["id"], 1.0 / len(regs)) for r in regs] if regs else [(1, 1.0)]

            items = cursor.execute(
                "SELECT producto_id, cantidad_proyectada, precio_unitario_designado, meses_json FROM proyeccion_comercial_items WHERE proyeccion_id = ?",
                (proy_id,),
            ).fetchall()

            cursor.execute("DELETE FROM presupuesto_items WHERE escenario_id = ?", (esc_id,))
            for it in items:
                try:
                    meses = json.loads(it["meses_json"] or "[]")
                except Exception:
                    meses = []
                if len(meses) != 12:
                    base_m = (it["cantidad_proyectada"] or 0) / 12.0
                    meses = [base_m] * 12

                prc = float(it["precio_unitario_designado"] or 0)
                for mf in range(1, 13):
                    qty_m = float(meses[mf - 1] or 0)
                    for reg_id, w in reg_weights:
                        q_reg = round(qty_m * w, 2)
                        val_reg = round(q_reg * prc, 2)
                        cursor.execute(
                            """
                            INSERT INTO presupuesto_items
                            (escenario_id, producto_id, regional_id, mes_fiscal, cantidad, precio, valorizacion, crecimiento_pct)
                            VALUES (?, ?, ?, ?, ?, ?, ?, 0)
                            """,
                            (esc_id, it["producto_id"], reg_id, mf, q_reg, prc, val_reg),
                        )
                        synced_items += 1

    _log_proy_event(
        cursor,
        proy_id,
        "APROBAR_DIRECTORIO",
        req.aprobado_por_directorio.strip() or "Directorio",
        "DIRECTORIO",
        (req.comentario or "Aprobado por el Directorio.") + (f" [Acta: {req.acta_directorio}]" if req.acta_directorio else ""),
    )
    conn.commit()
    conn.close()
    log_audit(req.aprobado_por_directorio, "PROYECCION_COMERCIAL", "APROBAR_DIRECTORIO", {
        "proyeccion_id": proy_id, "acta": req.acta_directorio, "synced_items": synced_items
    })
    return {"success": True, "estado": "APROBADO_DIRECTORIO", "fecha_aprobacion": now, "synced_items": synced_items}


@router.post("/proyecciones/{proy_id}/observar")
def observar_por_directorio(proy_id: int, req: ObservarDirectorioRequest):
    conn = get_db()
    cursor = conn.cursor()
    proy = cursor.execute("SELECT id FROM proyecciones_comerciales WHERE id = ?", (proy_id,)).fetchone()
    if not proy:
        conn.close()
        raise HTTPException(404, "Proyección no encontrada.")
    now = _now_str()
    cursor.execute(
        """
        UPDATE proyecciones_comerciales
        SET estado = 'OBSERVADO',
            aprobado_por_directorio = ?,
            comentario_directorio = ?,
            updated_at = ?
        WHERE id = ?
        """,
        (req.revisor.strip() or "Directorio", req.comentario, now, proy_id),
    )
    _log_proy_event(cursor, proy_id, "OBSERVAR_DIRECTORIO", req.revisor.strip() or "Directorio", "DIRECTORIO", req.comentario)
    conn.commit()
    conn.close()
    log_audit(req.revisor, "PROYECCION_COMERCIAL", "OBSERVAR_DIRECTORIO", {"proyeccion_id": proy_id, "comentario": req.comentario})
    return {"success": True, "estado": "OBSERVADO"}


@router.post("/proyecciones/{proy_id}/reabrir")
def reabrir_proyeccion(proy_id: int, request: Request):
    conn = get_db()
    cursor = conn.cursor()
    now = _now_str()
    cursor.execute("UPDATE proyecciones_comerciales SET estado = 'BORRADOR', updated_at = ? WHERE id = ?", (now, proy_id))
    _log_proy_event(cursor, proy_id, "REABRIR", _actor(request, "Gerente Comercial"), "GERENTE_COMERCIAL", "Proyección reabierta a Borrador para ajustes.")
    conn.commit()
    conn.close()
    return {"success": True, "estado": "BORRADOR"}


@router.delete("/proyecciones/{proy_id}")
def delete_proyeccion(proy_id: int, request: Request):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM proyeccion_aprobaciones_log WHERE proyeccion_id = ?", (proy_id,))
    cursor.execute("DELETE FROM proyeccion_comercial_items WHERE proyeccion_id = ?", (proy_id,))
    n = cursor.execute("DELETE FROM proyecciones_comerciales WHERE id = ?", (proy_id,)).rowcount
    conn.commit()
    conn.close()
    if not n:
        raise HTTPException(404, "Proyección no encontrada.")
    log_audit(_actor(request, "Admin"), "PROYECCION_COMERCIAL", "DELETE", {"proyeccion_id": proy_id})
    return {"success": True}
