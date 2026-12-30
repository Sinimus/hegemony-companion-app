import { describe, expect, it } from 'vitest';
import { filterItems, filterSections } from '@/logic/ruleFilter';
import { DEFAULT_SETUP, segmentToSetup } from '@/logic/setup';
import { IMF_SECTIONS, POLICY_CHANGES } from '@/data/rules/policyChanges';
import { SETUP_SECTIONS } from '@/data/rules/setupSteps';

const twoClasses = segmentToSetup('2p') ?? DEFAULT_SETUP;

describe('hunt: rule texts and item visibility against the calculations', () => {
  // Quoted rule: src/data/rules/roundFlow.ts:204
  // "Check IMF: if the State has at least as many Loans as Fiscal Policy tolerates (1 at C, 2 at A or B)..."
  // Quoted calculation: src/logic/taxes.ts:4,14-15
  // IMF_LOAN_THRESHOLD A=2, B=2, C=1; isImfInterventionDue returns stateLoans >= threshold.
  // Quoted rule: src/data/rules/policyChanges.ts:184
  // "Happens in Check IMF when the State holds more Loans than Fiscal Policy allows and cannot pay them off at 55 each."
  // Quoted rule: src/data/rules/policyChanges.ts:227
  // "The trigger is unchanged: in Check IMF the State holds more Loans than Fiscal Policy allows and cannot pay them off."
  it('IMF trigger items name the Loans limit of taxes.ts, not more Loans than Fiscal Policy allows', () => {
    const items = IMF_SECTIONS.flatMap((section) => section.items);
    for (const id of ['imf-trigger', 'cr-trigger']) {
      const item = items.find((entry) => entry.id === id);
      expect(item).toBeDefined();
      expect(item?.text ?? '').not.toContain('more Loans than');
      expect(item?.text ?? '').toContain('at least as many Loans as Fiscal Policy tolerates (1 at C, 2 at A or B)');
    }
  });

  // Quoted rule: src/data/rules/policyChanges.ts:87
  // "Turn or remove the Health Welfare tile in Public Services so it matches A or B; no tile in C."
  // Quoted rule: src/data/rules/policyChanges.ts:111
  // "Place, turn or remove the Education Welfare tile so it matches A or B; no tile in C."
  // Quoted setup: src/data/rules/setupSteps.ts:45 (no class-count condition)
  // "Put 120 in the State Treasury. Put Health, Education and Influence in Public Services in the amounts the table shows for your class count (image only)."
  // Quoted price: src/data/rules/policyChanges.ts:82,106 (no class-count condition)
  // "Public Health now costs 0 (A), 5 (B) or 10 (C)." / "Public Education now costs 0 (A), 5 (B) or 10 (C)."
  // Both items carry when: { classCounts: [4] }, hiding them with 2 or 3 classes.
  it.fails('Health and Education Welfare tile changes are hidden when 2 or 3 classes play', () => {
    expect(filterItems(POLICY_CHANGES.health, twoClasses).map((item) => item.id)).toContain('p4-tile');
    expect(filterItems(POLICY_CHANGES.education, twoClasses).map((item) => item.id)).toContain('p5-tile');
  });

  // Quoted rule: src/data/rules/setupSteps.ts:204
  // "Health Welfare tile under the Health in Public Services, 4B side up. Education Welfare tile next to the State board."
  // Quoted setup: src/data/rules/setupSteps.ts:45
  // "Put 120 in the State Treasury. Put Health, Education and Influence in Public Services in the amounts the table shows for your class count (image only)."
  // Quoted rule: src/data/rules/roundFlow.ts:182 (when classCounts [2, 3])
  // "State without a player: Public Companies still produce. Wages come from the Treasury, output goes to Public Services."
  // The item sits in the State section, whose when is { classCounts: [4] }, so Public Services lose the Welfare tile setup.
  it.fails('the Welfare tile setup is hidden when 2 or 3 classes play even though Public Services are set up', () => {
    const ids = filterSections(SETUP_SECTIONS, twoClasses).flatMap((section) =>
      section.items.map((item) => item.id)
    );
    expect(ids).toContain('state-welfare');
  });
});
