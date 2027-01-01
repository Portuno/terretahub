export const ECOSYSTEM_READ_TOOLS = [
  'listar_zonas',
  'buscar_entidades',
  'ver_entidad',
  'buscar_citas_directorio',
  'ver_cita_directorio',
  'feed_agora',
  'actividad_reciente',
  'ver_perfil',
  'listar_nodos',
  'contrato_slopornot',
  'listar_items_curados',
  'ver_item_curado',
  'listar_corrientes',
  'listar_articulos',
  'ver_articulo',
  'guia_alta_evento',
  'guia_alta_proyecto',
  'guia_alta_entidad',
  'ver_borrador_alta',
] as const;

export const ECOSYSTEM_AUTH_READ_TOOLS = ['progreso_territorial'] as const;

export const ECOSYSTEM_WRITE_TOOLS = [
  'registrar_item_curado',
  'enviar_alta_evento',
  'enviar_alta_proyecto',
  'enviar_alta_entidad',
] as const;

const readAnno = { readOnlyHint: true, openWorldHint: false };
const writeAnno = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };

const toolSchema = (
  name: string,
  description: string,
  properties: Record<string, unknown>,
  write = false
) => ({
  name,
  description,
  inputSchema: { type: 'object', properties, additionalProperties: false },
  annotations: write ? writeAnno : readAnno,
});

export const ECOSYSTEM_TOOL_LIST = [
  toolSchema('listar_zonas', 'Lista la rejilla territorial 6×6: zonas, subzonas y centroides públicos.', {}),
  toolSchema('buscar_entidades', 'Busca fichas publicadas del directorio por zona, subzona, categoría, tipo o texto.', {
    texto: { type: 'string' },
    zona: { type: 'string' },
    zona_id: { type: 'number' },
    subzona_id: { type: 'number' },
    categoria: { type: 'string' },
    tipo: { type: 'string' },
    limite: { type: 'number' },
  }),
  toolSchema('ver_entidad', 'Devuelve la ficha detallada de una entidad publicada del directorio.', {
    id: { type: 'string' },
  }),
  toolSchema('buscar_citas_directorio', 'Busca citas publicadas del directorio. No tienen inscripción.', {
    texto: { type: 'string' },
    zona: { type: 'string' },
    zona_id: { type: 'number' },
    subzona_id: { type: 'number' },
    categoria: { type: 'string' },
    desde: { type: 'string' },
    hasta: { type: 'string' },
    limite: { type: 'number' },
  }),
  toolSchema('ver_cita_directorio', 'Muestra una cita publicada del directorio por id.', {
    id: { type: 'string' },
  }),
  toolSchema('feed_agora', 'Lee el Ágora en formato feed.v1, listo para un muro vertical visual y jugable.', {
    texto: { type: 'string' },
    zona: { type: 'string' },
    zona_id: { type: 'number' },
    tag: { type: 'string' },
    desde: { type: 'string' },
    limite: { type: 'number' },
  }),
  toolSchema('actividad_reciente', 'Resume actividad pública reciente: Ágora, quedadas, citas y fichas.', {
    limite: { type: 'number' },
  }),
  toolSchema('ver_perfil', 'Consulta un perfil público por usuario o id, sin correo ni datos privados.', {
    usuario: { type: 'string' },
    id: { type: 'string' },
  }),
  toolSchema('listar_nodos', 'Lista nodos públicos de la comunidad: perfiles visibles y entidades publicadas.', {
    limite: { type: 'number' },
  }),
  toolSchema('progreso_territorial', 'Progreso territorial, preferencias y Terris de la sesión actual.', {}),
  toolSchema('contrato_slopornot', 'Devuelve el contrato slopornot.v4: score 1–12, cuatro bandas, acciones y destinos.', {}),
  toolSchema('listar_items_curados', 'Lista ítems curados publicados compatibles con slopornot.v4.', {
    target_type: { type: 'string' },
    target_id: { type: 'string' },
    banda: { type: 'number' },
    limite: { type: 'number' },
  }),
  toolSchema('ver_item_curado', 'Muestra un ítem curado publicado por id.', {
    id: { type: 'string' },
  }),
  toolSchema(
    'listar_corrientes',
    'Lee las corrientes anónimas de los últimos 7 días: tema, peso 1–12, si sube o baja y cuántas personas votaron. Sin usuarios, textos ni enlaces.',
    {}
  ),
  toolSchema('listar_articulos', 'Lista artículos publicados del blog. El Ágora y el blog se leen; no se escriben desde el MCP.', {
    texto: { type: 'string' },
    limite: { type: 'number' },
  }),
  toolSchema('ver_articulo', 'Muestra un artículo publicado por id o slug.', {
    id: { type: 'string' },
    slug: { type: 'string' },
  }),
  toolSchema('guia_alta_evento', 'Devuelve el cuestionario Q&A para dar de alta un evento con los slugs de cats.', {}),
  toolSchema('guia_alta_proyecto', 'Devuelve el cuestionario Q&A para dar de alta un proyecto.', {}),
  toolSchema('guia_alta_entidad', 'Devuelve el cuestionario Q&A para dar de alta una entidad jurídica del directorio.', {}),
  toolSchema('ver_borrador_alta', 'Lee un borrador de alta por token del Claim Link. No lo reclama.', {
    token: { type: 'string' },
  }),
  toolSchema(
    'enviar_alta_evento',
    'Guarda un borrador oculto de evento y devuelve el Claim Link. Requiere clave de agente. No publica ni reclama.',
    {
      name: { type: 'string' },
      description: { type: 'string' },
      cats: { type: 'array' },
      ini: { type: 'string' },
      fin: { type: 'string' },
      lugar: { type: 'string' },
      zona: { type: 'string' },
      url: { type: 'string' },
    },
    true
  ),
  toolSchema(
    'enviar_alta_proyecto',
    'Guarda un borrador oculto de proyecto y devuelve el Claim Link. Requiere clave de agente. No publica ni reclama.',
    {
      name: { type: 'string' },
      slogan: { type: 'string' },
      description: { type: 'string' },
      need_summary: { type: 'string' },
    },
    true
  ),
  toolSchema(
    'enviar_alta_entidad',
    'Guarda un borrador oculto de entidad jurídica y devuelve el Claim Link. Rechaza personas físicas. No reclama.',
    {
      name: { type: 'string' },
      tipo: { type: 'string' },
      cats: { type: 'array' },
      description: { type: 'string' },
      ambito: { type: 'string' },
      url: { type: 'string' },
      dir: { type: 'string' },
      zona: { type: 'string' },
    },
    true
  ),
  toolSchema(
    'registrar_item_curado',
    'Registra o actualiza un ítem slopornot.v4. Requiere la clave de ecosistema, no una sesión de usuario.',
    {
      id: { type: 'string' },
      score: { type: 'number' },
      banda: { type: 'number' },
      accion: { type: 'string' },
      comentario: { type: 'string' },
      tags: { type: 'array' },
      fuente: { type: 'string' },
      target_type: { type: 'string' },
      target_id: { type: 'string' },
      titulo: { type: 'string' },
      url: { type: 'string' },
    },
    true
  ),
];

export const ECOSYSTEM_RESOURCES = [
  { uri: 'terreta://directorio/rejilla', name: 'Rejilla 6×6', mimeType: 'application/json' },
  { uri: 'terreta://agora/feed', name: 'Feed Ágora', mimeType: 'application/json' },
  { uri: 'terreta://actividad/reciente', name: 'Actividad reciente', mimeType: 'application/json' },
  { uri: 'terreta://ecosistema/slopornot', name: 'Contrato Slop or Not', mimeType: 'application/json' },
  { uri: 'terreta://ecosistema/curados', name: 'Ítems curados', mimeType: 'application/json' },
  { uri: 'terreta://ecosistema/corrientes', name: 'Corrientes anónimas', mimeType: 'application/json' },
  { uri: 'terreta://blog/articulos', name: 'Artículos publicados', mimeType: 'application/json' },
];
