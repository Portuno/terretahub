import { describe, expect, it } from 'vitest';
import { executeTool } from '../api/mcp';
import { handleV1 } from '../mcp/rest';
import { MemoryDb } from './helpers/memoryDb';

describe('MCP de directorio, feed y ecosistema', () => {
  it('lista la rejilla y no expone entidades ocultas', async () => {
    const db = new MemoryDb();
    const zonas = await executeTool(db, null, 'listar_zonas', {});
    expect(zonas.isError).toBe(false);
    expect((zonas.body.zonas as unknown[]).length).toBe(2);

    const entidades = await executeTool(db, null, 'buscar_entidades', { zona_id: 1, categoria: 'emprendimiento' });
    const rows = entidades.body.entidades as Array<{ id: string; nombre: string }>;
    expect(rows.map((row) => row.id)).toEqual(['org-1']);

    const hidden = await executeTool(db, null, 'ver_entidad', { id: 'org-hidden' });
    expect(hidden.isError).toBe(true);

    const ficha = await executeTool(db, null, 'ver_entidad', { id: 'org-1' });
    expect((ficha.body.entidad as { nombre: string }).nombre).toBe('Colmena');
  });

  it('devuelve el Ágora en formato feed.v1 con likes, autor y zona', async () => {
    const db = new MemoryDb();
    const feed = await executeTool(db, null, 'feed_agora', { limite: 10 });
    expect(feed.body.formato).toBe('feed.v1');
    const item = (feed.body.items as Array<Record<string, unknown>>)[0];
    expect(item.tipo).toBe('agora_post');
    expect(item.likes).toBe(3);
    expect(item.dislikes).toBe(1);
    expect(item.comentarios).toBe(1);
    expect((item.autor as { usuario: string }).usuario).toBe('ana');
    expect((item.zona as { nombre: string }).nombre).toBe('Ciutat de València');
  });

  it('oculta perfiles que no son públicos y exige sesión para el progreso', async () => {
    const db = new MemoryDb();
    const hidden = await executeTool(db, null, 'ver_perfil', { usuario: 'beto' });
    expect(hidden.isError).toBe(true);

    const open = await executeTool(db, null, 'ver_perfil', { usuario: 'ana' });
    expect((open.body.perfil as { usuario: string }).usuario).toBe('ana');
    expect(JSON.stringify(open.body)).not.toMatch(/email/);

    const anon = await executeTool(db, null, 'progreso_territorial', {});
    expect(anon.body.error).toMatch(/sesión/);

    const mine = await executeTool(db, 'user-1', 'progreso_territorial', {});
    expect((mine.body.progreso as { terris: { saldo: number } }).terris.saldo).toBe(24);
  });

  it('registra un ítem slopornot.v4 solo con clave de ecosistema', async () => {
    const db = new MemoryDb();
    const denied = await executeTool(db, 'user-1', 'registrar_item_curado', {
      id: 'cur-1',
      score: 10,
      accion: 'destacar',
      fuente: 'slopornot',
      target_type: 'directory_entity',
      target_id: 'org-1',
    });
    expect(denied.isError).toBe(true);

    const saved = await executeTool(
      db,
      null,
      'registrar_item_curado',
      {
        id: 'cur-1',
        score: 10,
        accion: 'destacar',
        comentario: 'Ficha sólida',
        tags: ['directorio'],
        fuente: 'slopornot',
        target_type: 'directory_entity',
        target_id: 'org-1',
      },
      { ecosystem: true, ingestDb: db }
    );
    expect(saved.isError).toBe(false);
    expect(db.tables.ecosystem_curated_items).toHaveLength(1);

    const listed = await executeTool(db, null, 'listar_items_curados', {});
    expect((listed.body.items as Array<{ id: string }>)[0]?.id).toBe('cur-1');
  });

  it('sirve los mismos contratos por HTTP v1', async () => {
    const db = new MemoryDb();
    const feed = await handleV1(db, {
      method: 'GET',
      path: '/api/v1/feed',
      query: {},
      body: {},
      userId: null,
      options: {},
    });
    expect(feed.status).toBe(200);
    expect(feed.body.formato).toBe('feed.v1');

    const zonas = await handleV1(db, {
      method: 'GET',
      path: '/api/v1/directorio/zonas',
      query: {},
      body: {},
      userId: null,
      options: {},
    });
    expect((zonas.body.zonas as unknown[]).length).toBe(2);

    const denied = await handleV1(db, {
      method: 'POST',
      path: '/api/v1/ecosistema/curados',
      query: {},
      body: { id: 'x', score: 8, accion: 'publicar', fuente: 'slopornot', target_type: 'external' },
      userId: null,
      options: {},
    });
    expect(denied.status).toBe(401);
  });
});
