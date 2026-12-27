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
] as const;

export const ECOSYSTEM_AUTH_READ_TOOLS = ['progreso_territorial'] as const;

export const ECOSYSTEM_WRITE_TOOLS = ['registrar_item_curado'] as const;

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
];
