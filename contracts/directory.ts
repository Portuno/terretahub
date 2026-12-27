/** Contratos públicos del directorio y del mapa territorial 6×6. */

export interface PublicZone {
  id: number;
  nombre: string;
  centroide: { lat: number | null; lon: number | null };
  subzonas: PublicSubzone[];
}

export interface PublicSubzone {
  zona_id: number;
  idx: number;
  nombre: string;
  centroide: { lat: number | null; lon: number | null };
}

export interface PublicEntityCard {
  id: string;
  nombre: string;
  tipo: string;
  ambito: string;
  categorias: string[];
  descripcion: string | null;
  url: string | null;
  tags: string[];
  zona_id: number | null;
  subzona_id: number | null;
  zona: string | null;
  subzona: string | null;
  ruta: string;
}

export interface PublicEntityDetail extends PublicEntityCard {
  rol: string | null;
  org: string | null;
  datos: Array<{ k: string; v: string }>;
  redes: Array<{ k: string; u: string }>;
  relaciones: string[];
  direccion: string | null;
  precision_geo: string | null;
  lat: number | null;
  lon: number | null;
  confianza: string;
  fuentes: string[];
}

export interface PublicDirectoryEvent {
  id: string;
  nombre: string;
  categorias: string[];
  descripcion: string | null;
  url: string | null;
  inicio: string | null;
  fin: string | null;
  lugar: string | null;
  zona_id: number | null;
  subzona_id: number | null;
  zona: string | null;
  subzona: string | null;
  recurrente: boolean;
  ruta: string;
  inscripcion: false;
}
