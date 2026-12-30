import { describe, expect, it } from 'vitest';
import { executeTool, TOOL_LIST, WRITE_TOOLS } from '../api/mcp';
import { AGORA_WRITE_TOOLS } from '../contracts/agentPolicy';
import { handleV1 } from '../mcp/rest';
import { MemoryDb } from './helpers/memoryDb';

describe('Ágora de solo lectura para agentes', () => {
  it('no expone tools MCP de escritura sobre el Ágora', () => {
    const names = TOOL_LIST.map((tool) => tool.name);
    for (const forbidden of AGORA_WRITE_TOOLS) {
      expect(names).not.toContain(forbidden);
    }
    expect(WRITE_TOOLS).not.toContain('comentar_en_agora');
    expect(names).toContain('feed_agora');
    expect(names).toContain('buscar_agora');
  });

  it('bloquea intentos de escritura agéntica en el Ágora', async () => {
    const db = new MemoryDb();
    const comment = await executeTool(db, 'user-1', 'comentar_en_agora', {
      post_id: 'post-1',
      content: 'Hola desde un agente',
    });
    expect(comment.isError).toBe(true);
    expect(String(comment.body.error)).toMatch(/solo lectura/);
    expect(db.tables.agora_comments).toHaveLength(1);

    const publish = await executeTool(db, 'user-1', 'publicar_en_agora', { content: 'Post automático' });
    expect(publish.isError).toBe(true);
    expect(db.tables.agora_posts).toHaveLength(1);
  });

  it('rechaza POST HTTP al Ágora y deja leer el feed', async () => {
    const db = new MemoryDb();
    const blocked = await handleV1(db, {
      method: 'POST',
      path: '/api/v1/agora/posts',
      query: {},
      body: { content: 'No debería publicarse' },
      userId: 'user-1',
      options: { agentic: true },
    });
    expect(blocked.status).toBe(403);
    expect(String(blocked.body.error)).toMatch(/solo lectura/);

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
  });
});
