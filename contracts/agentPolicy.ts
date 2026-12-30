/** Política del entorno agéntico de Terreta Hub. El Ágora es de solo lectura. */

export const SITE_ORIGIN = 'https://www.terretahub.com';

export const DIRECTORY_CATEGORY_SLUGS = [
  'emprendimiento',
  'tecnologia',
  'salud',
  'arte',
  'entretenimiento',
  'publico',
] as const;

export const AGORA_WRITE_TOOLS = [
  'comentar_en_agora',
  'publicar_en_agora',
  'responder_en_agora',
  'editar_post_agora',
  'editar_en_agora',
  'borrar_en_agora',
  'like_agora',
  'dislike_agora',
] as const;

export const AGENT_POLICY = {
  version: 'agentes.v2',
  lectura:
    'Los agentes pueden leer todo lo público: artículos, mapa, directorio, proyectos, eventos, perfiles y el Ágora.',
  escritura_permitida: ['eventos', 'proyectos', 'entidades_juridicas'] as const,
  agora: {
    lectura: true,
    escritura: false,
    regla:
      'El Ágora es estrictamente de solo lectura para agentes externos. Publicar, responder, editar o escribir en el Ágora es 100 % humano.',
  },
  claim: {
    obligatorio: true,
    auto_claim: false,
    regla:
      'Toda alta agéntica devuelve un Claim Link. La persona humana lo abre y lo completa a mano. El agente nunca reclama un perfil ni una empresa.',
  },
  copy: 'Terreta Hub (terretahub.com) no está afiliada a Terreta Business Hub S.L.',
} as const;

export const isAgoraWriteTool = (name: string): boolean =>
  (AGORA_WRITE_TOOLS as readonly string[]).includes(name) ||
  /agora/i.test(name) && /coment|public|respond|edit|escrib|post|like|dislike|crear/i.test(name);

export const isAgoraWritePath = (parts: string[]): boolean => {
  if (!parts.length) return false;
  if (parts[0] === 'agora' || parts[0] === 'feed') return parts.length > 1 || parts[0] === 'agora';
  return false;
};

export const claimLinkFor = (kind: 'perfil' | 'entidad' | 'evento' | 'proyecto' | 'borrador', id: string): string => {
  if (kind === 'perfil') return `${SITE_ORIGIN}/p/${encodeURIComponent(id)}`;
  if (kind === 'entidad') return `${SITE_ORIGIN}/directorio/${encodeURIComponent(id)}`;
  if (kind === 'evento') return `${SITE_ORIGIN}/directorio/evento/${encodeURIComponent(id)}`;
  if (kind === 'proyecto') return `${SITE_ORIGIN}/proyecto/${encodeURIComponent(id)}`;
  return `${SITE_ORIGIN}/reclamar/${encodeURIComponent(id)}`;
};
