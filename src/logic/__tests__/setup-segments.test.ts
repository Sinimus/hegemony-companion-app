import { describe, expect, it } from 'vitest';
import {
  AUTOMA_CLASSES,
  DEFAULT_SETUP,
  MODULES,
  normalizeSetup,
  segmentToSetup,
  setupToSegment,
  type AutomaClass,
  type GameSetup,
  type Module,
} from '@/logic/setup';

describe('setup segment round trip', () => {
  it('round-trips every class count, Automa subset and module subset through its normalized form', () => {
    // rules: setup.ts normalizeSetup/setupToSegment/segmentToSetup; Automas in turn order (C&C p. 3),
    // at most classCount - 1 Automas so one class stays human, alternativeEvents only with 4 classes (C&C p. 15)
    const automasSubsets: AutomaClass[][] = [];
    for (let mask = 0; mask < (1 << AUTOMA_CLASSES.length); mask++) {
      automasSubsets.push(AUTOMA_CLASSES.filter((_, index) => (mask & (1 << index)) !== 0));
    }
    const moduleSubsets: Module[][] = [];
    for (let mask = 0; mask < (1 << MODULES.length); mask++) {
      moduleSubsets.push(
        MODULES.filter((_, index) => (mask & (1 << index)) !== 0).map((module) => module.id)
      );
    }

    for (const classCount of [2, 3, 4] as const) {
      for (const automas of automasSubsets) {
        for (const modules of moduleSubsets) {
          const setup: GameSetup = { classCount, automas, modules };
          const normalized = normalizeSetup(setup);
          const segment = setupToSegment(setup);

          expect(segmentToSetup(segment)).toEqual(normalized);
          expect(setupToSegment(segmentToSetup(segment) ?? DEFAULT_SETUP)).toBe(segment);
          // rules: setup.ts normalizeSetup comment: one class stays human and ae needs 4 classes
          expect(normalized.automas.length).toBeLessThanOrEqual(classCount - 1);
          expect(normalized.modules.includes('alternativeEvents') && classCount !== 4).toBe(false);
        }
      }
    }
  });
});

describe('segmentToSetup with damaged or stale segments', () => {
  it('ignores unknown tokens of any case and extra empty tokens', () => {
    // rules: setup.ts segmentToSetup "Unknown tokens are ignored"
    expect(segmentToSetup('4p++cr+')).toEqual({
      classCount: 4,
      automas: [],
      modules: ['crisisResponse'],
    });
    expect(segmentToSetup('4p+WCA+CR')).toEqual({ classCount: 4, automas: [], modules: [] });
    expect(segmentToSetup('4p+state+sca+nonsense')).toEqual({
      classCount: 4,
      automas: [],
      modules: [],
    });
  });

  it('deduplicates repeated Automa and module tokens', () => {
    // rules: setup.ts normalizeSetup deduplicated in turn order and MODULES order
    expect(segmentToSetup('4p+wca+wca+mca+cca+cca')).toEqual({
      classCount: 4,
      automas: ['working', 'middle', 'capitalist'],
      modules: [],
    });
    expect(segmentToSetup('4p+he+he+cr+cr+ha')).toEqual({
      classCount: 4,
      automas: [],
      modules: ['crisisResponse', 'hiddenAgendas', 'historicalEvents'],
    });
  });

  it('normalizes stale combinations by class count and turn order', () => {
    // rules: setup.ts normalizeSetup active classes, max classCount - 1 Automas (C&C p. 3),
    // alternativeEvents only with 4 classes (C&C p. 15)
    expect(segmentToSetup('3p+wca+mca+cca+ae+ha')).toEqual({
      classCount: 3,
      automas: ['working', 'middle'],
      modules: ['hiddenAgendas'],
    });
    expect(segmentToSetup('2p+wca+mca+cca+ae')).toEqual({
      classCount: 2,
      automas: ['working'],
      modules: [],
    });
    expect(segmentToSetup('4p+cca+wca+he+cr')).toEqual({
      classCount: 4,
      automas: ['working', 'capitalist'],
      modules: ['crisisResponse', 'historicalEvents'],
    });
  });

  it('returns null for empty, whitespace, wrong-case or damaged class-count tokens', () => {
    // rules: setup.ts segmentToSetup regex ^([234])p$ and "null when the first part is not 2p/3p/4p"
    expect(segmentToSetup('')).toBeNull();
    expect(segmentToSetup(' 4p')).toBeNull();
    expect(segmentToSetup('4p ')).toBeNull();
    expect(segmentToSetup('4P')).toBeNull();
    expect(segmentToSetup('+4p')).toBeNull();
    expect(segmentToSetup('5p+cr')).toBeNull();
    expect(segmentToSetup('0p')).toBeNull();
    expect(segmentToSetup('4p-wca')).toBeNull();
    expect(segmentToSetup('2p/working')).toBeNull();
  });
});

describe('setupToSegment canonical output', () => {
  it('writes Automas in turn order and modules in MODULES order', () => {
    // rules: setup.ts setupToSegment writes normalized Automas and modules in canonical order
    expect(
      setupToSegment({
        classCount: 4,
        automas: ['capitalist', 'working'],
        modules: ['historicalEvents', 'crisisResponse'],
      })
    ).toBe('4p+wca+cca+cr+he');
    expect(
      setupToSegment({
        classCount: 4,
        automas: ['middle', 'working', 'capitalist'],
        modules: ['historicalEvents', 'actionCards', 'alternativeEvents', 'hiddenAgendas', 'crisisResponse'],
      })
    ).toBe('4p+wca+mca+cca+cr+ae+ha+ac+he');
  });

  it('drops stale or invalid combinations and duplicates when writing', () => {
    // rules: setup.ts setupToSegment calls normalizeSetup; alternativeEvents only with 4 classes,
    // max classCount - 1 Automas (C&C p. 3, 15)
    expect(
      setupToSegment({
        classCount: 2,
        automas: ['capitalist', 'middle', 'working'],
        modules: ['alternativeEvents', 'hiddenAgendas', 'hiddenAgendas'],
      })
    ).toBe('2p+wca+ha');
    expect(
      setupToSegment({
        classCount: 3,
        automas: ['working', 'middle', 'capitalist'],
        modules: ['alternativeEvents'],
      })
    ).toBe('3p+wca+mca');
  });
});
