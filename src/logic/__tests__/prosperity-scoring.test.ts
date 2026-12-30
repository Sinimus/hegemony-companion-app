import { describe, expect, it } from 'vitest';
import {
  calculateMiddleClassProsperityVp,
  calculateStateAgendaVp,
  calculateWorkingClassProsperityVp,
  canMiddleClassGainProsperity,
  type ProsperityAction,
} from '@/logic/scoring';
import { getVpForNewProsperity } from '@/logic/scoringData';
import type { PolicyLevel, PolicyType } from '@/types/game';

const policiesAt = (level: PolicyLevel): Record<PolicyType, PolicyLevel> => ({
  fiscal: level,
  labor: level,
  tax: level,
  health: level,
  education: level,
  trade: level,
  immigration: level,
});

describe('getVpForNewProsperity (Prosperity track 0-10)', () => {
  it('gives VP equal to the new level inside the track', () => {
    // rules: scoringData.ts JSDoc "Gain VP equal to the new Prosperity value"; PROSPERITY_LEVELS is 0-10
    expect(getVpForNewProsperity(0)).toBe(0);
    expect(getVpForNewProsperity(1)).toBe(1);
    expect(getVpForNewProsperity(5)).toBe(5);
    expect(getVpForNewProsperity(10)).toBe(10);
  });

  it('gives 0 for levels above the top of the track and for negative levels', () => {
    // rules: scoringData.ts PROSPERITY_LEVELS defines only levels 0-10; no track value exists outside it
    expect(getVpForNewProsperity(11)).toBe(0);
    expect(getVpForNewProsperity(99)).toBe(0);
    expect(getVpForNewProsperity(-1)).toBe(0);
    expect(getVpForNewProsperity(-10)).toBe(0);
  });
});

describe('Working Class Prosperity action VP (p. 16; scoring.ts JSDoc)', () => {
  it('Education and Luxury score the new Prosperity level with no bonus', () => {
    // rules: scoring.ts JSDoc "@returns Total VP gained for 1 Prosperity step"; VP equal new level (p. 16)
    expect(calculateWorkingClassProsperityVp(0, 'education')).toEqual({
      gainedVp: 1,
      newLevel: 1,
      bonusVp: 0,
    });
    expect(calculateWorkingClassProsperityVp(0, 'luxury')).toEqual({
      gainedVp: 1,
      newLevel: 1,
      bonusVp: 0,
    });
  });

  it('Healthcare adds the +2 bonus VP on top of the new level', () => {
    // rules: scoring.ts JSDoc "Special bonus for Use Healthcare: +2 bonus VP"; FactionReference "Healthcare also gives 2 VP"
    expect(calculateWorkingClassProsperityVp(0, 'healthcare')).toEqual({
      gainedVp: 3,
      newLevel: 1,
      bonusVp: 2,
    });
    expect(calculateWorkingClassProsperityVp(5, 'healthcare')).toEqual({
      gainedVp: 8,
      newLevel: 6,
      bonusVp: 2,
    });
  });

  it('an action at level 5 with Education reaches level 6 and scores 6 VP', () => {
    // rules: scoring.ts JSDoc VP equal new Prosperity value (p. 16)
    expect(calculateWorkingClassProsperityVp(5, 'education')).toEqual({
      gainedVp: 6,
      newLevel: 6,
      bonusVp: 0,
    });
  });

  it('an action at level 9 reaches the top level 10 (10 VP, or 12 with Healthcare)', () => {
    // rules: scoring.ts JSDoc VP equal new level + Healthcare bonus +2 (p. 16)
    expect(calculateWorkingClassProsperityVp(9, 'education')).toEqual({
      gainedVp: 10,
      newLevel: 10,
      bonusVp: 0,
    });
    expect(calculateWorkingClassProsperityVp(9, 'healthcare')).toEqual({
      gainedVp: 12,
      newLevel: 10,
      bonusVp: 2,
    });
  });

  it('at level 10 the level does not rise; 10 base VP are still gained and Healthcare keeps its +2 bonus', () => {
    // rules: rulebook p. 16, 24, 35: Prosperity cannot rise above 10, but Healthcare still gives +2 bonus VP
    expect(calculateWorkingClassProsperityVp(10, 'healthcare')).toEqual({
      gainedVp: 12,
      newLevel: 10,
      bonusVp: 2,
    });
    expect(calculateWorkingClassProsperityVp(10, 'education')).toEqual({
      gainedVp: 10,
      newLevel: 10,
      bonusVp: 0,
    });
    expect(calculateWorkingClassProsperityVp(10, 'luxury')).toEqual({
      gainedVp: 10,
      newLevel: 10,
      bonusVp: 0,
    });
  });
});

describe('Middle Class Prosperity action VP (scoring.ts reuses WC rules)', () => {
  it('matches the Working Class table for every action and the top level', () => {
    // rules: rulebook p. 16, 24, 35: MC uses the same VP gains as WC (+2 for Healthcare, also at Level 10)
    const cases: readonly (readonly [number, ProsperityAction, number, number, number])[] = [
      // currentLevel, action, gainedVp, newLevel, bonusVp
      [0, 'luxury', 1, 1, 0], // new level 1 = 1 VP
      [0, 'healthcare', 3, 1, 2], // new level 1 + 2 bonus
      [4, 'education', 5, 5, 0], // new level 5 = 5 VP
      [4, 'healthcare', 7, 5, 2], // new level 5 + 2 bonus
      [9, 'luxury', 10, 10, 0], // new level 10 = 10 VP
      [9, 'healthcare', 12, 10, 2], // new level 10 + 2 bonus
      [10, 'education', 10, 10, 0], // top level: level stays, 10 base VP, no bonus
      [10, 'healthcare', 12, 10, 2], // top level with Healthcare: 10 base VP + 2 bonus
      [10, 'luxury', 10, 10, 0], // top level with Luxury: 10 base VP, no bonus
    ];
    for (const [level, action, gainedVp, newLevel, bonusVp] of cases) {
      expect(calculateMiddleClassProsperityVp(level, action)).toEqual({
        gainedVp,
        newLevel,
        bonusVp,
      });
    }
  });
});

describe('canMiddleClassGainProsperity (Scoring Phase, p. 25)', () => {
  it('grants the free Prosperity only when Prosperity is lower than fully operational Companies', () => {
    // rules: scoring.ts JSDoc / roundFlow.ts "score-mc": Prosperity below fully operational Companies (p. 25)
    expect(canMiddleClassGainProsperity(0, 0)).toBe(false);
    expect(canMiddleClassGainProsperity(0, 1)).toBe(true);
    expect(canMiddleClassGainProsperity(2, 3)).toBe(true);
    expect(canMiddleClassGainProsperity(3, 3)).toBe(false);
    expect(canMiddleClassGainProsperity(8, 7)).toBe(false);
    expect(canMiddleClassGainProsperity(9, 10)).toBe(true);
  });

  it('cannot move past the top level 10 even with more Companies', () => {
    // rules: scoring.ts maxLevel comment "The MC Prosperity track only goes to 10"; scoringData PROSPERITY_LEVELS 0-10
    expect(canMiddleClassGainProsperity(10, 10)).toBe(false);
    expect(canMiddleClassGainProsperity(10, 11)).toBe(false);
    expect(canMiddleClassGainProsperity(10, 8)).toBe(false);
  });
});

describe('calculateStateAgendaVp (Scoring Phase, p. 28-29; scoring.ts JSDoc)', () => {
  it('gives 1 VP per matching Policy: all 7 matching gives 7', () => {
    // rules: scoring.ts JSDoc "Gain 1 VP for each Policy that matches the card's target section" (max 7)
    expect(calculateStateAgendaVp(policiesAt('A'), policiesAt('A'))).toBe(7);
  });

  it('gives 0 when none of the 7 Policies matches', () => {
    // rules: POLITICAL_AGENDA_POLICIES_1_5 + _6_7 cover all 7 Policies; one VP per match
    expect(calculateStateAgendaVp(policiesAt('A'), policiesAt('C'))).toBe(0);
  });

  it('counts a mismatch on P6 Trade and on P7 Immigration', () => {
    // rules: scoring.ts JSDoc all 7 Policies, max 7
    const policies = policiesAt('B');
    expect(calculateStateAgendaVp(policies, { ...policiesAt('B'), trade: 'C' })).toBe(6);
    expect(calculateStateAgendaVp(policies, { ...policiesAt('B'), immigration: 'A' })).toBe(6);
  });

  it('counts only P1-P5 when P6 and P7 differ', () => {
    // rules: scoring.ts JSDoc one VP per matching Policy; 5 of 7 match here
    expect(
      calculateStateAgendaVp(policiesAt('A'), {
        ...policiesAt('A'),
        trade: 'C',
        immigration: 'C',
      })
    ).toBe(5);
  });

  it('adds the individual matches across mixed Policies', () => {
    // rules: scoring.ts JSDoc 1 VP per matching Policy; fiscal, tax, education, trade match -> 4
    const policies: Record<PolicyType, PolicyLevel> = {
      fiscal: 'A',
      labor: 'B',
      tax: 'C',
      health: 'A',
      education: 'B',
      trade: 'C',
      immigration: 'A',
    };
    const agenda: Record<PolicyType, PolicyLevel> = {
      fiscal: 'A',
      labor: 'A',
      tax: 'C',
      health: 'C',
      education: 'B',
      trade: 'C',
      immigration: 'B',
    };
    expect(calculateStateAgendaVp(policies, agenda)).toBe(4);
  });
});
