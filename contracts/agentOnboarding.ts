import { DIRECTORY_CATEGORY_SLUGS } from './agentPolicy.js';

export type OnboardingKind = 'evento' | 'proyecto' | 'entidad';

export interface GuideField {
  campo: string;
  obligatorio: boolean;
  pregunta: string;
  validacion: string;
  ejemplo: string;
}

export interface OnboardingGuide {
  modelo: OnboardingKind;
  titulo: string;
  resumen: string;
  categorias?: readonly string[];
  campos: GuideField[];
  prohibido: string[];
}

export const EVENT_GUIDE: OnboardingGuide = {
  modelo: 'evento',
  titulo: 'Alta guiada de un evento o cita',
  resumen:
    'Pregunta campo a campo. No envíes el borrador hasta tener los obligatorios. Las categorías usan los slugs vigentes de cats.',
  categorias: DIRECTORY_CATEGORY_SLUGS,
  campos: [
    {
      campo: 'name',
      obligatorio: true,
      pregunta: '¿Cómo se llama el evento?',
      validacion: 'Mínimo 3 caracteres.',
      ejemplo: 'Taller de mapa comunitario',
    },
    {
      campo: 'description',
      obligatorio: true,
      pregunta: '¿Qué va a pasar, para quién y en qué tono?',
      validacion: 'Mínimo 20 caracteres.',
      ejemplo: 'Taller abierto para mapear espacios culturales de Ciutat Vella.',
    },
    {
      campo: 'cats',
      obligatorio: true,
      pregunta: '¿En qué categoría encaja? Elige uno o más slugs: emprendimiento, tecnologia, salud, arte, entretenimiento, publico.',
      validacion: 'Al menos un slug de cats. No inventes categorías.',
      ejemplo: '["arte"]',
    },
    {
      campo: 'ini',
      obligatorio: true,
      pregunta: '¿Qué día empieza? Usa AAAA-MM-DD.',
      validacion: 'Fecha ISO de día, no puede ser una fecha inventada.',
      ejemplo: '2026-11-19',
    },
    {
      campo: 'fin',
      obligatorio: false,
      pregunta: '¿Qué día termina, si dura más de uno?',
      validacion: 'AAAA-MM-DD, igual o posterior a ini.',
      ejemplo: '2026-11-20',
    },
    {
      campo: 'lugar',
      obligatorio: false,
      pregunta: '¿En qué sitio o barrio se celebra?',
      validacion: 'Texto libre breve.',
      ejemplo: 'Centre Cultural La Nau',
    },
    {
      campo: 'zona',
      obligatorio: false,
      pregunta: '¿En qué zona de la rejilla 6×6 está? Consulta listar_zonas.',
      validacion: 'Nombre o id de una zona existente.',
      ejemplo: 'Ciutat de València',
    },
    {
      campo: 'url',
      obligatorio: false,
      pregunta: '¿Hay una web o entrada pública?',
      validacion: 'URL http(s) si se informa.',
      ejemplo: 'https://example.com/taller',
    },
  ],
  prohibido: [
    'No publiques en el Ágora.',
    'No reclames el evento en nombre de la persona.',
    'No marques el alta como publicada.',
  ],
};

export const PROJECT_GUIDE: OnboardingGuide = {
  modelo: 'proyecto',
  titulo: 'Alta guiada de un proyecto',
  resumen: 'Recoge nombre, frase y descripción. El proyecto queda en borrador hasta que la persona lo reclame.',
  campos: [
    {
      campo: 'name',
      obligatorio: true,
      pregunta: '¿Cómo se llama el proyecto?',
      validacion: 'Mínimo 2 caracteres.',
      ejemplo: 'Huerto de barrio',
    },
    {
      campo: 'slogan',
      obligatorio: true,
      pregunta: '¿Cuál es la frase corta del proyecto?',
      validacion: 'Mínimo 8 caracteres.',
      ejemplo: 'Verde compartido en Ruzafa',
    },
    {
      campo: 'description',
      obligatorio: true,
      pregunta: '¿Qué hace el proyecto y a quién se dirige?',
      validacion: 'Mínimo 40 caracteres.',
      ejemplo: 'Un huerto vecinal que organiza turnos de riego y talleres mensuales en el barrio.',
    },
    {
      campo: 'need_summary',
      obligatorio: false,
      pregunta: '¿Qué necesita ahora, en una frase de hasta 120 caracteres?',
      validacion: 'Máximo 120 caracteres.',
      ejemplo: 'Buscamos una persona para el riego de los martes.',
    },
  ],
  prohibido: [
    'No publiques en el Ágora.',
    'No reclames el proyecto por tu cuenta.',
    'No inventes una imagen: el formulario humano la pedirá si hace falta.',
  ],
};

export const ENTITY_GUIDE: OnboardingGuide = {
  modelo: 'entidad',
  titulo: 'Alta guiada de una entidad del directorio',
  resumen:
    'Solo personas jurídicas: empresas, organizaciones y espacios. Las personas físicas no se dan de alta por este flujo.',
  categorias: DIRECTORY_CATEGORY_SLUGS,
  campos: [
    {
      campo: 'name',
      obligatorio: true,
      pregunta: '¿Cuál es el nombre público de la empresa, organización o espacio?',
      validacion: 'Mínimo 2 caracteres.',
      ejemplo: 'Colmena Espai',
    },
    {
      campo: 'tipo',
      obligatorio: true,
      pregunta: 'Confirma que es una persona jurídica (empresa, organización o espacio), no una persona física.',
      validacion: 'Solo se admite juridica.',
      ejemplo: 'juridica',
    },
    {
      campo: 'cats',
      obligatorio: true,
      pregunta: '¿Qué categorías de cats le corresponden? emprendimiento, tecnologia, salud, arte, entretenimiento, publico.',
      validacion: 'Al menos un slug vigente.',
      ejemplo: '["emprendimiento"]',
    },
    {
      campo: 'description',
      obligatorio: true,
      pregunta: '¿Qué hace esta entidad y dónde está?',
      validacion: 'Mínimo 20 caracteres.',
      ejemplo: 'Espacio de comunidad y trabajo compartido en Ciutat Vella.',
    },
    {
      campo: 'ambito',
      obligatorio: false,
      pregunta: '¿Es de ciudad o de producto Terreta? Por defecto, ciudad.',
      validacion: 'ciudad o producto.',
      ejemplo: 'ciudad',
    },
    {
      campo: 'url',
      obligatorio: false,
      pregunta: '¿Cuál es su web pública?',
      validacion: 'URL http(s) si se informa.',
      ejemplo: 'https://example.com',
    },
    {
      campo: 'dir',
      obligatorio: false,
      pregunta: '¿Qué dirección se puede publicar?',
      validacion: 'Texto libre. No inventes coordenadas.',
      ejemplo: 'Carrer de Cavallers, 1',
    },
    {
      campo: 'zona',
      obligatorio: false,
      pregunta: '¿En qué zona de la rejilla está?',
      validacion: 'Zona existente del directorio.',
      ejemplo: 'Ciutat de València',
    },
  ],
  prohibido: [
    'No des de alta a una persona física.',
    'No publiques la ficha: queda hidden hasta moderación.',
    'No reclames la empresa. La persona abre el Claim Link.',
  ],
};

export const ONBOARDING_GUIDES: Record<OnboardingKind, OnboardingGuide> = {
  evento: EVENT_GUIDE,
  proyecto: PROJECT_GUIDE,
  entidad: ENTITY_GUIDE,
};

export const guideFor = (kind: string): OnboardingGuide | null =>
  kind === 'evento' || kind === 'proyecto' || kind === 'entidad' ? ONBOARDING_GUIDES[kind] : null;
