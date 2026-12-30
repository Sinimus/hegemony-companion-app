import { describe, expect, it } from 'vitest';
import { calculateEndGameVp } from '@/logic/scoring';
import type { EndGameResource } from '@/logic/scoringData';
import type { PlayerClass, PolicyLevel, PolicyType } from '@/types/game';

const P1_P5: readonly PolicyType[] = ['fiscal', 'labor', 'tax', 'health', 'education'];

const makePolicies = (fallback: PolicyLevel): Record<PolicyType, PolicyLevel> => ({
  fiscal: fallback,
  labor: fallback,
  tax: fallback,
  health: fallback,
  education: fallback,
  trade: fallback,
  immigration: fallback,
});

function policiesWithP1P5Matches(
  section: PolicyLevel,
  count: number
): Record<PolicyType, PolicyLevel> {
  const other: PolicyLevel = section === 'B' ? 'C' : 'B';
  const policies = makePolicies(other);
  P1_P5.forEach((policy, index) => {
    if (index < count) policies[policy] = section;
  });
  // P6/P7 deliberately match the section too, to prove they are not counted by the P1-P5 table.
  policies.trade = section;
  policies.immigration = section;
  return policies;
}

function neutralPoliciesFor(playerClass: PlayerClass): Record<PolicyType, PolicyLevel> {
  if (playerClass === 'working') return makePolicies('B'); // Working Class aligns with A -> 0 matches
  if (playerClass === 'middle') return makePolicies('A'); // Middle Class aligns with B -> 0 matches
  return makePolicies('A'); // State has no table
}

describe('End-game Policy Alignment VP by class and section (p. 17, 21, 25)', () => {
  const alignmentCases: readonly (readonly [PlayerClass, PolicyLevel, readonly number[]])[] = [
    // rules: scoringData.ts END_GAME_POLICY_SECTION working=A, middle=B, capitalist=C; END_GAME_VP_ALIGNMENT rows
    ['working', 'A', [0, 1, 4, 8, 12, 18]], // A rows: 1->1, 2->4, 3->8, 4->12, 5->18
    ['middle', 'B', [0, 1, 3, 6, 10, 15]], // B rows: 1->1, 2->3, 3->6, 4->10, 5->15
    ['capitalist', 'C', [0, 1, 4, 8, 12, 18]], // C rows: 1->1, 2->4, 3->8, 4->12, 5->18
  ];

  for (const [playerClass, section, expectedByCount] of alignmentCases) {
    it(`${playerClass} scores P1-P5 in section ${section} for 0 to 5 matches`, () => {
      // rules: scoringData.ts END_GAME_VP_ALIGNMENT table; only P1-P5 count (P6/P7 set to the same section)
      expectedByCount.forEach((expectedVp, count) => {
        const result = calculateEndGameVp({
          playerClass,
          policies: policiesWithP1P5Matches(section, count),
          loans: 0,
          money: 0,
          resources: {},
        });
        expect(result.policyVp).toBe(expectedVp);
      });
    });
  }

  it('the State has no policy alignment table even with all policies matching', () => {
    // rules: scoringData.ts END_GAME_POLICY_SECTION.state = null (p. 29-30)
    const result = calculateEndGameVp({
      playerClass: 'state',
      policies: makePolicies('B'),
      loans: 0,
      money: 0,
      resources: {},
    });
    expect(result.policyVp).toBe(0);
  });
});

describe('End-game Money VP (p. 17-18, 25-26, 29-30)', () => {
  it('Working Class: 1 VP per 10 money, capped at 15', () => {
    // rules: scoringData.ts END_GAME_MONEY.working { per: 10, maxVp: 15 } (p. 17-18)
    const cases: readonly (readonly [number, number])[] = [
      [0, 0],
      [9, 0],
      [10, 1],
      [149, 14],
      [150, 15],
      [1000, 15],
    ];
    for (const [money, expectedVp] of cases) {
      expect(
        calculateEndGameVp({
          playerClass: 'working',
          policies: makePolicies('B'),
          loans: 0,
          money,
          resources: {},
        }).moneyVp
      ).toBe(expectedVp);
    }
  });

  it('Middle Class: 1 VP per 15 money with no cap', () => {
    // rules: scoringData.ts END_GAME_MONEY.middle { per: 15, maxVp: Infinity } (p. 25-26)
    const cases: readonly (readonly [number, number])[] = [
      [0, 0],
      [14, 0],
      [15, 1],
      [149, 9],
      [150, 10],
      [3000, 200],
    ];
    for (const [money, expectedVp] of cases) {
      expect(
        calculateEndGameVp({
          playerClass: 'middle',
          policies: makePolicies('A'),
          loans: 0,
          money,
          resources: {},
        }).moneyVp
      ).toBe(expectedVp);
    }
  });

  it('State: 1 VP per 30 money with no cap', () => {
    // rules: scoringData.ts END_GAME_MONEY.state { per: 30, maxVp: Infinity } (p. 29-30)
    const cases: readonly (readonly [number, number])[] = [
      [0, 0],
      [29, 0],
      [30, 1],
      [95, 3],
      [3000, 100],
    ];
    for (const [money, expectedVp] of cases) {
      expect(
        calculateEndGameVp({
          playerClass: 'state',
          policies: makePolicies('B'),
          loans: 0,
          money,
          resources: {},
        }).moneyVp
      ).toBe(expectedVp);
    }
  });

  it('Capitalist Class gains no VP for money', () => {
    // rules: scoringData.ts END_GAME_MONEY.capitalist = null (p. 21)
    for (const money of [0, 100, 10000]) {
      expect(
        calculateEndGameVp({
          playerClass: 'capitalist',
          policies: makePolicies('A'),
          loans: 0,
          money,
          resources: {},
        }).moneyVp
      ).toBe(0);
    }
  });
});

describe('End-game Loans settled before Money VP (Game End, p. 13)', () => {
  it('pays 55 per Loan in steps of 5, penalizes 1 VP per 5 unpaid and scores money on what is left', () => {
    // rules: scoring.ts settleEndGameLoans JSDoc / Game End p. 13; money VP uses money left after payment
    const cases: readonly (readonly [PlayerClass, number, number, number, number, number])[] = [
      // playerClass, loans, money, moneyLeft, loanPenalty, moneyVp
      ['working', 1, 60, 5, 0, 0], // pays 55, leaves 5
      ['working', 1, 150, 95, 0, 9], // pays 55, leaves 95 -> floor(95/10) = 9
      ['working', 2, 150, 40, 0, 4], // pays 110, leaves 40 -> floor(40/10) = 4
      ['working', 2, 100, 0, -2, 0], // pays 100, 10 unpaid -> -2 VP, leaves 0
      ['working', 1, 38, 3, -4, 0], // pays 35, 20 unpaid -> -4 VP, leaves 3
      ['working', 1, 0, 0, -11, 0], // pays 0, 55 unpaid -> -11 VP
      ['working', 3, 0, 0, -33, 0], // 165 unpaid -> -33 VP
      ['middle', 1, 70, 15, 0, 1], // pays 55, leaves 15 -> 1 VP
      ['middle', 1, 38, 3, -4, 0], // pays 35, 20 unpaid -> -4 VP
      ['middle', 2, 100, 0, -2, 0], // pays 100, 10 unpaid -> -2 VP
      ['state', 1, 100, 45, 0, 1], // pays 55, leaves 45 -> floor(45/30) = 1
      ['state', 1, 30, 0, -5, 0], // pays 30, 25 unpaid -> -5 VP
    ];
    for (const [playerClass, loans, money, moneyLeft, loanPenalty, moneyVp] of cases) {
      const result = calculateEndGameVp({
        playerClass,
        policies: neutralPoliciesFor(playerClass),
        loans,
        money,
        resources: {},
      });
      expect(result).toMatchObject({ moneyLeft, loanPenalty, moneyVp });
    }
  });

  it('Capitalist Class pays nothing, keeps its money and loses 5 VP per Loan', () => {
    // rules: scoring.ts settleEndGameLoans JSDoc "Capitalist Class pays nothing and loses 5 VP per Loan"
    const result = calculateEndGameVp({
      playerClass: 'capitalist',
      policies: makePolicies('A'),
      loans: 2,
      money: 100,
      resources: {},
    });
    expect(result).toMatchObject({ moneyLeft: 100, loanPenalty: -10, moneyVp: 0 });
  });
});

describe('End-game Resource VP per class (p. 17-18, 21, 25-26, 29-30)', () => {
  const resourceCases: readonly (readonly [Record<EndGameResource, number> | Partial<Record<EndGameResource, number>>, number])[] = [
    [{}, 0],
    [{ food: 2 }, 1], // Food 2 pieces per VP
    [{ food: 1 }, 0], // floor per resource, not across resources
    [{ luxury: 3 }, 1], // Luxury 3 pieces per VP
    [{ luxury: 2 }, 0],
    [{ health: 6 }, 2], // Health 3 pieces per VP
    [{ education: 9 }, 3], // Education 3 pieces per VP
    [{ food: 1, luxury: 2, health: 2, education: 2 }, 0], // each resource floors to 0 separately
    [{ food: 3, luxury: 4, health: 5, education: 6 }, 5], // 1 + 1 + 1 + 2
  ];

  it('Working Class scores no resources at all', () => {
    // rules: scoringData.ts END_GAME_RESOURCES.working = [] (p. 17-18)
    expect(
      calculateEndGameVp({
        playerClass: 'working',
        policies: makePolicies('B'),
        loans: 0,
        money: 0,
        resources: { food: 10, luxury: 9, health: 6, education: 3, media: 6 },
      }).resourceVp
    ).toBe(0);
  });

  it('Middle Class scores Food, Luxury, Health and Education in pieces, ignoring Media', () => {
    // rules: scoringData.ts END_GAME_RESOURCES.middle and RESOURCE_PIECES_PER_VP (p. 25-26)
    for (const [resources, expectedVp] of resourceCases) {
      expect(
        calculateEndGameVp({
          playerClass: 'middle',
          policies: makePolicies('A'),
          loans: 0,
          money: 0,
          resources,
        }).resourceVp
      ).toBe(expectedVp);
    }
    expect(
      calculateEndGameVp({
        playerClass: 'middle',
        policies: makePolicies('A'),
        loans: 0,
        money: 0,
        resources: { food: 2, media: 30 },
      }).resourceVp
    ).toBe(1);
  });

  it('Capitalist Class scores the same four resources, ignoring Media', () => {
    // rules: scoringData.ts END_GAME_RESOURCES.capitalist and RESOURCE_PIECES_PER_VP (p. 21)
    for (const [resources, expectedVp] of resourceCases) {
      expect(
        calculateEndGameVp({
          playerClass: 'capitalist',
          policies: makePolicies('A'),
          loans: 0,
          money: 0,
          resources,
        }).resourceVp
      ).toBe(expectedVp);
    }
    expect(
      calculateEndGameVp({
        playerClass: 'capitalist',
        policies: makePolicies('A'),
        loans: 0,
        money: 0,
        resources: { food: 2, media: 30 },
      }).resourceVp
    ).toBe(1);
  });

  it('State scores Food, Luxury, Health, Education and Media in pieces', () => {
    // rules: scoringData.ts END_GAME_RESOURCES.state includes media; RESOURCE_PIECES_PER_VP media 3 (p. 29-30)
    const stateCases: readonly (readonly [Partial<Record<EndGameResource, number>>, number])[] = [
      [{ media: 6 }, 2],
      [{ media: 2 }, 0],
      [{ food: 2, luxury: 3, health: 3, education: 3, media: 6 }, 6], // 1 + 1 + 1 + 1 + 2
    ];
    for (const [resources, expectedVp] of stateCases) {
      expect(
        calculateEndGameVp({
          playerClass: 'state',
          policies: makePolicies('B'),
          loans: 0,
          money: 0,
          resources,
        }).resourceVp
      ).toBe(expectedVp);
    }
  });
});

describe('End-game total VP sums every section', () => {
  it('Middle Class: policy 6 + money 1 + resources 3 + loans 0 + hidden agenda 4 = 14', () => {
    // rules: scoring.ts calculateEndGameVp JSDoc total (p. 13, 17-18, 21, 25-26, 29-30)
    // 3 Policies in B -> 6 VP; 1 Loan with 70 pays 55, leaves 15 -> 1 money VP;
    // Food 4 -> 2 VP and Luxury 3 -> 1 VP; Hidden Agenda 4 VP.
    const result = calculateEndGameVp({
      playerClass: 'middle',
      policies: policiesWithP1P5Matches('B', 3),
      loans: 1,
      money: 70,
      resources: { food: 4, luxury: 3 },
      hiddenAgendaVp: 4,
    });
    expect(result).toMatchObject({
      policyVp: 6,
      moneyVp: 1,
      resourceVp: 3,
      loanPenalty: 0,
      hiddenAgendaVp: 4,
      moneyLeft: 15,
      totalVp: 14,
    });
  });

  it('Working Class: an unpaid Loan penalty can make the total negative', () => {
    // rules: p. 13 unpaid 20 -> -4 VP; END_GAME_RESOURCES working none; no A Policies -> 0; 3 money -> 0 money VP
    const result = calculateEndGameVp({
      playerClass: 'working',
      policies: makePolicies('B'),
      loans: 1,
      money: 38,
      resources: { food: 20 },
    });
    expect(result).toMatchObject({
      policyVp: 0,
      moneyVp: 0,
      resourceVp: 0,
      loanPenalty: -4,
      hiddenAgendaVp: 0,
      moneyLeft: 3,
      totalVp: -4,
    });
  });

  it('Capitalist Class: 2 C Policies 4 + resources 3 + 2 Loans -10 = -3, money ignored', () => {
    // rules: C table 2->4 VP; Game End p. 13 -5 VP per Loan; food 4->2, luxury 3->1; END_GAME_MONEY capitalist null
    const result = calculateEndGameVp({
      playerClass: 'capitalist',
      policies: policiesWithP1P5Matches('C', 2),
      loans: 2,
      money: 100,
      resources: { food: 4, luxury: 3 },
    });
    expect(result).toMatchObject({
      policyVp: 4,
      moneyVp: 0,
      resourceVp: 3,
      loanPenalty: -10,
      hiddenAgendaVp: 0,
      moneyLeft: 100,
      totalVp: -3,
    });
  });
});
