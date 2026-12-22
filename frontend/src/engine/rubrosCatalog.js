export const MESES_CALENDARIO = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

export const MESES_FISCALES = [
  'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre',
  'Octubre', 'Noviembre', 'Diciembre', 'Enero', 'Febrero', 'Marzo'
];

export const FUTURE_LABELS = [
  '2026-Abr', '2026-May', '2026-Jun', '2026-Jul', '2026-Ago', '2026-Sep',
  '2026-Oct', '2026-Nov', '2026-Dic', '2027-Ene', '2027-Feb', '2027-Mar'
];

export const RUBROS_CATALOG = {
  farmaceutico: {
    key: 'farmaceutico',
    nombre: 'Farmacéutico y Salud',
    sector: 'Farmacéutico',
    icono: '💊',
    moneda: 'Bs.',
    empresa_ejemplo: 'Laboratorios PharmaCorp S.A.',
    slogan: 'Planificación Farmacéutica & Forecasting IA',
    descripcion: 'Medicamentos éticos, OTC, cardiometabólicos, respiratorios, cadenas de farmacias y hospitales.',
    labels: {
      label_formato: 'Forma farmacéutica / Formato',
      label_atributo: 'Molécula / Principio activo',
      label_clasificacion: 'Clase Terapéutica ATC',
      label_core: 'CORE (Estratégico)',
    },
    tendencias_guia: [
      {
        titulo: 'Auge de Tratamientos Crónicos y Preventivos',
        impacto: 'Alto (+11% anual)',
        detalle: 'Los consumidores priorizan compra recurrente mensual en antihipertensivos, antidiabéticos y vitaminas neuroprotectoras. Conviene asegurar cero quiebres de stock.',
      },
      {
        titulo: 'Picos Invernales Marcados (Mayo a Agosto)',
        impacto: 'Estacional (+38% en invierno)',
        detalle: 'Antibióticos, antigripales y broncodilatadores duplican rotación en otoño-invierno. La IA recomienda adelantar compras e inventario en Abril.',
      },
      {
        titulo: 'Migración a Cadenas y Presentaciones Ahorro',
        impacto: 'Medio (+8% share cadenas)',
        detalle: 'El comprador busca cajas de tratamiento completo (x30 o x60 comprimidos) con mejor precio por unidad en cadenas de farmacias.',
      },
    ],
    productos: [
      ['SKU-101', 'Paracetamol Forte 1g', 'Línea Ética', 'Analgésicos', 'Comprimidos', 1, 'Paracetamol', 'Caja x 20 comp.', 'N02BE01', 18.50, 7.20],
      ['SKU-102', 'Amoxicilina + Ác. Clavulánico 875/125', 'Línea Ética', 'Antibióticos', 'Comprimidos Rec.', 1, 'Amoxicilina + Clav.', 'Caja x 14 comp.', 'J01CR02', 72.00, 28.50],
      ['SKU-103', 'Losartán Potásico 50mg', 'Línea Cardiometabólica', 'Antihipertensivos', 'Comprimidos', 1, 'Losartán', 'Caja x 30 comp.', 'C09CA01', 42.00, 14.80],
      ['SKU-104', 'Ibuprofeno Suspensión 100mg/5ml', 'Línea Pediátrica', 'Antiinflamatorios', 'Suspensión Oral', 0, 'Ibuprofeno', 'Frasco x 120 ml', 'M01AE01', 24.50, 9.10],
      ['SKU-105', 'Azitromicina 500mg', 'Línea Ética', 'Antibióticos', 'Comprimidos', 1, 'Azitromicina', 'Caja x 3 comp.', 'J01FA10', 38.00, 13.50],
      ['SKU-106', 'Omeprazol 20mg Gastro', 'Línea Gastrointestinal', 'Antiulcerosos', 'Cápsulas', 1, 'Omeprazol', 'Caja x 28 cáp.', 'A02BC01', 31.00, 10.20],
      ['SKU-107', 'Atorvastatina 20mg', 'Línea Cardiometabólica', 'Hipolipemiantes', 'Comprimidos', 1, 'Atorvastatina', 'Caja x 30 comp.', 'C10AA05', 55.00, 19.40],
      ['SKU-108', 'Metformina Clorhidrato 850mg', 'Línea Cardiometabólica', 'Antidiabéticos', 'Comprimidos', 1, 'Metformina', 'Caja x 60 comp.', 'A10BA02', 34.00, 11.80],
      ['SKU-109', 'Ceftriaxona 1g IM/IV', 'Línea Hospitalaria', 'Cefalosporinas', 'Inyectable', 0, 'Ceftriaxona', 'Vial x 1 ampolla', 'J01DD04', 45.00, 18.00],
      ['SKU-110', 'Salbutamol Aerosol 100mcg', 'Línea Respiratoria', 'Broncodilatadores', 'Inhalador', 1, 'Salbutamol', 'Inhalador 200 dosis', 'R03AC02', 39.50, 14.30],
      ['SKU-111', 'Complejo B Neuro Forte', 'Línea OTC', 'Vitaminas', 'Cápsulas Blandas', 0, 'Vitaminas B1-B6-B12', 'Caja x 30 cáp.', 'A11DB01', 28.00, 8.50],
      ['SKU-112', 'Loratadina 10mg Antialérgico', 'Línea Respiratoria', 'Antihistamínicos', 'Comprimidos', 0, 'Loratadina', 'Caja x 20 comp.', 'R06AX13', 16.00, 5.20],
    ],
    clientes: [
      ['CLI-001', 'Cadena Farmacorp S.A.', 'Cadenas Farmacéuticas', 1, 'Cliente A (Estratégico)'],
      ['CLI-002', 'Farmacias Chávez Corporativo', 'Cadenas Farmacéuticas', 1, 'Cliente A (Estratégico)'],
      ['CLI-003', 'Clínica Foianini', 'Instituciones Privadas', 1, 'Cliente B (Institucional)'],
      ['CLI-004', 'Farmacias Bolivia Red La Paz', 'Cadenas Farmacéuticas', 2, 'Cliente A (Estratégico)'],
      ['CLI-005', 'Hospital Obrero CNS', 'Seguridad Social', 2, 'Cliente A (Licitaciones)'],
      ['CLI-006', 'Droguería Mayorista Central', 'Distribuidores Mayoristas', 2, 'Cliente B (Distribuidor)'],
      ['CLI-007', 'Farmacias San Elías CBB', 'Farmacias Independientes', 3, 'Cliente B (Independiente)'],
      ['CLI-008', 'Clínica Los Olivos', 'Instituciones Privadas', 3, 'Cliente C (Clínica)'],
      ['CLI-009', 'Farmacia San Agustín Sucre', 'Farmacias Independientes', 4, 'Cliente C (Independiente)'],
      ['CLI-010', 'Distribuidora del Sur Tarija', 'Distribuidores Mayoristas', 5, 'Cliente C (Distribuidor)'],
    ],
    mercado: [
      ['2026-03', 'Mercado Analgésicos', 'Analgésicos', 'Paracetamol', 'Paracetamol Forte (Propia)', 'Laboratorio Propio', 45000, 832500, 31.5, 34.2, 108.5],
      ['2026-03', 'Mercado Analgésicos', 'Analgésicos', 'Paracetamol', 'Kitadol', 'Competidor A', 38000, 722000, 26.6, 29.6, 97.4],
      ['2026-03', 'Mercado Antibióticos', 'Penicilinas', 'Amoxicilina', 'Amox Clav (Propia)', 'Laboratorio Propio', 18500, 1332000, 28.0, 31.8, 112.0],
      ['2026-03', 'Mercado Cardiovascular', 'Antihipertensivos', 'Losartán', 'Losartán 50mg (Propia)', 'Laboratorio Propio', 34000, 1428000, 36.2, 33.5, 105.4],
      ['2026-03', 'Mercado Gastrointestinal', 'Antiulcerosos', 'Omeprazol', 'Omeprazol 20mg (Propia)', 'Laboratorio Propio', 52000, 1612000, 41.0, 39.5, 106.8],
    ],
  },
  alimentos: {
    key: 'alimentos',
    nombre: 'Alimentos y Bebidas',
    sector: 'Alimentos y Bebidas',
    icono: '🥤',
    moneda: 'Bs.',
    empresa_ejemplo: 'Alimentos & Bebidas Del Valle S.A.',
    slogan: 'Planificación Comercial Alimentos & IA',
    descripcion: 'Bebidas, lácteos, jugos, snacks, despensa básica, supermercados, tiendas de barrio y restaurantes.',
    labels: {
      label_formato: 'Envase / Tipo de Empaque',
      label_atributo: 'Sabor / Ingrediente Principal',
      label_clasificacion: 'Familia Alimenticia',
      label_core: 'Producto Estrella (Alta Rotación)',
    },
    tendencias_guia: [
      {
        titulo: 'Preferencia por Bebidas Naturales y Sin Azúcar',
        impacto: 'Alto (+14% anual)',
        detalle: 'El consumidor joven y familiar está migrando hacia jugos 100% fruta, aguas saborizadas y lácteos deslactosados. Excelente margen para innovar.',
      },
      {
        titulo: 'Formatos Familiares Ahorro vs. Consumo Individual',
        impacto: 'Alto (+10% en supermercados)',
        detalle: 'En fin de mes crecen los envases de 2L–3L y packs familiares en supermercados, mientras en tiendas de barrio lideran formatos personales de rápida rotación.',
      },
      {
        titulo: 'Picos en Verano y Fiestas de Fin de Año (Oct–Ene)',
        impacto: 'Estacional (+35% calor/fiestas)',
        detalle: 'Bebidas refrescantes, aguas, gaseosas y snacks alcanzan su mayor demanda entre Octubre y Enero. Conviene asegurar capacidad logística desde Septiembre.',
      },
    ],
    productos: [
      ['ALM-101', 'Jugo Natural Naranja 1 Litro', 'Bebidas y Jugos', 'Jugos Naturales', 'Tetra Pak', 1, 'Naranja 100% Exprimida', 'Caja Tetra x 1L', 'BEB-JUG', 12.50, 5.40],
      ['ALM-102', 'Agua Mineral Sin Gas 2 Litros', 'Bebidas y Jugos', 'Aguas de Mesa', 'Botella PET', 1, 'Agua Manantial', 'Pack x 6 Botellas 2L', 'BEB-AGU', 32.00, 13.80],
      ['ALM-103', 'Leche Entera UHT Larga Vida 1L', 'Lácteos y Derivados', 'Leches Líquidas', 'Tetra Brik', 1, 'Leche Fresca Pasteurizada', 'Bolsa/Caja 1L', 'LAC-LEC', 8.50, 4.60],
      ['ALM-104', 'Yogurt Griego Frutilla 1 Kg', 'Lácteos y Derivados', 'Yogures', 'Botella Plástica', 1, 'Cultivos Probióticos + Frutilla', 'Botella x 1 Kg', 'LAC-YOG', 18.00, 8.20],
      ['ALM-105', 'Gaseosa Sabor Cola Familiar 2.5L', 'Bebidas y Jugos', 'Gaseosas', 'Botella Retornable', 1, 'Extracto Cola', 'Botella PET 2.5L', 'BEB-GAS', 14.00, 6.10],
      ['ALM-106', 'Aceite Vegetal Girasol 900 ml', 'Abarrotes y Despensa', 'Aceites Comestibles', 'Botella PET', 1, '100% Girasol Refinado', 'Botella x 900 ml', 'ABA-ACE', 15.50, 8.90],
      ['ALM-107', 'Avena Instantánea Integral 500g', 'Cereales y Desayuno', 'Cereales', 'Bolsa Doypack', 0, 'Hojuelas de Avena', 'Doypack x 500g', 'CER-AVE', 11.00, 4.50],
      ['ALM-108', 'Café Molido Tostado Gourmet 250g', 'Cereales y Desayuno', 'Infusiones y Café', 'Empaque Al Vacío', 1, 'Arábica Altura', 'Paquete x 250g', 'CER-CAF', 36.00, 15.20],
      ['ALM-109', 'Galletas Integrales con Semillas', 'Snacks y Galletas', 'Galletas Saludables', 'Paquete Multipack', 0, 'Trigo Integral y Chía', 'Pack x 6 unidades', 'SNA-GAL', 16.50, 7.10],
      ['ALM-110', 'Bebida Energizante Citrus 500ml', 'Bebidas y Jugos', 'Isotónicos y Energía', 'Lata Aluminio', 1, 'Cafeína + Taurina + Vit B', 'Lata x 500 ml', 'BEB-ENE', 13.00, 4.90],
      ['ALM-111', 'Queso Mozzarella Laminado 500g', 'Lácteos y Derivados', 'Quesos Madurados', 'Termoformado', 0, 'Leche Entera Seleccionada', 'Bandeja x 500g', 'LAC-QUE', 38.00, 19.50],
      ['ALM-112', 'Papas Fritas Artesanales 180g', 'Snacks y Galletas', 'Snacks Salados', 'Bolsa Metalizada', 0, 'Papa Nativa + Sal Marina', 'Bolsa x 180g', 'SNA-PAP', 14.50, 5.80],
    ],
    clientes: [
      ['CLI-A01', 'Supermercados Hipermaxi S.A.', 'Supermercados', 1, 'Cuenta Clave A'],
      ['CLI-A02', 'Supermercados Fidalga', 'Supermercados', 1, 'Cuenta Clave A'],
      ['CLI-A03', 'Grupo Gastronómico HORECA SCZ', 'Restaurantes y Hoteles', 1, 'Institucional B'],
      ['CLI-A04', 'Supermercados Ketal La Paz', 'Supermercados', 2, 'Cuenta Clave A'],
      ['CLI-A05', 'Distribuidora Mayorista El Alto', 'Mayoristas de Abarrotes', 2, 'Mayorista A'],
      ['CLI-A06', 'Red Tiendas de Barrio Andina', 'Canal Tradicional', 2, 'Tradicional B'],
      ['CLI-A07', 'IC Norte Supermercados CBB', 'Supermercados', 3, 'Cuenta Clave A'],
      ['CLI-A08', 'Catering & Eventos Cochabamba', 'Restaurantes y Hoteles', 3, 'Institucional C'],
      ['CLI-A09', 'Comercializadora Chuquisaca', 'Mayoristas de Abarrotes', 4, 'Mayorista B'],
      ['CLI-A10', 'Autoservicio Central Tarija', 'Canal Tradicional', 5, 'Tradicional C'],
    ],
    mercado: [
      ['2026-03', 'Bebidas Naturales', 'Jugos 1L', 'Naranja', 'Jugo Natural 1L (Propia)', 'Laboratorio Propio', 62000, 775000, 35.0, 36.8, 113.4],
      ['2026-03', 'Bebidas Naturales', 'Jugos 1L', 'Naranja', 'Del Frutal Competidor', 'Competidor Bebidas A', 48000, 576000, 27.1, 27.3, 98.2],
      ['2026-03', 'Lácteos', 'Yogures Familiares', 'Frutilla', 'Yogurt Griego 1Kg (Propia)', 'Laboratorio Propio', 39000, 702000, 33.2, 35.5, 109.6],
      ['2026-03', 'Desayuno Gourmet', 'Café Tostado', 'Arábica', 'Café Gourmet 250g (Propia)', 'Laboratorio Propio', 21000, 756000, 29.8, 34.0, 111.0],
      ['2026-03', 'Abarrotes', 'Aceites', 'Girasol', 'Aceite Girasol 900ml (Propia)', 'Laboratorio Propio', 54000, 837000, 31.0, 30.4, 101.5],
    ],
  },
  retail: {
    key: 'retail',
    nombre: 'Supermercado y Consumo Masivo',
    sector: 'Consumo Masivo / Retail',
    icono: '🛒',
    moneda: 'Bs.',
    empresa_ejemplo: 'Distribuidora Consumo Masivo S.A.',
    slogan: 'Retail Intelligence & Pronóstico de Demanda',
    descripcion: 'Cuidado del hogar, detergentes, higiene personal, limpieza y artículos de reposición semanal.',
    labels: {
      label_formato: 'Presentación / Tamaño',
      label_atributo: 'Fragancia / Variedad',
      label_clasificacion: 'Pasillo / Categoría Góndola',
      label_core: 'SKU Clave (Canasta Básica)',
    },
    tendencias_guia: [
      {
        titulo: 'Auge de Recargas Económicas (Doypack) en Hogar',
        impacto: 'Alto (+16% volumen)',
        detalle: 'Las familias prefieren bolsas de recarga económica en detergentes líquidos, suavizantes y jabones, reduciendo gasto por litro hasta un 20%.',
      },
      {
        titulo: 'Compra Quincenal Concentrada',
        impacto: 'Recurrente',
        detalle: 'Los días 1 al 5 y 15 al 18 de cada mes concentran el 55% de la facturación mensual. Las promociones 3x2 rinden mejor en esas ventanas.',
      },
      {
        titulo: 'Higiene y Cuidado Personal con Valor Agregado',
        impacto: 'Medio (+9% margen)',
        detalle: 'Shampoos sin sal, cremas dermatológicas y papel doble hoja premium sostienen márgenes altos con baja sensibilidad a subidas leves de precio.',
      },
    ],
    productos: [
      ['RET-101', 'Detergente en Polvo Floral 2 Kg', 'Cuidado del Hogar', 'Detergentes Ropa', 'Bolsa 2 Kg', 1, 'Floral Activo', 'Bolsa x 2 Kg', 'HOG-DET', 34.00, 16.50],
      ['RET-102', 'Lavavajillas Concentrado Limón 750ml', 'Cuidado del Hogar', 'Lavavajillas', 'Botella Dosificadora', 1, 'Limón Antibacterial', 'Envase x 750 ml', 'HOG-LAV', 16.00, 6.80],
      ['RET-103', 'Papel Higiénico Doble Hoja Pack x12', 'Papelería Hogar', 'Papel Higiénico', 'Empaque Familiar', 1, 'Extra Suave Aloe', 'Paquete x 12 rollos', 'PAP-HIG', 38.50, 19.20],
      ['RET-104', 'Shampoo Reparación Keratina 400ml', 'Higiene Personal', 'Cuidado Capilar', 'Frasco 400ml', 1, 'Keratina + Argán', 'Frasco x 400 ml', 'HIG-SHA', 29.00, 11.40],
      ['RET-105', 'Suavizante de Ropa Brisa Primavera 1.8L', 'Cuidado del Hogar', 'Suavizantes', 'Doypack Recarga', 1, 'Cápsulas Perfume', 'Doypack x 1.8L', 'HOG-SUA', 26.00, 11.50],
      ['RET-106', 'Jabón Líquido Corporal Avena 500ml', 'Higiene Personal', 'Jabones', 'Frasco con Bomba', 0, 'Avena & Miel', 'Frasco x 500 ml', 'HIG-JAB', 22.00, 8.90],
      ['RET-107', 'Desinfectante Pisos Lavanda 2L', 'Cuidado del Hogar', 'Limpiadores', 'Bidón 2L', 1, 'Amonio Cuaternario', 'Bidón x 2 Litros', 'HOG-DES', 19.50, 7.80],
      ['RET-108', 'Pasta Dental Triple Protección 150g', 'Higiene Personal', 'Cuidado Oral', 'Tubo Laminado', 1, 'Flúor + Menta', 'Caja Tubo 150g', 'HIG-ORA', 15.00, 5.90],
      ['RET-109', 'Servilletas Mesa Blancas x200', 'Papelería Hogar', 'Servilletas', 'Paquete', 0, 'Celulosa Pura', 'Pack x 200 hojas', 'PAP-SER', 11.50, 5.10],
      ['RET-110', 'Desodorante Aerosol Invisible 150ml', 'Higiene Personal', 'Desodorantes', 'Aerosol', 1, '48h Sin Manchas', 'Lata x 150 ml', 'HIG-DES', 27.00, 10.60],
      ['RET-111', 'Toallas Húmedas Bebé Pack x80', 'Cuidado Infantil', 'Higiene Bebé', 'Paquete con Tapa', 0, 'Hipoalergénico', 'Pack x 80 unid.', 'INF-TOA', 18.50, 7.90],
      ['RET-112', 'Limpiavidrios Multiuso Gatillo 500ml', 'Cuidado del Hogar', 'Limpiadores', 'Atomizador', 0, 'Secado Rápido', 'Gatillo x 500 ml', 'HOG-VID', 14.00, 5.50],
    ],
    clientes: [
      ['CLI-R01', 'Cadena Hipermaxi Nacional', 'Autoservicios', 1, 'Cuenta Clave A'],
      ['CLI-R02', 'Mayorista Mercado Abasto SCZ', 'Mercados Mayoristas', 1, 'Mayorista A'],
      ['CLI-R03', 'Supermercados Fidalga', 'Autoservicios', 1, 'Cuenta Clave A'],
      ['CLI-R04', 'Ketal Hipermercados La Paz', 'Autoservicios', 2, 'Cuenta Clave A'],
      ['CLI-R05', 'Distribuidora Uyustus Mayorista', 'Mercados Mayoristas', 2, 'Mayorista A'],
      ['CLI-R06', 'Minimarkets Express Red LPZ', 'Minimarkets', 2, 'Canal Moderno B'],
      ['CLI-R07', 'IC Norte Cochabamba', 'Autoservicios', 3, 'Cuenta Clave A'],
      ['CLI-R08', 'Mayorista La Cancha CBB', 'Mercados Mayoristas', 3, 'Mayorista B'],
      ['CLI-R09', 'Autoservicio SAS Sucre', 'Autoservicios', 4, 'Cuenta Regional B'],
      ['CLI-R10', 'Comercial del Sur Tarija', 'Mercados Mayoristas', 5, 'Mayorista C'],
    ],
    mercado: [
      ['2026-03', 'Cuidado Ropa', 'Detergentes', 'Floral', 'Detergente 2Kg (Propia)', 'Laboratorio Propio', 49000, 1666000, 34.0, 35.2, 110.2],
      ['2026-03', 'Cuidado Ropa', 'Detergentes', 'Limón', 'Marca Competidora X', 'Competidor Hogar', 41000, 1353000, 28.5, 28.6, 97.8],
      ['2026-03', 'Papel Hogar', 'Higiénicos', 'Doble Hoja', 'Papel Pack x12 (Propia)', 'Laboratorio Propio', 37000, 1424500, 32.1, 33.9, 107.5],
      ['2026-03', 'Higiene Capilar', 'Shampoo', 'Keratina', 'Shampoo Keratina (Propia)', 'Laboratorio Propio', 28000, 812000, 29.4, 31.8, 112.4],
    ],
  },
  tecnologia: {
    key: 'tecnologia',
    nombre: 'Tecnología, Celulares y Electrónica',
    sector: 'Tecnología y Electrónica',
    icono: '💻',
    moneda: 'USD',
    empresa_ejemplo: 'TechWorld Importaciones S.A.',
    slogan: 'Planificación Comercial Tech & Pronósticos IA',
    descripcion: 'Smartphones, laptops, accesorios, monitores, redes, audio y tiendas de electrónica.',
    labels: {
      label_formato: 'Tipo de Dispositivo / Formato',
      label_atributo: 'Procesador / Especificación Clave',
      label_clasificacion: 'Gama / Familia Tecnológica',
      label_core: 'Flagship / Alta Demanda',
    },
    tendencias_guia: [
      {
        titulo: 'Alta Rotación en Accesorios de Margen Superior',
        impacto: 'Alto (+22% margen bruto)',
        detalle: 'Auriculares inalámbricos, cargadores rápidos GaN y SSDs generan el mayor margen porcentual y se venden en combo junto a laptops y celulares.',
      },
      {
        titulo: 'Picos por Regreso a Clases (Feb–Mar) y Fin de Año (Nov–Dic)',
        impacto: 'Estacional (+45% en campaña)',
        detalle: 'Black Friday, Navidad y vuelta a clases universitarias disparan laptops y tablets. Hay que cerrar órdenes de importación 60 días antes.',
      },
      {
        titulo: 'Equipos Gama Media con IA y Almacenamiento 256GB+',
        impacto: 'Tendencia Dominante',
        detalle: 'El consumidor descarta equipos de 64GB/128GB y busca gama media-alta con batería de carga rápida y 8GB–16GB de RAM.',
      },
    ],
    productos: [
      ['TEC-101', 'Smartphone 5G 256GB Pantalla AMOLED', 'Telefonía Móvil', 'Smartphones Gama Media', 'Smartphone 6.7"', 1, '8GB RAM / 256GB / 50MP', 'Caja Sellada + Cargador', 'MOB-MID', 285.00, 210.00],
      ['TEC-102', 'Laptop Ultrabook Core i5 16GB SSD 512GB', 'Computación', 'Laptops Trabajo/Estudio', 'Portátil 15.6" FHD', 1, 'Core i5 / 16GB / 512GB NVMe', 'Caja Unidad', 'CMP-LAP', 620.00, 475.00],
      ['TEC-103', 'Auriculares Inalámbricos ANC Bluetooth', 'Audio y Accesorios', 'Auriculares TWS', 'In-Ear Estuche Carga', 1, 'Cancelación Activa Ruido', 'Blíster Retail', 'AUD-TWS', 48.00, 21.00],
      ['TEC-104', 'Monitor IPS 27 Pulgadas 100Hz Full HD', 'Computación', 'Monitores', 'Pantalla LED 27"', 1, 'IPS 100Hz HDMI/DP', 'Caja Unidad', 'CMP-MON', 165.00, 118.00],
      ['TEC-105', 'Tablet 11" 128GB + Lápiz Óptico', 'Tablets y Movilidad', 'Tablets Educativas', 'Tablet 11"', 1, 'Octa-Core / 128GB / WiFi', 'Caja Kit Stylus', 'MOB-TAB', 230.00, 165.00],
      ['TEC-106', 'Disco Sólido SSD NVMe M.2 1TB Gen4', 'Componentes y Storage', 'Almacenamiento', 'M.2 2280', 1, 'Lectura 5000 MB/s', 'Blíster Unidad', 'STG-SSD', 74.00, 46.00],
      ['TEC-107', 'Router WiFi 6 Dual Band Gigabit Mesh', 'Redes y Conectividad', 'Routers Hogar/Oficina', 'Router 4 Antenas', 0, 'AX3000 WiFi 6', 'Caja Unidad', 'NET-W6', 62.00, 38.00],
      ['TEC-108', 'Cargador Rápido GaN 65W USB-C Doble', 'Audio y Accesorios', 'Cargadores y Cables', 'Adaptador Pared', 1, 'GaN 65W Power Delivery', 'Caja Retail', 'ACC-GAN', 29.00, 12.50],
      ['TEC-109', 'Impresora Multifunción Sistema Continuo WiFi', 'Oficina e Impresión', 'Impresoras Tinta', 'Multifunción A4', 0, 'Tanque Tinta / WiFi', 'Caja + 4 Tintas', 'OFI-IMP', 195.00, 145.00],
      ['TEC-110', 'Smartwatch Deportivo GPS AMOLED', 'Wearables', 'Relojes Inteligentes', 'Reloj 1.43"', 1, 'GPS + Ritmo Cardíaco', 'Caja Unidad', 'WEA-SMW', 85.00, 49.00],
      ['TEC-111', 'Teclado Mecánico Inalámbrico RGB', 'Periféricos', 'Teclados y Mouse', 'Formato TKL', 0, 'Switches Táctiles BT/2.4G', 'Caja Unidad', 'PER-TEC', 54.00, 29.00],
      ['TEC-112', 'Cámara Seguridad WiFi 360° 2K Exterior', 'Smart Home', 'Videovigilancia', 'Domo IP65', 0, 'Visión Nocturna Color IA', 'Caja Unidad', 'SMH-CAM', 45.00, 24.00],
    ],
    clientes: [
      ['CLI-T01', 'Megatienda Dismac Electrónica', 'Retail Electro', 1, 'Cuenta Clave A'],
      ['CLI-T02', 'Tienda Amiga Retail SCZ', 'Retail Electro', 1, 'Cuenta Clave A'],
      ['CLI-T03', 'Corporación Bancaria & IT', 'Empresas / B2B', 1, 'Corporativo A'],
      ['CLI-T04', 'Galería Tecnológica Eloy Salmón', 'Mayoristas Tech', 2, 'Mayoristas A'],
      ['CLI-T05', 'Universidad Privada Red Campus', 'Educación / B2B', 2, 'Institucional B'],
      ['CLI-T06', 'Compucenter Store La Paz', 'Tiendas Especializadas', 2, 'Especializado B'],
      ['CLI-T07', 'Electrohogar Cochabamba', 'Retail Electro', 3, 'Cuenta Regional A'],
      ['CLI-T08', 'Integradores IT del Valle', 'Empresas / B2B', 3, 'Corporativo B'],
      ['CLI-T09', 'TecnoSur Tienda Sucre', 'Tiendas Especializadas', 4, 'Regional C'],
      ['CLI-T10', 'Digital Store Tarija', 'Tiendas Especializadas', 5, 'Regional C'],
    ],
    mercado: [
      ['2026-03', 'Smartphones', 'Gama Media 5G', '256GB', 'Smartphone 5G 256GB (Propia)', 'Laboratorio Propio', 3200, 912000, 32.0, 33.4, 115.0],
      ['2026-03', 'Laptops', 'Ultrabooks 15.6', 'Core i5 16GB', 'Ultrabook i5 (Propia)', 'Laboratorio Propio', 1450, 899000, 29.5, 31.2, 111.5],
      ['2026-03', 'Audio TWS', 'Auriculares ANC', 'Bluetooth', 'Auriculares ANC (Propia)', 'Laboratorio Propio', 6800, 326400, 38.0, 40.1, 118.2],
    ],
  },
  ferreteria: {
    key: 'ferreteria',
    nombre: 'Ferretería, Construcción e Industrial',
    sector: 'Ferretería y Construcción',
    icono: '🧱',
    moneda: 'Bs.',
    empresa_ejemplo: 'Ferretera & Materiales Constructor S.A.',
    slogan: 'Planificación de Materiales, Obras & IA',
    descripcion: 'Pinturas, herramientas eléctricas, cemento, tuberías PVC, cables eléctricos y constructoras.',
    labels: {
      label_formato: 'Unidad de Venta / Empaque',
      label_atributo: 'Material / Norma Técnica',
      label_clasificacion: 'Rubro de Obra',
      label_core: 'Material Crítico (Alta Rotación)',
    },
    tendencias_guia: [
      {
        titulo: 'Impulso en Remodelación de Vivienda y Autoconstrucción',
        impacto: 'Alto (+13% pinturas y acabados)',
        detalle: 'Las familias invierten más en impermeabilizantes, pinturas látex lavables y luminarias LED de bajo consumo.',
      },
      {
        titulo: 'Temporada Seca = Pico Máximo de Obra (Mayo a Octubre)',
        impacto: 'Estacional (+30% época seca)',
        detalle: 'Durante los meses sin lluvias aumentan fuertemente el cemento, fierro, tuberías y herramientas; en época de lluvias lideran impermeabilizantes.',
      },
      {
        titulo: 'Herramientas Inalámbricas a Batería 20V',
        impacto: 'Crecimiento Rápido (+19%)',
        detalle: 'Maestros y talleres están reemplazando taladros con cable por kits inalámbricos de batería intercambiable.',
      },
    ],
    productos: [
      ['FER-101', 'Pintura Látex Lavable Exterior 18 Litros', 'Pinturas y Acabados', 'Pinturas Arquitectónicas', 'Balde 18L', 1, 'Acrílico Antihongos', 'Balde x 18 Litros', 'OBR-PIN', 385.00, 215.00],
      ['FER-102', 'Taladro Percutor Inalámbrico 20V + 2 Baterías', 'Herramientas', 'Herramientas Eléctricas', 'Maletín Kit', 1, 'Brushless 20V Litio', 'Maletín + Accesorios', 'HER-ELE', 540.00, 330.00],
      ['FER-103', 'Cemento Portland Estructural Bolsa 50 Kg', 'Obra Gruesa', 'Cementos y Morteros', 'Bolsa Papel Kraft', 1, 'IP-30 Alta Resistencia', 'Bolsa x 50 Kg', 'OBR-CEM', 56.00, 44.50],
      ['FER-104', 'Impermeabilizante Techos Elastómero 20 Kg', 'Pinturas y Acabados', 'Impermeabilizantes', 'Balde 20 Kg', 1, 'Membrana Líquida Fibrada', 'Balde x 20 Kg', 'OBR-IMP', 420.00, 235.00],
      ['FER-105', 'Tubo PVC Desagüe Sanitario 4 Pulgadas x 6m', 'Plomería y Agua', 'Tuberías PVC', 'Barra 6 metros', 1, 'PVC Norma ASTM', 'Tubo 4" x 6m', 'PLO-PVC', 92.00, 55.00],
      ['FER-106', 'Rollo Cable Eléctrico Cu 2.5 mm² x 100m', 'Electricidad', 'Conductores Eléctricos', 'Rollo 100m', 1, 'Cobre Electrolítico PVC', 'Rollo x 100 metros', 'ELE-CAB', 310.00, 205.00],
      ['FER-107', 'Amoladora Angular 4.5" 900W Profesional', 'Herramientas', 'Herramientas Eléctricas', 'Caja Unidad', 1, '900W 11000 RPM', 'Caja + Guarda', 'HER-AMO', 320.00, 195.00],
      ['FER-108', 'Panel Luminaria LED Embutir 18W Luz Día', 'Electricidad', 'Iluminación LED', 'Caja Individual', 0, 'LED 6500K Ahorro', 'Pack Unidad 18W', 'ELE-LED', 28.00, 12.00],
      ['FER-109', 'Juego Llaves Combinadas Cromo Vanadio 12 Pzs', 'Herramientas', 'Herramientas Manuales', 'Estuche Lona', 0, 'Acero Cr-V Milimétrico', 'Set x 12 piezas', 'HER-MAN', 145.00, 78.00],
      ['FER-110', 'Cerradura Seguridad Puerta Principal Doble Pin', 'Cerrajería', 'Cerraduras', 'Caja Kit', 0, 'Acero Inoxidable', 'Caja + 5 Llaves', 'CER-SEG', 165.00, 88.00],
      ['FER-111', 'Disco de Corte Metal Fino 4.5" Pack x25', 'Abrasivos', 'Consumibles Taller', 'Caja x 25', 1, 'Óxido Aluminio 1.0mm', 'Caja x 25 discos', 'ABR-DIS', 85.00, 42.00],
      ['FER-112', 'Grifería Monocomando Cocina Acero Inox', 'Plomería y Agua', 'Griferías', 'Caja Unidad', 0, 'Cartucho Cerámico 35mm', 'Kit Instalación', 'PLO-GRI', 210.00, 112.00],
    ],
    clientes: [
      ['CLI-F01', 'Constructora & Condominios Del Oriente', 'Constructoras', 1, 'Obra Corporativa A'],
      ['CLI-F02', 'Ferretería Mayorista Monterrey SCZ', 'Ferreterías Mayoristas', 1, 'Mayorista A'],
      ['CLI-F03', 'Homecenter Fácil Construcción', 'Homecenters', 1, 'Retail Obra A'],
      ['CLI-F04', 'Ferreterías Unidas El Alto', 'Ferreterías Mayoristas', 2, 'Mayorista A'],
      ['CLI-F05', 'Empresa Constructora Andina S.R.L.', 'Constructoras', 2, 'Obra Corporativa A'],
      ['CLI-F06', 'ElectroFerretera San Pedro LPZ', 'Ferreterías Barrio', 2, 'Canal Técnico B'],
      ['CLI-F07', 'Centro Ferretero América CBB', 'Homecenters', 3, 'Retail Obra A'],
      ['CLI-F08', 'MetalMecánica Industrial Valle', 'Industria y Talleres', 3, 'Industrial B'],
      ['CLI-F09', 'Ferretería Central Sucre', 'Ferreterías Barrio', 4, 'Regional B'],
      ['CLI-F10', 'Materiales Guadalquivir Tarija', 'Ferreterías Mayoristas', 5, 'Regional C'],
    ],
    mercado: [
      ['2026-03', 'Pinturas', 'Látex Exterior', 'Acrílico', 'Pintura Látex 18L (Propia)', 'Laboratorio Propio', 8400, 3234000, 33.5, 35.0, 112.1],
      ['2026-03', 'Herramientas', 'Taladros 20V', 'Litio', 'Taladro 20V Kit (Propia)', 'Laboratorio Propio', 4100, 2214000, 30.8, 32.5, 116.4],
      ['2026-03', 'Impermeabilizantes', 'Techos', 'Elastómero', 'Impermeabilizante 20Kg (Propia)', 'Laboratorio Propio', 5200, 2184000, 37.0, 38.2, 109.0],
    ],
  },
  moda: {
    key: 'moda',
    nombre: 'Ropa, Calzado y Moda (Textil)',
    sector: 'Ropa, Calzado y Moda',
    icono: '👗',
    moneda: 'Bs.',
    empresa_ejemplo: 'Moda & Estilo Urbano S.A.',
    slogan: 'Planificación de Colecciones, Retail & IA',
    descripcion: 'Prendas casuales, ropa deportiva, calzado, accesorios, tiendas propias y ventas por catálogo/online.',
    labels: {
      label_formato: 'Talla / Tipo de Prenda',
      label_atributo: 'Tela / Material Principal',
      label_clasificacion: 'Colección / Temporada',
      label_core: 'Básico Infaltable (Best Seller)',
    },
    tendencias_guia: [
      {
        titulo: 'Dominio del Estilo Athleisure y Ropa Cómoda Versátil',
        impacto: 'Alto (+18% anual)',
        detalle: 'Conjuntos deportivos urbanos, zapatillas casuales y básicos de algodón pima lideran la recompra todo el año.',
      },
      {
        titulo: 'Cambio de Colección Primavera-Verano vs. Otoño-Invierno',
        impacto: 'Crítico en Inventario',
        detalle: 'Liquidar stock de temporada al final del trimestre evita capital inmovilizado; básicos (jeans, poleras) mantienen flujo continuo.',
      },
      {
        titulo: 'Picos Fuertes en Día de la Madre (Mayo) y Navidad (Dic)',
        impacto: 'Estacional (+50% en Mayo y Dic)',
        detalle: 'Son los dos meses estrella del rubro moda. Conviene preparar packs regalo y tallas completas M y L.',
      },
    ],
    productos: [
      ['MOD-101', 'Jean Denim Clásico Stretch Unisex', 'Básicos Todo el Año', 'Pantalones Jeans', 'Tallas 28–38', 1, 'Denim Algodón + Elastano', 'Unidad Etiquetada', 'COL-BAS', 195.00, 82.00],
      ['MOD-102', 'Polera Básica Algodón Pima Premium', 'Básicos Todo el Año', 'Poleras y Tops', 'Tallas S–XL', 1, '100% Algodón Pima', 'Empaque Individual', 'COL-BAS', 89.00, 32.00],
      ['MOD-103', 'Zapatilla Urbana Deportiva Ultraligera', 'Calzado', 'Calzado Deportivo', 'Tallas 36–43', 1, 'Malla Transpirable + EVA', 'Caja Par Calzado', 'CAL-URB', 290.00, 130.00],
      ['MOD-104', 'Chaqueta Impermeable Rompevientos', 'Otoño - Invierno', 'Abrigos y Chaquetas', 'Tallas S–XL', 1, 'Nylon Térmico Impermeable', 'Percha + Funda', 'COL-INV', 260.00, 110.00],
      ['MOD-105', 'Canguro / Hoodie Oversize Frisa', 'Otoño - Invierno', 'Sudaderas', 'Tallas S–XL', 1, 'Algodón Frisado Pesado', 'Unidad', 'COL-INV', 175.00, 72.00],
      ['MOD-106', 'Camisa Oxford Ejecutiva Slim Fit', 'Línea Formal Casual', 'Camisas', 'Tallas S–XXL', 1, 'Algodón Oxford Fácil Plancha', 'Caja / Percha', 'COL-FOR', 165.00, 68.00],
      ['MOD-107', 'Conjunto Deportivo Legging + Top DryFit', 'Línea Athleisure', 'Ropa Fitness', 'Tallas XS–L', 1, 'Microfibra DryFit UV', 'Set 2 Piezas', 'ATH-FIT', 180.00, 74.00],
      ['MOD-108', 'Botín Cuero Casual Suela Antideslizante', 'Calzado', 'Calzado Cuero', 'Tallas 37–44', 0, 'Cuero Genuino Vacuno', 'Caja Par', 'CAL-CUE', 360.00, 175.00],
      ['MOD-109', 'Vestido Casual Verano Lino Fresco', 'Primavera - Verano', 'Vestidos', 'Tallas S–L', 0, 'Mezcla Lino Viscosa', 'Unidad', 'COL-VER', 210.00, 88.00],
      ['MOD-110', 'Mochila Urbana Porta Laptop Impermeable', 'Accesorios', 'Bolsos y Mochilas', 'Única 15.6"', 1, 'Poliéster Oxford 900D', 'Unidad', 'ACC-MOC', 145.00, 56.00],
      ['MOD-111', 'Pack x3 Medias Deportivas Algodón', 'Accesorios', 'Ropa Interior y Medias', 'Talla Única', 0, 'Algodón Peinado', 'Pack x 3 Pares', 'ACC-MED', 42.00, 15.00],
      ['MOD-112', 'Cinturón Cuero Reversible Hebilla Metal', 'Accesorios', 'Marroquinería', 'Tallas M–XL', 0, 'Cuero Doble Faz', 'Caja Regalo', 'ACC-CIN', 95.00, 36.00],
    ],
    clientes: [
      ['CLI-M01', 'Boutique Flagship Mall Ventura SCZ', 'Tiendas Propias', 1, 'Tienda A'],
      ['CLI-M02', 'Multitiendas Moda Center SCZ', 'Tiendas Departamentales', 1, 'Cuenta Clave A'],
      ['CLI-M03', 'Canal E-Commerce & Redes Nacional', 'Venta Online', 1, 'Digital Directo A'],
      ['CLI-M04', 'Sucursal Megacenter La Paz', 'Tiendas Propias', 2, 'Tienda A'],
      ['CLI-M05', 'Distribuidora Mayorista Textil LPZ', 'Mayoristas Moda', 2, 'Mayorista B'],
      ['CLI-M06', 'Catálogo Vendedoras Directas LPZ', 'Venta por Catálogo', 2, 'Red Directa B'],
      ['CLI-M07', 'Tienda Paseo Aranjuez Cochabamba', 'Tiendas Propias', 3, 'Tienda A'],
      ['CLI-M08', 'Boutiques Asociadas del Valle', 'Multimarca', 3, 'Multimarca B'],
      ['CLI-M09', 'Galería Moda Sucre', 'Multimarca', 4, 'Regional C'],
      ['CLI-M10', 'Punto Moda Tarija', 'Multimarca', 5, 'Regional C'],
    ],
    mercado: [
      ['2026-03', 'Moda Casual', 'Jeans', 'Denim Stretch', 'Jean Clásico (Propia)', 'Laboratorio Propio', 14500, 2827500, 31.0, 33.2, 110.8],
      ['2026-03', 'Calzado Urbano', 'Sneakers', 'Ultraligero', 'Zapatilla Urbana (Propia)', 'Laboratorio Propio', 9800, 2842000, 28.5, 30.4, 114.5],
      ['2026-03', 'Athleisure', 'Conjuntos Fitness', 'DryFit', 'Set Fitness (Propia)', 'Laboratorio Propio', 11200, 2016000, 35.2, 36.8, 117.0],
    ],
  },
  agro: {
    key: 'agro',
    nombre: 'Agroindustria, Veterinaria e Insumos',
    sector: 'Agroindustria y Veterinaria',
    icono: '🌾',
    moneda: 'USD',
    empresa_ejemplo: 'AgroCampo Insumos & Nutrición S.A.',
    slogan: 'Planificación Agrícola, Pecuaria & IA',
    descripcion: 'Semillas, fertilizantes foliares, alimento balanceado, sanidad animal y cooperativas agrícolas.',
    labels: {
      label_formato: 'Envase / Presentación Campo',
      label_atributo: 'Composición / Ingrediente Activo',
      label_clasificacion: 'Cultivo / Especie Destino',
      label_core: 'Insumo Estratégico de Campaña',
    },
    tendencias_guia: [
      {
        titulo: 'Bioestimulantes y Nutrición Foliar de Alto Rendimiento',
        impacto: 'Alto (+17% campaña agrícola)',
        detalle: 'Productores buscan mayor tonelaje por hectárea frente a variaciones climáticas mediante fertilizantes foliares y bioestimulantes.',
      },
      {
        titulo: 'Calendario de Siembra Verano (Oct–Dic) e Invierno (Abr–Jun)',
        impacto: 'Estacionalidad Agrícola Clave',
        detalle: 'Las dos campañas agrícolas definen los picos de compra de semillas y fertilizantes; nutrición animal mantiene demanda mensual constante.',
      },
    ],
    productos: [
      ['AGR-101', 'Fertilizante Foliar NPK + Microelementos 20L', 'Nutrición Vegetal', 'Fertilizantes Foliares', 'Bidón 20L', 1, 'NPK 20-20-20 Quelatado', 'Bidón x 20 Litros', 'VEG-FOL', 95.00, 52.00],
      ['AGR-102', 'Semilla Híbrida Maíz Alto Rendimiento Bolsa', 'Semillas', 'Cultivos Extensivos', 'Bolsa 60.000 sem.', 1, 'Híbrido Tolerante Sequía', 'Bolsa x 20 Kg', 'SEM-MAI', 140.00, 88.00],
      ['AGR-103', 'Bioestimulante Enraizante Algas Marinas 5L', 'Nutrición Vegetal', 'Bioinsumos', 'Galón 5L', 1, 'Extracto Ascophyllum', 'Bidón x 5 Litros', 'VEG-BIO', 68.00, 31.00],
      ['AGR-104', 'Alimento Balanceado Engorde Bovino 40 Kg', 'Nutrición Animal', 'Alimentos Balanceados', 'Saco 40 Kg', 1, 'Proteína 18% + Minerales', 'Saco x 40 Kg', 'ANI-BAL', 24.00, 16.50],
      ['AGR-105', 'Sal Mineralizada Ganadera Fosfatada 25 Kg', 'Nutrición Animal', 'Suplementos Minerales', 'Bolsa 25 Kg', 1, 'Fósforo 8% + Oligoelem.', 'Saco x 25 Kg', 'ANI-MIN', 29.00, 17.20],
      ['AGR-106', 'Antiparasitario Veterinario Larga Acción 500ml', 'Sanidad Animal', 'Antiparasitarios', 'Frasco 500ml', 1, 'Ivermectina 3.15%', 'Frasco x 500 ml', 'SAN-ANT', 46.00, 21.00],
      ['AGR-107', 'Complejo Vitamínico Inyectable ADE 250ml', 'Sanidad Animal', 'Vitaminas Pecuarias', 'Frasco 250ml', 0, 'Vitaminas A-D3-E', 'Frasco x 250 ml', 'SAN-VIT', 22.00, 9.80],
      ['AGR-108', 'Inoculante Biológico Soya Pack Vejiga', 'Semillas', 'Tratamiento Semilla', 'Caja Dosis', 1, 'Bradyrhizobium Alta Conc.', 'Pack 40 Dosis', 'SEM-INO', 58.00, 27.00],
      ['AGR-109', 'Alimento Premium Mascotas Adultos 15 Kg', 'Línea Pet Shop', 'Alimento Mascotas', 'Bolsa 15 Kg', 1, 'Pollo y Arroz 26% Prot.', 'Bolsa x 15 Kg', 'PET-ALI', 38.00, 21.50],
      ['AGR-110', 'Coadyuvante Agrícola Siliconado 1 Litro', 'Protección Cultivos', 'Coadyuvantes', 'Frasco 1L', 0, 'Organosiliconado', 'Botella x 1 Litro', 'PRO-COA', 25.00, 11.00],
      ['AGR-111', 'Mochila Fumigadora Eléctrica Batería 20L', 'Equipos de Campo', 'Pulverización', 'Caja Unidad', 0, 'Batería Litio 12V 8Ah', 'Caja Completa', 'EQU-FUM', 72.00, 43.00],
      ['AGR-112', 'Desinfectante Bioseguridad Granjas 5L', 'Sanidad Animal', 'Bioseguridad', 'Bidón 5L', 0, 'Glutaraldehído + Amonio', 'Bidón x 5 Litros', 'SAN-BIO', 35.00, 16.00],
    ],
    clientes: [
      ['CLI-G01', 'Asociación Productores del Norte SCZ', 'Grandes Productores', 1, 'Agroindustrial A'],
      ['CLI-G02', 'Casa Agrícola Montero & Este', 'Agroveterinarias', 1, 'Distribuidor A'],
      ['CLI-G03', 'Estancias Ganaderas Beni-SCZ', 'Ganadería', 1, 'Pecuario A'],
      ['CLI-G04', 'Cooperativa Agropecuaria Altiplano', 'Cooperativas', 2, 'Institucional B'],
      ['CLI-G05', 'Red PetShops & Veterinarias LPZ', 'Veterinarias Urbanas', 2, 'Canal Pet B'],
      ['CLI-G06', 'Insumos Hortícolas Yungas', 'Agroveterinarias', 2, 'Regional B'],
      ['CLI-G07', 'Avícola & Lechería Del Valle CBB', 'Granjas Intensivas', 3, 'Pecuario A'],
      ['CLI-G08', 'Agroveterinaria Quillacollo', 'Agroveterinarias', 3, 'Distribuidor B'],
      ['CLI-G09', 'Productores Frutícolas Chuquisaca', 'Cooperativas', 4, 'Regional C'],
      ['CLI-G10', 'Bodegas & Viñedos Agro Tarija', 'Vitivinícola', 5, 'Especializado B'],
    ],
    mercado: [
      ['2026-03', 'Nutrición Vegetal', 'Foliares', 'NPK', 'Foliar NPK 20L (Propia)', 'Laboratorio Propio', 7800, 741000, 34.0, 36.2, 114.8],
      ['2026-03', 'Nutrición Animal', 'Sales Minerales', 'Fosfatada', 'Sal Mineral 25Kg (Propia)', 'Laboratorio Propio', 19500, 565500, 38.0, 39.1, 108.5],
      ['2026-03', 'Pet Shop', 'Alimento Perros', 'Adultos 15Kg', 'Alimento Mascotas 15Kg (Propia)', 'Laboratorio Propio', 12400, 471200, 29.5, 31.0, 116.2],
    ],
  },
};

export function buildCustomRubro(nombreRubro, empresaNombre = '', moneda = 'Bs.', lineasCsv = '') {
  const cleanName = (nombreRubro || 'Comercio General').trim();
  let lineas = (lineasCsv || '').split(',').map(x => x.trim()).filter(Boolean);
  if (!lineas.length) {
    lineas = ['Línea Principal', 'Línea Premium', 'Línea Económica', 'Complementos'];
  }
  const prefix = (cleanName.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 3)) || 'PRD';
  const preciosDemo = [45, 85, 120, 32, 65, 150, 28, 95, 55, 190, 38, 75];
  const productos = preciosDemo.map((prc, i) => {
    const lin = lineas[i % lineas.length];
    return [
      `${prefix}-${101 + i}`,
      `Producto ${cleanName} #${i + 1} (${lin})`,
      lin,
      `Categoría ${lin}`,
      'Unidad Comercial',
      i < 7 ? 1 : 0,
      `Atributo ${lin}`,
      'Presentación Estándar',
      `CLS-0${i + 1}`,
      prc,
      Number((prc * 0.46).toFixed(2)),
    ];
  });

  const clientes = [
    ['CLI-C01', `Mayorista Principal ${cleanName}`, 'Canal Mayorista', 1, 'Cliente A (Estratégico)'],
    ['CLI-C02', 'Cadena Comercial Oriente', 'Cadenas y Retail', 1, 'Cliente A (Estratégico)'],
    ['CLI-C03', 'Cuenta Corporativa Empresarial', 'Corporativo B2B', 1, 'Cliente B'],
    ['CLI-C04', 'Distribuidora Regional La Paz', 'Canal Mayorista', 2, 'Cliente A'],
    ['CLI-C05', 'Punto de Venta Directo LPZ', 'Venta Directa', 2, 'Cliente B'],
    ['CLI-C06', 'Comercializadora El Alto', 'Canal Tradicional', 2, 'Cliente B'],
    ['CLI-C07', 'Distribuidora Central Cochabamba', 'Canal Mayorista', 3, 'Cliente A'],
    ['CLI-C08', 'Tienda Asociada del Valle', 'Cadenas y Retail', 3, 'Cliente C'],
    ['CLI-C09', 'Representaciones Chuquisaca', 'Canal Tradicional', 4, 'Cliente C'],
    ['CLI-C10', 'Distribuidora del Sur Tarija', 'Canal Mayorista', 5, 'Cliente C'],
  ];

  const mercado = [
    ['2026-03', `Mercado ${lineas[0]}`, lineas[0], 'Segmento Líder', `${productos[0][1]} (Propia)`, 'Laboratorio Propio', 15000, 15000 * productos[0][9], 34.5, 36.0, 112.5],
    ['2026-03', `Mercado ${lineas[0]}`, lineas[0], 'Segmento Líder', 'Competidor Principal A', 'Competidor A', 12500, 12500 * productos[0][9] * 0.95, 28.7, 29.0, 98.4],
  ];

  return {
    key: 'personalizado',
    nombre: cleanName,
    sector: cleanName,
    icono: '🏢',
    moneda: moneda || 'Bs.',
    empresa_ejemplo: empresaNombre || `Empresa ${cleanName} S.A.`,
    slogan: `Planificación Comercial · ${cleanName}`,
    descripcion: `Configuración personalizada adaptada para ${cleanName}.`,
    labels: {
      label_formato: 'Formato / Unidad de Venta',
      label_atributo: 'Característica / Atributo Principal',
      label_clasificacion: 'Familia / Clasificación',
      label_core: 'Producto Estrella (Estratégico)',
    },
    tendencias_guia: [
      {
        titulo: `Enfoque en Productos Estrella de ${cleanName}`,
        impacto: 'Alto impacto en margen',
        detalle: 'El 80% de la utilidad proviene de los artículos estratégicos de mayor rotación. Asegura disponibilidad continua en tus territorios clave.',
      },
      {
        titulo: 'Equilibrio entre Precio Unitario Competitivo y Recompra',
        impacto: 'Crecimiento Sostenido',
        detalle: 'Los clientes valoran precios claros aprobados por Gerencia y Directorio junto con entregas oportunas y combos por volumen.',
      },
    ],
    productos,
    clientes,
    mercado,
  };
}

export function matchRubroForSector(sectorStr) {
  const s = (sectorStr || '').toLowerCase();
  if (s.includes('aliment') || s.includes('bebida') || s.includes('gastro')) return RUBROS_CATALOG.alimentos;
  if (s.includes('retail') || s.includes('masivo') || s.includes('super')) return RUBROS_CATALOG.retail;
  if (s.includes('tecno') || s.includes('electr') || s.includes('celu')) return RUBROS_CATALOG.tecnologia;
  if (s.includes('ferret') || s.includes('constru') || s.includes('industr')) return RUBROS_CATALOG.ferreteria;
  if (s.includes('ropa') || s.includes('moda') || s.includes('calzado') || s.includes('textil')) return RUBROS_CATALOG.moda;
  if (s.includes('agro') || s.includes('veterin') || s.includes('campo')) return RUBROS_CATALOG.agro;
  if (s.includes('farma') || s.includes('salud') || s.includes('medic')) return RUBROS_CATALOG.farmaceutico;
  return buildCustomRubro(sectorStr || 'Comercio General');
}
