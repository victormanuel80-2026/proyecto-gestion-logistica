import {
  fallbackGetProyecciones,
  fallbackGetProyeccionDetail,
  fallbackCreateProyeccion,
  fallbackUpdateProyeccionItem,
  fallbackAplicarIaProyeccion,
  fallbackDesignarGerencia,
  fallbackAprobarDirectorio,
  fallbackObservarDirectorio,
  fallbackReabrirProyeccion,
  fallbackDeleteProyeccion,
  fallbackExplainForecast,
  fallbackExplainDashboard,
  fallbackExplainProyeccion,
  fallbackExplainPrecio,
  fallbackExplainOrdenItem,
  fallbackGetTendenciasConsumo,
  fallbackGetRubrosCatalogo,
  fallbackActivarRubro,
  fallbackAiSuggest,
  fallbackEnhanceCopilot,
} from "./engine/analyticsEngine";

const BASE_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";
let useClientV2Engine = false;

export function getActiveUserName() {
  try {
    return localStorage.getItem("erp_active_user") || "Lic. Carlos Montero (Gerente Comercial)";
  } catch {
    return "Gerente Comercial";
  }
}

export async function fetchApi(endpoint, options = {}) {
  try {
    const headers = {
      "X-User": getActiveUserName(),
      ...(options.headers || {}),
    };
    const res = await fetch(`${BASE_URL}${endpoint}`, { ...options, headers });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: res.statusText }));
      const errorObj = new Error(err.detail?.message || err.message || err.detail || "Error en la petición");
      errorObj.status = res.status;
      throw errorObj;
    }
    return await res.json();
  } catch (error) {
    if (error?.status !== 404) {
      console.error(`API Error on ${endpoint}:`, error);
    }
    throw error;
  }
}

async function withFallback(primaryFn, fallbackFn) {
  if (useClientV2Engine) {
    return fallbackFn();
  }
  try {
    return await primaryFn();
  } catch (err) {
    if (err?.status === 404 || !err?.status) {
      if (err?.status === 404) useClientV2Engine = true;
      return await fallbackFn();
    }
    throw err;
  }
}

export const api = {
  // Dashboard
  getDashboardSummary: (gestionId = 1, regionalId = null, linea = null) => {
    let url = `/dashboard/summary?gestion_id=${gestionId}`;
    if (regionalId) url += `&regional_id=${regionalId}`;
    if (linea) url += `&linea=${encodeURIComponent(linea)}`;
    return fetchApi(url);
  },

  // Productos
  getProductos: (linea = null, core = null, search = null) => {
    let url = `/productos?`;
    if (linea) url += `&linea=${encodeURIComponent(linea)}`;
    if (core !== null) url += `&core=${core}`;
    if (search) url += `&search=${encodeURIComponent(search)}`;
    return fetchApi(url);
  },

  createProducto: (data) => fetchApi("/productos", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  }),

  // Regionales & Clientes
  getRegionales: () => fetchApi("/regionales"),
  getClientes: (regId = null) => fetchApi(`/clientes${regId ? `?regional_id=${regId}` : ""}`),

  // Historico Ventas
  getHistoricoVentas: (prodId = null, regId = null, anio = null, limit = 50, offset = 0) => {
    let url = `/historico-ventas?limit=${limit}&offset=${offset}`;
    if (prodId) url += `&producto_id=${prodId}`;
    if (regId) url += `&regional_id=${regId}`;
    if (anio) url += `&anio=${anio}`;
    return fetchApi(url);
  },

  uploadExcelVentas: async (file) => {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch(`${BASE_URL}/excel/import`, {
      method: "POST",
      body: formData
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.detail?.message || err.message || "Error al importar Excel");
    }
    return await res.json();
  },

  downloadExcelTemplateUrl: `${BASE_URL}/excel/template`,

  // Presupuesto
  getPresupuestoMatriz: (gestionId = 1, escenario = "OFICIAL", regId = null, linea = null) => {
    let url = `/presupuesto/matriz?gestion_id=${gestionId}&escenario_tipo=${escenario}`;
    if (regId) url += `&regional_id=${regId}`;
    if (linea) url += `&linea=${encodeURIComponent(linea)}`;
    return fetchApi(url);
  },

  updatePresupuestoCelda: (data) => fetchApi("/presupuesto/actualizar-celda", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  }),

  // Orden x Item
  getPlanOrdenItem: (clienteId, productoId) => 
    fetchApi(`/planificacion-orden-item?cliente_id=${clienteId}&producto_id=${productoId}`),
  distributeOrdenItem: (data) => fetchApi("/planificacion-orden-item/distribuir", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  }),

  // Forecast & Solver
  getProductForecast: (productId, regId = null) => {
    let url = `/forecast/product/${productId}`;
    if (regId) url += `?regional_id=${regId}`;
    return fetchApi(url);
  },

  runSolver: (data) => fetchApi("/forecast/solver", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  }),

  // Mercado CUP
  getMercadoCup: (mercado = null) => {
    let url = `/mercado-cup`;
    if (mercado) url += `?mercado=${encodeURIComponent(mercado)}`;
    return fetchApi(url);
  },

  // Precios
  getHistorialPrecios: (prodId) => fetchApi(`/precios/historial/${prodId}`),
  simularPrecio: (data) => fetchApi("/precios/simular-y-guardar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  }),

  // Copilot IA & Sugerencias Contextuales
  askCopilot: async (query, context = null) => {
    try {
      const res = await fetchApi("/copilot/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, context })
      });
      return await fallbackEnhanceCopilot(fetchApi, query, res);
    } catch {
      return await fallbackEnhanceCopilot(fetchApi, query, null);
    }
  },
  aiSuggest: (payload) => withFallback(
    () => fetchApi("/ai/suggest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }),
    () => fallbackAiSuggest(fetchApi, payload)
  ),

  // Tendencias de Consumo IA & Multi-Rubro
  getTendenciasConsumo: (regionalId = null, linea = null) => {
    let url = `/ai/tendencias?`;
    if (regionalId) url += `regional_id=${regionalId}&`;
    if (linea) url += `linea=${encodeURIComponent(linea)}`;
    return withFallback(
      () => fetchApi(url),
      () => fallbackGetTendenciasConsumo(fetchApi, regionalId, linea)
    );
  },
  getRubrosCatalogo: () => withFallback(
    () => fetchApi("/rubros/catalogo"),
    () => fallbackGetRubrosCatalogo(fetchApi)
  ),
  activarRubro: (data) => withFallback(
    () => fetchApi("/rubros/activar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    }),
    () => fallbackActivarRubro(fetchApi, data)
  ),

  // Explicador Paso a Paso
  explainForecast: (productId, regionalId = null, modelName = null) => {
    let url = `/explicar/forecast?product_id=${productId}`;
    if (regionalId) url += `&regional_id=${regionalId}`;
    if (modelName) url += `&model_name=${encodeURIComponent(modelName)}`;
    return withFallback(
      () => fetchApi(url),
      () => fallbackExplainForecast(fetchApi, productId, regionalId, modelName)
    );
  },
  explainDashboard: (gestionId = 1, regionalId = null, linea = null) => {
    let url = `/explicar/dashboard?gestion_id=${gestionId}`;
    if (regionalId) url += `&regional_id=${regionalId}`;
    if (linea) url += `&linea=${encodeURIComponent(linea)}`;
    return withFallback(
      () => fetchApi(url),
      () => fallbackExplainDashboard(fetchApi, gestionId, regionalId, linea)
    );
  },
  explainProyeccion: (proyeccionId, productoId = null) => {
    let url = `/explicar/proyeccion?proyeccion_id=${proyeccionId}`;
    if (productoId) url += `&producto_id=${productoId}`;
    return withFallback(
      () => fetchApi(url),
      () => fallbackExplainProyeccion(fetchApi, proyeccionId, productoId)
    );
  },
  explainPrecio: (productId, newPrice, elasticity = -0.5) => withFallback(
    () => fetchApi(`/explicar/precio?product_id=${productId}&new_price=${newPrice}&elasticity=${elasticity}`),
    () => fallbackExplainPrecio(fetchApi, productId, newPrice, elasticity)
  ),
  explainOrdenItem: (clienteId, productoId, anualTarget, modo = "estacional") => withFallback(
    () => fetchApi(`/explicar/orden-item?cliente_id=${clienteId}&producto_id=${productoId}&anual_target=${anualTarget}&modo=${encodeURIComponent(modo)}`),
    () => fallbackExplainOrdenItem(fetchApi, clienteId, productoId, anualTarget, modo)
  ),

  // Proyecciones Comerciales (Cantidades x Precio Unitario · Gerencia -> Directorio)
  getProyecciones: () => withFallback(
    () => fetchApi("/proyecciones"),
    () => fallbackGetProyecciones(fetchApi)
  ),
  createProyeccion: (data) => withFallback(
    () => fetchApi("/proyecciones", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    }),
    () => fallbackCreateProyeccion(fetchApi, data)
  ),
  getProyeccionDetail: (proyId) => withFallback(
    () => fetchApi(`/proyecciones/${proyId}`),
    () => fallbackGetProyeccionDetail(fetchApi, proyId)
  ),
  updateProyeccionItem: (proyId, productoId, data) => withFallback(
    () => fetchApi(`/proyecciones/${proyId}/producto/${productoId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    }),
    () => fallbackUpdateProyeccionItem(fetchApi, proyId, productoId, data)
  ),
  aplicarIaProyeccion: (proyId, data) => withFallback(
    () => fetchApi(`/proyecciones/${proyId}/aplicar-ia`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    }),
    () => fallbackAplicarIaProyeccion(fetchApi, proyId, data)
  ),
  designarGerencia: (proyId, data) => withFallback(
    () => fetchApi(`/proyecciones/${proyId}/designar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    }),
    () => fallbackDesignarGerencia(fetchApi, proyId, data)
  ),
  aprobarDirectorio: (proyId, data) => withFallback(
    () => fetchApi(`/proyecciones/${proyId}/aprobar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    }),
    () => fallbackAprobarDirectorio(fetchApi, proyId, data)
  ),
  observarDirectorio: (proyId, data) => withFallback(
    () => fetchApi(`/proyecciones/${proyId}/observar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    }),
    () => fallbackObservarDirectorio(fetchApi, proyId, data)
  ),
  reabrirProyeccion: (proyId) => withFallback(
    () => fetchApi(`/proyecciones/${proyId}/reabrir`, { method: "POST" }),
    () => fallbackReabrirProyeccion(fetchApi, proyId)
  ),
  deleteProyeccion: (proyId) => withFallback(
    () => fetchApi(`/proyecciones/${proyId}`, { method: "DELETE" }),
    () => fallbackDeleteProyeccion(fetchApi, proyId)
  ),

  // Auditoria & Usuarios
  getAuditoriaLogs: () => fetchApi("/auditoria?limit=50"),
  getUsuarios: () => fetchApi("/usuarios"),

  // ==========================================
  // MOTOR CRUD GENÉRICO & CONFIGURACIÓN
  // ==========================================
  getEntities: () => fetchApi("/crud/entities"),
  getSchema: (entity) => fetchApi(`/crud/${entity}/schema`),
  listRows: (entity, params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") qs.append(k, v);
    });
    return fetchApi(`/crud/${entity}?${qs.toString()}`);
  },
  getRow: (entity, id) => fetchApi(`/crud/${entity}/${id}`),
  createRow: (entity, data) => fetchApi(`/crud/${entity}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  }),
  updateRow: (entity, id, data) => fetchApi(`/crud/${entity}/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  }),
  deleteRow: (entity, id, cascade = false) => fetchApi(`/crud/${entity}/${id}?cascade=${cascade}`, {
    method: "DELETE"
  }),
  bulkDelete: (entity, ids, cascade = false) => fetchApi(`/crud/${entity}/bulk-delete`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids, cascade })
  }),
  previewDependencies: (entity, ids) => fetchApi(`/crud/${entity}/dependencies`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids })
  }),

  // Presupuesto avanzado
  deletePresupuestoFila: (escenarioId, productoId, regionalId = null) => {
    let url = `/presupuesto/fila?escenario_id=${escenarioId}&producto_id=${productoId}`;
    if (regionalId) url += `&regional_id=${regionalId}`;
    return fetchApi(url, { method: "DELETE" });
  },
  copyEscenario: (data) => fetchApi("/presupuesto/escenarios/copiar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  }),
  bulkAdjustBudget: (data) => fetchApi("/presupuesto/ajuste-masivo", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  }),

  // Configuración de Empresa & Sector
  getConfig: () => fetchApi("/config"),
  saveConfig: (data) => fetchApi("/config", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  }),
  downloadBackupUrl: `${BASE_URL}/backup`,
  restoreBackup: async (file) => {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch(`${BASE_URL}/restore`, {
      method: "POST",
      body: formData
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: res.statusText }));
      throw new Error(err.detail?.message || err.detail || err.message || "Error al restaurar");
    }
    return await res.json();
  }
};
