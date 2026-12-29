import { describe, expect, it } from 'vitest';
import { parseHash } from '@/logic/route';

describe('parseHash with stale or damaged hashes', () => {
  it('falls back to guide for a screen that no longer exists or has wrong case', () => {
    // rules: route.ts parseHash returns the matching SCREENS entry, otherwise 'guide'
    expect(parseHash('#4p/removed-screen')).toEqual({ setup: '4p', screen: 'guide' });
    expect(parseHash('#4p/policies-old')).toEqual({ setup: '4p', screen: 'guide' });
    expect(parseHash('#4p/POLICIES')).toEqual({ setup: '4p', screen: 'guide' });
  });

  it('keeps the raw setup segment without validating it', () => {
    // rules: route.ts Route.setup is the raw segment; "nothing is checked here beyond no / and no #"
    expect(parseHash('#old-setup/policies')).toEqual({ setup: 'old-setup', screen: 'policies' });
    expect(parseHash('#5p/policies')).toEqual({ setup: '5p', screen: 'policies' });
    expect(parseHash('#nonsense/working')).toEqual({ setup: 'nonsense', screen: 'working' });
  });

  it('treats extra path parts, queries and fragments as an unknown screen', () => {
    // rules: route.ts parseHash splits at the first / and matches the remaining text as one screen token
    expect(parseHash('#4p/working/extra')).toEqual({ setup: '4p', screen: 'guide' });
    expect(parseHash('#4p/policies?x=1')).toEqual({ setup: '4p', screen: 'guide' });
    expect(parseHash('#4p/policies#frag')).toEqual({ setup: '4p', screen: 'guide' });
  });

  it('handles empty and bare hashes', () => {
    // rules: route.ts parseHash defaults a missing setup to '' and an unknown screen to 'guide'
    expect(parseHash('#')).toEqual({ setup: '', screen: 'guide' });
    expect(parseHash('#/')).toEqual({ setup: '', screen: 'guide' });
    expect(parseHash('#4p/')).toEqual({ setup: '4p', screen: 'guide' });
    expect(parseHash('#/policies')).toEqual({ setup: '', screen: 'policies' });
  });

  it('accepts an address without the leading #', () => {
    // rules: route.ts parseHash strips a leading # when present
    expect(parseHash('4p/round')).toEqual({ setup: '4p', screen: 'round' });
    expect(parseHash('policies')).toEqual({ setup: 'policies', screen: 'guide' });
  });
});
