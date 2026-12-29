import { describe, expect, it } from 'vitest';
import { ROUND_SECTIONS } from '@/data/rules/roundFlow';

describe('roundFlow rule data', () => {
  it('prod-imf triggers at the Fiscal Policy limit, not above it', () => {
    // rules: rulebook p. 30, example p. 33; taxes.ts intervenes at Loans >= Fiscal Policy limit
    const item = ROUND_SECTIONS.flatMap((section) => section.items).find((entry) => entry.id === 'prod-imf');
    expect(item).toBeDefined();
    expect(item?.text).not.toContain('more Loans than');
    expect(item?.text).toContain('at least as many Loans as Fiscal Policy tolerates (1 at C, 2 at A or B)');
  });
});
