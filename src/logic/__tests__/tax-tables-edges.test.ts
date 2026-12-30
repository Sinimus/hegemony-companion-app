import { describe, expect, it } from 'vitest';
import { calculateCorporateTax, calculateLoanCosts, calculateTaxMultiplier } from '@/logic/economics';
import type { PolicyLevel } from '@/types/game';

describe('calculateCorporateTax (Revenue after Employment Tax and P3, p. 20)', () => {
  it('uses each row lower and upper edge for A, B and C; Revenue past the last row stays on the last row', () => {
    // rules: taxData.ts CORPORATE_TAX_TABLE rows; each line is [Revenue, A, B, C]
    const cases: readonly (readonly [number, number, number, number])[] = [
      [1, 1, 2, 2], // row maxRevenue 9: A1 B2 C2
      [9, 1, 2, 2],
      [10, 5, 5, 4], // row maxRevenue 24: A5 B5 C4
      [24, 5, 5, 4],
      [25, 12, 7, 7], // row maxRevenue 49: A12 B7 C7
      [49, 12, 7, 7],
      [50, 24, 10, 10], // row maxRevenue 99: A24 B10 C10
      [81, 24, 10, 10], // p. 20 confirmed example Revenue 81 at P3 A = 24
      [99, 24, 10, 10],
      [100, 40, 20, 20], // row maxRevenue 199: A40 B20 C20
      [199, 40, 20, 20],
      [200, 100, 40, 40], // row maxRevenue 299: A100 B40 C40
      [299, 100, 40, 40],
      [300, 160, 70, 60], // last row maxRevenue Infinity: A160 B70 C60
      [100000, 160, 70, 60],
    ];
    for (const [revenue, a, b, c] of cases) {
      expect(calculateCorporateTax(revenue, 'A')).toBe(a);
      expect(calculateCorporateTax(revenue, 'B')).toBe(b);
      expect(calculateCorporateTax(revenue, 'C')).toBe(c);
    }
  });

  it('is 0 for Revenue 0 and negative Revenue in every P3 section', () => {
    // rules: scoringData/economics JSDoc calculateCorporateTax "revenue <= 0 -> 0"; table starts above 0
    for (const policy of ['A', 'B', 'C'] as const) {
      expect(calculateCorporateTax(0, policy)).toBe(0);
      expect(calculateCorporateTax(-10, policy)).toBe(0);
    }
  });
});

describe('calculateTaxMultiplier with P4/P5 welfare modifiers (p. 30-31)', () => {
  it('applies P3 base/effect (A double, B normal, C ignore) to both P4 and P5 modifiers', () => {
    // rules: taxData.ts TAX_MULTIPLIER_CONSTANTS (A base3 double, B base2 normal, C base1 ignore)
    // and WELFARE_TAX_MODIFIERS (P4/P5: A +2, B +1, C 0); glossary caps the Tax Multiplier at 11.
    const cases: readonly (readonly [PolicyLevel, PolicyLevel, PolicyLevel, number])[] = [
      // p3, p4, p5, expected multiplier
      ['A', 'A', 'A', 11], // 3 + 2*(2+2) = 11
      ['A', 'A', 'B', 9], // 3 + 2*(2+1) = 9
      ['A', 'A', 'C', 7], // 3 + 2*(2+0) = 7
      ['A', 'B', 'A', 9],
      ['A', 'B', 'B', 7], // 3 + 2*(1+1) = 7
      ['A', 'B', 'C', 5], // 3 + 2*(1+0) = 5
      ['A', 'C', 'A', 7],
      ['A', 'C', 'B', 5],
      ['A', 'C', 'C', 3], // 3 + 0 = 3
      ['B', 'A', 'A', 6], // 2 + (2+2) = 6
      ['B', 'A', 'B', 5], // 2 + (2+1) = 5
      ['B', 'A', 'C', 4], // 2 + (2+0) = 4
      ['B', 'B', 'A', 5],
      ['B', 'B', 'B', 4], // 2 + (1+1) = 4
      ['B', 'B', 'C', 3], // 2 + (1+0) = 3
      ['B', 'C', 'A', 4],
      ['B', 'C', 'B', 3],
      ['B', 'C', 'C', 2], // 2 + 0 = 2
      ['C', 'A', 'A', 1], // P3 C ignores both modifiers
      ['C', 'A', 'B', 1],
      ['C', 'A', 'C', 1],
      ['C', 'B', 'A', 1],
      ['C', 'B', 'B', 1],
      ['C', 'B', 'C', 1],
      ['C', 'C', 'A', 1],
      ['C', 'C', 'B', 1],
      ['C', 'C', 'C', 1],
    ];
    for (const [p3, p4, p5, expected] of cases) {
      expect(calculateTaxMultiplier(p3, p4, p5)).toBe(expected);
    }
  });
});

describe('calculateLoanCosts (Loans p. 33; Game End p. 13)', () => {
  it('returns all zeros for 0 Loans and for a negative count', () => {
    // rules: economics.ts calculateLoanCosts JSDoc / no Loans means no interest, payoff or penalty
    expect(calculateLoanCosts(0)).toEqual({
      interestCost: 0,
      payoffCost: 0,
      maxWcMcPenalty: 0,
      maxCcPenalty: 0,
    });
    expect(calculateLoanCosts(-1)).toEqual({
      interestCost: 0,
      payoffCost: 0,
      maxWcMcPenalty: 0,
      maxCcPenalty: 0,
    });
  });

  it('scales per Loan: 5 interest, 50 payoff, max 11 VP other classes and 5 VP Capitalist', () => {
    // rules: p. 33 Loan interest 5 and payoff 50; p. 13 55 unpaid per Loan -> 11 VP per Loan, CC -5 VP per Loan
    expect(calculateLoanCosts(1)).toEqual({
      interestCost: 5,
      payoffCost: 50,
      maxWcMcPenalty: 11,
      maxCcPenalty: 5,
    });
    expect(calculateLoanCosts(3)).toEqual({
      interestCost: 15,
      payoffCost: 150,
      maxWcMcPenalty: 33,
      maxCcPenalty: 15,
    });
    expect(calculateLoanCosts(10)).toEqual({
      interestCost: 50,
      payoffCost: 500,
      maxWcMcPenalty: 110,
      maxCcPenalty: 50,
    });
  });
});
