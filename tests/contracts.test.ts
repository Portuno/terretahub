import { describe, expect, it } from 'vitest';
import { bandaFromScore, parseSlopOrNotItem, SLOPORNOT_CONTRACT } from '../contracts/slopornot';

describe('contrato slopornot.v4', () => {
  it('reparte el score 1–12 en cuatro bandas', () => {
    expect(bandaFromScore(1)).toBe(1);
    expect(bandaFromScore(3)).toBe(1);
    expect(bandaFromScore(4)).toBe(2);
    expect(bandaFromScore(7)).toBe(3);
    expect(bandaFromScore(12)).toBe(4);
    expect(bandaFromScore(0)).toBeNull();
    expect(bandaFromScore(13)).toBeNull();
  });

  it('acepta un ítem completo y rechaza una banda incoherente', () => {
    const ok = parseSlopOrNotItem({
      id: 'cur-1',
      score: 11,
      banda: 4,
      accion: 'destacar',
      comentario: 'Encaja con la comunidad',
      tags: ['agora'],
      fuente: 'slopornot',
      target_type: 'agora_post',
      target_id: 'post-1',
    });
    expect(ok.error).toBeNull();
    expect(ok.item?.contrato).toBe(SLOPORNOT_CONTRACT);
    expect(ok.item?.banda).toBe(4);

    const bad = parseSlopOrNotItem({
      id: 'cur-2',
      score: 2,
      banda: 4,
      accion: 'descartar',
      fuente: 'slopornot',
      target_type: 'external',
    });
    expect(bad.item).toBeNull();
    expect(bad.error).toMatch(/banda/);
  });
});
