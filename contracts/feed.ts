/** Feed vertical normalizado para la web y la app móvil jugable. */

export interface FeedAuthor {
  id: string;
  nombre: string;
  usuario: string | null;
  avatar: string | null;
}

export interface FeedZone {
  id: number;
  nombre: string;
}

export interface AgoraFeedCard {
  id: string;
  tipo: 'agora_post';
  contenido: string;
  creado_en: string;
  autor: FeedAuthor;
  zona: FeedZone | null;
  categoria: string | null;
  tags: string[];
  imagenes: string[];
  video: string | null;
  enlace: string | null;
  likes: number;
  dislikes: number;
  comentarios: number;
  ruta: string;
}

export interface ActivityItem {
  id: string;
  tipo: 'agora_post' | 'quedada' | 'cita_directorio' | 'entidad';
  titulo: string;
  creado_en: string | null;
  ruta: string;
}
