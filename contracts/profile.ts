/** Perfil público, nodos de comunidad y progreso territorial. */

export interface PublicProfile {
  id: string;
  nombre: string;
  usuario: string;
  avatar: string | null;
  rol: string | null;
  visible_en_comunidad: boolean;
  link_bio: { ruta: string; publicado: boolean } | null;
  zona: { id: number; nombre: string } | null;
  actividad: {
    posts: Array<{ id: string; contenido: string; creado_en: string; ruta: string }>;
    proyectos: Array<{ id: string; nombre: string; frase: string | null; ruta: string }>;
  };
}

export interface CommunityNode {
  id: string;
  clase: 'perfil' | 'entidad';
  nombre: string;
  usuario: string | null;
  zona_id: number | null;
  ruta: string;
}

export interface TerritorialProgress {
  usuario_id: string;
  zona_id: number | null;
  zona: string | null;
  modo: string | null;
  intereses: string[];
  busca: string[];
  guardados: number;
  terris: {
    disponible: boolean;
    saldo: number | null;
    total_ganado: number | null;
    temas_completados: string[];
  };
}
