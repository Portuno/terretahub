import { describe, expect, it } from 'vitest';
import { handleV1 } from '../mcp/rest';
import { pathOf, queryOf } from '../mcp/vercelV1';
import { resolveV1Path, segmentsOf } from '../mcp/v1Path';
import { MemoryDb } from './helpers/memoryDb';

describe('parseo y despacho de rutas /api/v1', () => {
  it('resuelve 0, 1, 2 y 3 segmentos desde query path, url y segmentos dinámicos', () => {
    expect(resolveV1Path({ url: '/api/v1' })).toBe('/api/v1');
    expect(resolveV1Path({ query: { path: 'feed' }, url: '/api/v1/feed' })).toBe('/api/v1/feed');
    expect(resolveV1Path({ query: { path: 'directorio/zonas' } })).toBe('/api/v1/directorio/zonas');
    expect(resolveV1Path({ query: { path: ['directorio', 'eventos'] } })).toBe('/api/v1/directorio/eventos');
    expect(resolveV1Path({ url: '/api/v1/ecosistema/contrato' })).toBe('/api/v1/ecosistema/contrato');
    expect(resolveV1Path({ url: '/api/v1?path=directorio/entidades' })).toBe('/api/v1/directorio/entidades');
    expect(resolveV1Path({ query: { seg1: 'yo', seg2: 'progreso' }, url: '/api/v1/yo/progreso' })).toBe('/api/v1/yo/progreso');
    expect(resolveV1Path({ query: { seg1: 'directorio', seg2: 'entidades', seg3: 'org-1' } })).toBe(
      '/api/v1/directorio/entidades/org-1'
    );
    expect(resolveV1Path({ query: { seg1: 'onboarding', seg2: 'borrador', seg3: 'tok-1' } })).toBe(
      '/api/v1/onboarding/borrador/tok-1'
    );
    expect(segmentsOf('/api/v1/perfiles/lautaro')).toEqual(['perfiles', 'lautaro']);
  });

  it('pathOf y queryOf cubren el rewrite ?path= y no mezclan path con filtros', () => {
    const req = {
      query: { path: 'directorio/entidades', zona_id: '1', categoria: 'arte' },
      url: '/api/v1?path=directorio/entidades&zona_id=1&categoria=arte',
    } as never;
    expect(pathOf(req)).toBe('/api/v1/directorio/entidades');
    expect(queryOf(req)).toEqual({ zona_id: '1', categoria: 'arte' });
  });

  it('despacha rutas anidadas de 2 y 3 segmentos', async () => {
    const db = new MemoryDb();
    const zonas = await handleV1(db, {
      method: 'GET',
      path: resolveV1Path({ query: { path: 'directorio/zonas' } }),
      query: {},
      body: {},
      userId: null,
      options: {},
    });
    expect(zonas.status).toBe(200);
    expect((zonas.body.zonas as unknown[]).length).toBe(2);

    const contrato = await handleV1(db, {
      method: 'GET',
      path: '/api/v1/ecosistema/contrato',
      query: {},
      body: {},
      userId: null,
      options: {},
    });
    expect(contrato.status).toBe(200);
    expect(contrato.body.contrato).toBe('slopornot.v4');
    expect((contrato.body.politica_agentes as { agora: { escritura: boolean } }).agora.escritura).toBe(false);

    const perfil = await handleV1(db, {
      method: 'GET',
      path: '/api/v1/perfiles/ana',
      query: {},
      body: {},
      userId: null,
      options: {},
    });
    expect(perfil.status).toBe(200);

    const ficha = await handleV1(db, {
      method: 'GET',
      path: '/api/v1/directorio/entidades/org-1',
      query: {},
      body: {},
      userId: null,
      options: {},
    });
    expect(ficha.status).toBe(200);

    const progreso = await handleV1(db, {
      method: 'GET',
      path: '/api/v1/yo/progreso',
      query: {},
      body: {},
      userId: 'user-1',
      options: {},
    });
    expect(progreso.status).toBe(200);
  });
});
