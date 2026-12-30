import { describe, expect, it } from 'vitest';
import { calculateImportCost } from '@/logic/trade';
import { isImfInterventionDue } from '@/logic/taxes';
import type { PolicyLevel } from '@/types/game';

describe('calculateImportCost (Foreign Trade p. 32; Luxury base price p. 15-16)', () => {
  it('charges the Supply base price plus the P6 tariff per good', () => {
    // rules: trade.ts BASE_IMPORT_PRICES (food 4, luxury 6) and TARIFF_RATES (A 10/6, B 5/3, C 0/0); p. 32
    const cases: readonly (readonly ['food' | 'luxury', PolicyLevel, number, number, number, number, number])[] = [
      // type, policy, goods, baseCost, tariffCost, totalCost, tariffRate
      ['food', 'A', 1, 4, 10, 14, 10],
      ['food', 'A', 3, 12, 30, 42, 10],
      ['luxury', 'A', 1, 6, 6, 12, 6],
      ['luxury', 'A', 2, 12, 12, 24, 6],
      ['food', 'B', 4, 16, 20, 36, 5],
      ['luxury', 'B', 4, 24, 12, 36, 3],
      ['food', 'C', 5, 20, 0, 20, 0],
      ['luxury', 'C', 5, 30, 0, 30, 0],
    ];
    for (const [type, policy, goods, baseCost, tariffCost, totalCost, tariffRate] of cases) {
      expect(calculateImportCost(goods, type, policy)).toEqual({
        baseCost,
        tariffCost,
        totalCost,
        tariffRate,
      });
    }
  });

  it('costs nothing for 0 or negative quantity in every P6 section', () => {
    // rules: trade.ts calculateImportCost JSDoc total import cost; importing no goods incurs no base or tariff cost
    for (const policy of ['A', 'B', 'C'] as const) {
      for (const type of ['food', 'luxury'] as const) {
        expect(calculateImportCost(0, type, policy)).toMatchObject({
          baseCost: 0,
          tariffCost: 0,
          totalCost: 0,
        });
        expect(calculateImportCost(-2, type, policy)).toMatchObject({
          baseCost: 0,
          tariffCost: 0,
          totalCost: 0,
        });
      }
    }
  });
});

describe('isImfInterventionDue threshold edges (Fiscal Policy p. 30; Check IMF p. 12)', () => {
  it('is false below the threshold and true at and above it for Policies A and B (threshold 2)', () => {
    // rules: taxes.ts IMF_LOAN_THRESHOLD A=2, B=2; policies.ts "IMF intervenes at 2 Loans"; p. 30
    for (const policy of ['A', 'B'] as const) {
      expect(isImfInterventionDue(0, policy)).toBe(false);
      expect(isImfInterventionDue(1, policy)).toBe(false);
      expect(isImfInterventionDue(2, policy)).toBe(true);
      expect(isImfInterventionDue(3, policy)).toBe(true);
    }
  });

  it('is false with 0 Loans and true at and above 1 Loan for Policy C (threshold 1)', () => {
    // rules: taxes.ts IMF_LOAN_THRESHOLD C=1; policies.ts "intervenes at 1 Loan"; glossary "1 in C"
    expect(isImfInterventionDue(0, 'C')).toBe(false);
    expect(isImfInterventionDue(1, 'C')).toBe(true);
    expect(isImfInterventionDue(2, 'C')).toBe(true);
  });

  it('negative or zero Loans never reach any threshold', () => {
    // rules: taxes.ts JSDoc "holds at least the threshold number of Loans"; smallest threshold is 1
    for (const policy of ['A', 'B', 'C'] as const) {
      expect(isImfInterventionDue(-1, policy)).toBe(false);
    }
  });
});
