export * from './directory.js';
export * from './feed.js';
export * from './profile.js';
export * from './slopornot.js';
export * from './corrientes.js';
export * from './agentPolicy.js';
export * from './agentOnboarding.js';

export const ECOSYSTEM_PILLARS = [
  {
    id: 'web',
    nombre: 'Página web',
    origen: 'https://www.terretahub.com',
  },
  {
    id: 'mobile',
    nombre: 'Aplicación móvil',
    origen: 'Expo / React Native, feed visual y jugable',
  },
  {
    id: 'mcp',
    nombre: 'Entorno agéntico',
    origen: 'https://www.terretahub.com/api/mcp',
  },
] as const;

export const PUBLIC_API_BASE = '/api/v1';
export const MCP_ENDPOINT = '/api/mcp';
