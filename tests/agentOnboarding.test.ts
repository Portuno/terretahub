import { describe, expect, it } from 'vitest';
import { executeTool } from '../api/mcp';
import { claimLinkFor } from '../contracts/agentPolicy';
import { EVENT_GUIDE } from '../contracts/agentOnboarding';
import { handleV1 } from '../mcp/rest';
import { MemoryDb } from './helpers/memoryDb';

describe('alta guiada Q&A y Claim Link', () => {
  it('expone guías separadas con cats vigentes y rechaza persona física', async () => {
    const db = new MemoryDb();
    const evento = await executeTool(db, null, 'guia_alta_evento', {});
    expect((evento.body.guia as { categorias: string[] }).categorias).toEqual([...EVENT_GUIDE.categorias!]);
    const entidad = await executeTool(db, null, 'guia_alta_entidad', {});
    expect(JSON.stringify(entidad.body)).toMatch(/jurídica/);

    const fisica = await executeTool(
      db,
      null,
      'enviar_alta_entidad',
      {
        name: 'Ana Pérez',
        tipo: 'fisica',
        cats: ['arte'],
        description: 'Persona física que no debe entrar por este flujo.',
      },
      { ecosystem: true, ingestDb: db }
    );
    expect(fisica.isError).toBe(true);
    expect(db.tables.agent_onboarding_drafts).toHaveLength(0);
  });

  it('guarda borradores hidden y siempre devuelve Claim Link sin auto-reclamar', async () => {
    const db = new MemoryDb();
    const denied = await executeTool(db, null, 'enviar_alta_evento', {
      name: 'Taller de mapa',
      description: 'Taller abierto para mapear espacios culturales.',
      cats: ['arte'],
      ini: '2026-11-19',
    });
    expect(denied.isError).toBe(true);

    const evento = await executeTool(
      db,
      null,
      'enviar_alta_evento',
      {
        name: 'Taller de mapa',
        description: 'Taller abierto para mapear espacios culturales.',
        cats: ['arte'],
        ini: '2026-11-19',
        lugar: 'La Nau',
      },
      { ecosystem: true, ingestDb: db }
    );
    expect(evento.isError).toBe(false);
    expect(String(evento.body.claim_link)).toMatch(/^https:\/\/www\.terretahub\.com\/reclamar\//);
    expect(evento.body.visibility).toBe('hidden');
    expect(db.tables.agent_onboarding_drafts[0]?.visibility).toBe('hidden');
    expect(db.tables.directory_events.some((row) => row.name === 'Taller de mapa')).toBe(false);

    const proyecto = await handleV1(db, {
      method: 'POST',
      path: '/api/v1/onboarding/proyecto',
      query: {},
      body: {
        name: 'Huerto',
        slogan: 'Verde de barrio',
        description: 'Un huerto vecinal que organiza turnos de riego y talleres mensuales.',
      },
      userId: null,
      options: { ecosystem: true, ingestDb: db },
    });
    expect(proyecto.status).toBe(200);
    expect(String(proyecto.body.claim_link)).toContain('/reclamar/');

    const entidad = await executeTool(
      db,
      null,
      'enviar_alta_entidad',
      {
        name: 'Espai Nord',
        tipo: 'juridica',
        cats: ['emprendimiento'],
        description: 'Espacio de comunidad y trabajo compartido.',
      },
      { ecosystem: true, ingestDb: db }
    );
    expect(entidad.isError).toBe(false);
    expect(db.tables.agent_onboarding_drafts).toHaveLength(3);
    expect(db.tables.directory_entities.some((row) => row.name === 'Espai Nord')).toBe(false);
  });

  it('el agente no reclama; la persona humana sí, y el perfil usa /p/:usuario', async () => {
    const db = new MemoryDb();
    const created = await executeTool(
      db,
      null,
      'enviar_alta_proyecto',
      {
        name: 'Huerto',
        slogan: 'Verde de barrio',
        description: 'Un huerto vecinal que organiza turnos de riego y talleres mensuales.',
      },
      { ecosystem: true, ingestDb: db }
    );
    const token = String(created.body.claim_path).replace('/reclamar/', '');

    const agentClaim = await handleV1(db, {
      method: 'POST',
      path: '/api/v1/onboarding/reclamar',
      query: {},
      body: { token },
      userId: null,
      options: { ecosystem: true, ingestDb: db },
    });
    expect(agentClaim.status).toBe(403);

    const human = await handleV1(db, {
      method: 'POST',
      path: '/api/v1/onboarding/reclamar',
      query: {},
      body: { token },
      userId: 'user-1',
      options: { ingestDb: db },
    });
    expect(human.status).toBe(200);
    expect(human.body.ruta).toBe('/proyecto/huerto');
    expect(String(human.body.perfil_claim_link)).toBe(claimLinkFor('perfil', 'ana'));
    expect(db.tables.projects.some((row) => row.status === 'draft' && row.author_id === 'user-1')).toBe(true);
  });
});
