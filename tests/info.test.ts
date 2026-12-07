import { describe, expect, it } from 'vitest';
import { INFO_IDS, infoCopy, infoDiagram } from '../src/info';

describe('parameter info', () => {
  it('has English and Chinese copy and a diagram for every control', () => {
    for (const id of INFO_IDS) {
      for (const lang of ['en', 'zh'] as const) {
        const copy = infoCopy(lang, id);
        expect(copy.what.length).toBeGreaterThan(10);
        expect(copy.more.length).toBeGreaterThan(10);
        expect(copy.tip.length).toBeGreaterThan(10);
      }
      const picture = infoDiagram(id, id === 'ceiling' ? 9 : 2);
      expect(picture.startsWith('<svg')).toBe(true);
      expect(picture).toContain('</svg>');
    }
  });
});
