import { describe, expect, it } from 'vitest';
import { executeTool, INSTRUCTIONS, READ_TOOLS, TOOL_LIST, WRITE_TOOLS, type McpDb } from '../api/mcp';
import { ECOSYSTEM_AUTH_READ_TOOLS, ECOSYSTEM_READ_TOOLS, ECOSYSTEM_WRITE_TOOLS } from '../mcp/catalog';

// Lo que encuentra un agente que llega sin conocer Terreta Hub.
describe('MCP preparado para agentes', () => {
  it('cada herramienta declara si sólo lee, y ninguna destruye', () => {
    expect(TOOL_LIST.map((t) => t.name).sort()).toEqual(
      [...READ_TOOLS, ...WRITE_TOOLS, ...ECOSYSTEM_READ_TOOLS, ...ECOSYSTEM_AUTH_READ_TOOLS, ...ECOSYSTEM_WRITE_TOOLS].sort()
    );
    for (const t of TOOL_LIST) {
      const lee = ([...READ_TOOLS, ...ECOSYSTEM_READ_TOOLS, ...ECOSYSTEM_AUTH_READ_TOOLS] as readonly string[]).includes(t.name);
      expect(t.annotations.readOnlyHint, t.name).toBe(lee);
      expect((t.annotations as { destructiveHint?: boolean }).destructiveHint, t.name).not.toBe(true);
      expect(t.description.length, t.name).toBeGreaterThanOrEqual(20);
    }
  });

  it('trae instrucciones que nombran el circuito de propuesta y confirmación', () => {
    expect(INSTRUCTIONS).toContain('proposal_id');
    expect(INSTRUCTIONS).toContain('terreta://directorio/zonas');
    expect(INSTRUCTIONS).toMatch(/solo lectura/);
    expect(INSTRUCTIONS).toContain('Claim Link');
  });
});

// Una base de mentira: guarda la auditoría y responde la función de uso.
const baseCon = (rpc?: McpDb['rpc']) => {
  const auditadas: unknown[] = [];
  const db: McpDb = {
    from: () => ({ insert: async (fila: unknown) => (auditadas.push(fila), { error: null }) }),
    rpc,
  };
  return { db, auditadas };
};

describe('uso_del_mcp', () => {
  it('suma las llamadas por herramienta sin datos de usuarios', async () => {
    const { db, auditadas } = baseCon(async (fn, args) => {
      expect(fn).toBe('mcp_uso_publico');
      expect(args).toEqual({ dias: 7 });
      return {
        data: [
          { dia: '2026-11-30', tool: 'listar_eventos', llamadas: 5, errores: 1, con_sesion: 0 },
          { dia: '2026-11-29', tool: 'listar_eventos', llamadas: 2, errores: 0, con_sesion: 1 },
          { dia: '2026-11-29', tool: 'ver_evento', llamadas: 1, errores: 0, con_sesion: 0 },
        ],
        error: null,
      };
    });
    const r = await executeTool(db, null, 'uso_del_mcp', { dias: 7 });
    expect(r.isError).toBe(false);
    expect(r.body.llamadas).toBe(8);
    expect((r.body.herramientas as Array<Record<string, unknown>>)[0]).toEqual({
      tool: 'listar_eventos',
      llamadas: 7,
      errores: 1,
      con_sesion: 1,
    });
    expect(auditadas).toHaveLength(1);
  });

  it('avisa si falta aplicar la migración', async () => {
    const { db } = baseCon(async () => ({ data: null, error: { message: 'function not found' } }));
    const r = await executeTool(db, null, 'uso_del_mcp', {});
    expect(r.isError).toBe(true);
    expect(String(r.body.error)).toContain('migración');
  });
});
