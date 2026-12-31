import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  aggregateCorrientes,
  CORRIENTES_CONTRACT,
  CORRIENTES_MIN_PERSONAS,
} from '../contracts/corrientes';
import { executeTool, TOOL_LIST } from '../api/mcp';
import { handleV1 } from '../mcp/rest';
import { canReadVote, votesOwnedBy } from '../lib/criba';
import { parseSlopOrNotExport } from '../lib/slopJson';
import { MemoryDb } from './helpers/memoryDb';

const daysAgo = (days: number, now = new Date('2026-12-31T12:00:00Z')) =>
  new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString();

const vote = (user: string, tema: string, score: number, days = 1) => ({
  user_id: user,
  tema,
  score,
  created_at: daysAgo(days),
});

const opted = (users: string[]) => users.map((user_id) => ({ user_id, sumar_a_corrientes: true }));

describe('contrato corrientes.v1', () => {
  it('con 4 personas un tema no sale y con 5 sí', () => {
    const now = new Date('2026-12-31T12:00:00Z');
    const four = aggregateCorrientes(
      [1, 2, 3, 4].map((n) => vote(`u${n}`, 'comunidad', 8)),
      opted(['u1', 'u2', 'u3', 'u4']),
      now
    );
    expect(four.contrato).toBe(CORRIENTES_CONTRACT);
    expect(four.temas).toEqual([]);

    const five = aggregateCorrientes(
      [1, 2, 3, 4, 5].map((n) => vote(`u${n}`, 'comunidad', 8)),
      opted(['u1', 'u2', 'u3', 'u4', 'u5']),
      now
    );
    expect(five.temas).toHaveLength(1);
    expect(five.temas[0]).toEqual({
      nombre: 'comunidad',
      peso: 8,
      tendencia: 'sube',
      personas: CORRIENTES_MIN_PERSONAS,
    });
    expect(JSON.stringify(five)).not.toMatch(/u1|user_id|http|Quedada/i);
  });

  it('quien se arrepiente deja de contar', () => {
    const now = new Date('2026-12-31T12:00:00Z');
    const votes = [1, 2, 3, 4, 5].map((n) => vote(`u${n}`, 'mapa', 10));
    const before = aggregateCorrientes(votes, opted(['u1', 'u2', 'u3', 'u4', 'u5']), now);
    expect(before.temas).toHaveLength(1);

    const afterOptOut = aggregateCorrientes(
      votes,
      [
        ...opted(['u1', 'u2', 'u3', 'u4']),
        { user_id: 'u5', sumar_a_corrientes: false },
      ],
      now
    );
    expect(afterOptOut.temas).toEqual([]);

    const afterDelete = aggregateCorrientes(
      votes.filter((row) => row.user_id !== 'u5'),
      opted(['u1', 'u2', 'u3', 'u4', 'u5']),
      now
    );
    expect(afterDelete.temas).toEqual([]);
  });

  it('nadie lee votos ajenos', () => {
    const rows = [
      { user_id: 'ana', tema: 'comunidad', score: 8 },
      { user_id: 'beto', tema: 'comunidad', score: 3 },
    ];
    expect(votesOwnedBy(rows, 'ana')).toEqual([{ user_id: 'ana', tema: 'comunidad', score: 8 }]);
    expect(canReadVote(rows[1], 'ana')).toBe(false);
    expect(canReadVote(rows[0], 'ana')).toBe(true);
    expect(canReadVote(rows[0], null)).toBe(false);

    const sql = readFileSync('supabase/migrations/20261231_criba_corrientes.sql', 'utf8');
    expect(sql).toMatch(/auth\.uid\(\) = user_id/);
    expect(sql).toMatch(/criba_votes_select_own/);
    expect(sql).not.toMatch(/grant select on public\.criba_votes to anon/);
  });
});

describe('JSON de Slop or Not', () => {
  it('un JSON roto no rompe el parseo', () => {
    expect(() => parseSlopOrNotExport('{no es json')).not.toThrow();
    const broken = parseSlopOrNotExport('{no es json');
    expect(broken.items).toEqual([]);
    expect(broken.error).toMatch(/JSON/);
  });

  it('lee el formato exportado con texto, autor y enlace', () => {
    const parsed = parseSlopOrNotExport(
      JSON.stringify({
        bookmarks: [
          {
            id: 'fy_001',
            text: 'Una nota corta sobre el barrio',
            authorName: 'Rosa',
            link: 'https://example.com/nota',
            weight: 9,
            tags: [{ entity_name: 'ciudad' }],
          },
        ],
      })
    );
    expect(parsed.error).toBeNull();
    expect(parsed.items[0]?.autor).toBe('Rosa');
    expect(parsed.items[0]?.url).toBe('https://example.com/nota');
    expect(parsed.items[0]?.peso).toBe(9);
    expect(parsed.items[0]?.tags).toEqual(['ciudad']);
  });
});

describe('API y MCP de corrientes', () => {
  it('devuelve lista vacía con 200 si no hay temas', async () => {
    const db = new MemoryDb();
    const http = await handleV1(db, {
      method: 'GET',
      path: '/api/v1/ecosistema/corrientes',
      query: {},
      body: {},
      userId: null,
      options: {},
    });
    expect(http.status).toBe(200);
    expect(http.body.contrato).toBe(CORRIENTES_CONTRACT);
    expect(http.body.temas).toEqual([]);

    const tool = await executeTool(db, null, 'listar_corrientes', {});
    expect(tool.isError).toBe(false);
    expect(tool.body.temas).toEqual([]);
    expect(TOOL_LIST.map((item) => item.name)).toContain('listar_corrientes');
  });

  it('publica un tema con 5 personas y oculta usuarios, textos y enlaces', async () => {
    const db = new MemoryDb();
    db.tables.criba_prefs = [1, 2, 3, 4, 5].map((n) => ({
      user_id: `user-${n}`,
      sumar_a_corrientes: true,
    }));
    db.tables.criba_votes = [1, 2, 3, 4, 5].map((n) => ({
      user_id: `user-${n}`,
      tema: 'comunidad',
      score: 9,
      excerpt: 'Texto privado que no debe salir',
      url: 'https://example.com/secreto',
      created_at: new Date().toISOString(),
    }));

    const http = await handleV1(db, {
      method: 'GET',
      path: '/api/v1/ecosistema/corrientes',
      query: {},
      body: {},
      userId: null,
      options: {},
    });
    expect(http.status).toBe(200);
    const temas = http.body.temas as Array<Record<string, unknown>>;
    expect(temas).toHaveLength(1);
    expect(temas[0]).toEqual({
      nombre: 'comunidad',
      peso: 9,
      tendencia: 'sube',
      personas: 5,
    });
    expect(JSON.stringify(http.body)).not.toMatch(/user-|secreto|example\.com|Texto privado/);
  });
});
