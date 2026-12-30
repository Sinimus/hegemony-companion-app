import { describe, expect, it } from 'vitest';
import { getWealthSpace } from '@/logic/scoring';

// rules: scoringData.ts WEALTH_TRACK bands (reproduce p. 21 examples 34 -> 2 VP, 57 -> 3 VP, 166 -> 7 VP)
const boundaries: readonly (readonly [number, number])[] = [
  [0, 0], // WEALTH_TRACK[0]: 0 -> space 0
  [1, 1], // WEALTH_TRACK[1]: 1-24 -> space 1
  [24, 1],
  [25, 2], // WEALTH_TRACK[2]: 25-49 -> space 2
  [49, 2],
  [50, 3], // WEALTH_TRACK[3]: 50-74 -> space 3
  [74, 3],
  [75, 4], // WEALTH_TRACK[4]: 75-99 -> space 4
  [99, 4],
  [100, 5], // WEALTH_TRACK[5]: 100-124 -> space 5
  [124, 5],
  [125, 6], // WEALTH_TRACK[6]: 125-149 -> space 6
  [149, 6],
  [150, 7], // WEALTH_TRACK[7]: 150-174 -> space 7
  [174, 7],
  [175, 8], // WEALTH_TRACK[8]: 175-199 -> space 8
  [199, 8],
  [200, 9], // WEALTH_TRACK[9]: 200-249 -> space 9
  [249, 9],
  [250, 10], // WEALTH_TRACK[10]: 250-299 -> space 10
  [299, 10],
  [300, 11], // WEALTH_TRACK[11]: 300-349 -> space 11
  [349, 11],
  [350, 12], // WEALTH_TRACK[12]: 350-399 -> space 12
  [399, 12],
  [400, 13], // WEALTH_TRACK[13]: 400-449 -> space 13
  [449, 13],
  [450, 14], // WEALTH_TRACK[14]: 450-499 -> space 14
  [499, 14],
  [500, 15], // WEALTH_TRACK[15]: 500 and above -> space 15
];

describe('getWealthSpace (Capitalist Scoring Phase, p. 21)', () => {
  it('maps every bracket boundary of WEALTH_TRACK to its space', () => {
    // rules: scoringData.ts WEALTH_TRACK minCapital/maxCapital bands (p. 21)
    for (const [capital, space] of boundaries) {
      expect(getWealthSpace(capital)).toBe(space);
    }
  });

  it('maps negative Capital to the start space 0', () => {
    // rules: scoring.ts getWealthSpace JSDoc "Negative Capital counts as 0, the start space"
    expect(getWealthSpace(-1)).toBe(0);
    expect(getWealthSpace(-100)).toBe(0);
  });

  it('maps Capital above the top bracket to the last space 15', () => {
    // rules: scoringData.ts WEALTH_TRACK last band 500-Infinity -> space 15
    expect(getWealthSpace(501)).toBe(15);
    expect(getWealthSpace(1000)).toBe(15);
    expect(getWealthSpace(100000)).toBe(15);
  });
});
