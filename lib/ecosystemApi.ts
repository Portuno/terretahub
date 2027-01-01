/** Cliente HTTP de los contratos públicos. La web, la app móvil y otros clientes pueden reutilizarlo. */

const getJson = async (path: string, token?: string | null): Promise<Record<string, unknown>> => {
  const response = await fetch(path, {
    headers: {
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  const body = (await response.json()) as Record<string, unknown>;
  if (!response.ok) {
    throw new Error(typeof body.error === 'string' ? body.error : 'No se pudo leer el contrato público.');
  }
  return body;
};

export const fetchPublicFeed = (params: Record<string, string> = {}) =>
  getJson(`/api/v1/feed?${new URLSearchParams(params).toString()}`);

export const fetchPublicZones = () => getJson('/api/v1/directorio/zonas');

export const fetchPublicEntities = (params: Record<string, string> = {}) =>
  getJson(`/api/v1/directorio/entidades?${new URLSearchParams(params).toString()}`);

export const fetchPublicEntity = (id: string) => getJson(`/api/v1/directorio/entidades/${encodeURIComponent(id)}`);

export const fetchPublicProfile = (username: string) =>
  getJson(`/api/v1/perfiles/${encodeURIComponent(username)}`);

export const fetchTerritorialProgress = (token: string) => getJson('/api/v1/yo/progreso', token);

export const fetchSlopContract = () => getJson('/api/v1/ecosistema/contrato');

export const fetchCuratedItems = (params: Record<string, string> = {}) =>
  getJson(`/api/v1/ecosistema/curados?${new URLSearchParams(params).toString()}`);

export const fetchCorrientes = () => getJson('/api/v1/ecosistema/corrientes');
