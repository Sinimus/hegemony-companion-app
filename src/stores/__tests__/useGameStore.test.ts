import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETUP, type GameSetup } from '@/logic/setup';
import { useGameStore } from '@/stores/useGameStore';
import type { PolicyLevel, PolicyType } from '@/types/game';

// rules: useGameStore.ts INITIAL_POLICIES comment: fiscal C (p. 30), tax A, health B, education C
// (p. 30-31, Tax Multiplier 5 p. 8); labor, trade and immigration start in B (unverified).
const START_POLICIES: Record<PolicyType, PolicyLevel> = {
  fiscal: 'C',
  labor: 'B',
  tax: 'A',
  health: 'B',
  education: 'C',
  trade: 'B',
  immigration: 'B',
};

function resetStore(): void {
  useGameStore.setState({
    policies: START_POLICIES,
    setup: DEFAULT_SETUP,
    setupSegment: '',
    screen: 'guide',
    playerCount: DEFAULT_SETUP.classCount,
  });
}

beforeEach(() => {
  resetStore();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('useGameStore.setPolicy', () => {
  it('updates one Policy without changing the other six or mutating the previous object', () => {
    // rules: useGameStore.ts setPolicy merges { ...state.policies, [policy]: level }
    const before = useGameStore.getState().policies;
    useGameStore.getState().setPolicy('fiscal', 'A');
    const after = useGameStore.getState().policies;
    expect(after.fiscal).toBe('A');
    expect(after).not.toBe(before);
    expect(before.fiscal).toBe('C'); // initial fiscal C (p. 30)
    expect({ ...after, fiscal: 'C' }).toEqual(START_POLICIES);
  });

  it('sets each of the seven Policies independently', () => {
    // rules: types/game.ts PolicyType lists all 7 Policies
    const changes: readonly (readonly [PolicyType, PolicyLevel])[] = [
      ['fiscal', 'B'],
      ['labor', 'A'],
      ['tax', 'C'],
      ['health', 'A'],
      ['education', 'B'],
      ['trade', 'C'],
      ['immigration', 'A'],
    ];
    for (const [policy, level] of changes) {
      useGameStore.getState().setPolicy(policy, level);
    }
    expect(useGameStore.getState().policies).toEqual({
      fiscal: 'B',
      labor: 'A',
      tax: 'C',
      health: 'A',
      education: 'B',
      trade: 'C',
      immigration: 'A',
    });
  });
});

describe('useGameStore.setSetup', () => {
  it('normalizes the setup, updates playerCount and setupSegment, and replaces the address hash', () => {
    // rules: useGameStore.ts setSetup calls normalizeSetup/setupToSegment and history.replaceState
    // with buildHash; setup.ts normalizeSetup keeps one class human and deduplicates in canonical order
    const replaceState = vi.fn();
    vi.stubGlobal('history', { replaceState });
    useGameStore.setState({ screen: 'policies' });
    const next: GameSetup = {
      classCount: 3,
      automas: ['capitalist', 'working', 'working'],
      modules: ['alternativeEvents', 'hiddenAgendas', 'hiddenAgendas'],
    };
    useGameStore.getState().setSetup(next);
    const state = useGameStore.getState();
    expect(state.setup).toEqual({
      classCount: 3,
      automas: ['working', 'capitalist'],
      modules: ['hiddenAgendas'],
    });
    expect(state.playerCount).toBe(3);
    expect(state.setupSegment).toBe('3p+wca+cca+ha');
    expect(state.screen).toBe('policies');
    expect(replaceState).toHaveBeenCalledTimes(1);
    expect(replaceState).toHaveBeenCalledWith(null, '', '#3p+wca+cca+ha/policies');
  });

  it('writes modules in MODULES order and omits guide from the address', () => {
    // rules: setup.ts MODULES order; route.ts buildHash omits the guide screen
    const replaceState = vi.fn();
    vi.stubGlobal('history', { replaceState });
    useGameStore.getState().setSetup({
      classCount: 4,
      automas: [],
      modules: ['historicalEvents', 'crisisResponse', 'actionCards'],
    });
    expect(useGameStore.getState().setupSegment).toBe('4p+cr+ac+he');
    expect(replaceState).toHaveBeenCalledWith(null, '', '#4p+cr+ac+he');
  });
});

describe('useGameStore.setPlayerCount', () => {
  it('changes classCount through setSetup and drops Automas/modules that no longer fit', () => {
    // rules: useGameStore.ts setPlayerCount calls setSetup(withClassCount(...)); setup.ts normalizeSetup
    // keeps at most classCount - 1 Automas (C&C p. 3) and drops alternativeEvents below 4 classes (C&C p. 15)
    const replaceState = vi.fn();
    vi.stubGlobal('history', { replaceState });
    useGameStore.getState().setSetup({
      classCount: 4,
      automas: ['working', 'middle', 'capitalist'],
      modules: ['alternativeEvents', 'hiddenAgendas'],
    });
    replaceState.mockClear();
    useGameStore.getState().setPlayerCount(2);
    const state = useGameStore.getState();
    expect(state.playerCount).toBe(2);
    expect(state.setup).toEqual({
      classCount: 2,
      automas: ['working'],
      modules: ['hiddenAgendas'],
    });
    expect(state.setupSegment).toBe('2p+wca+ha');
    expect(replaceState).toHaveBeenCalledWith(null, '', '#2p+wca+ha');
  });

  it('moving from 4 to 3 classes drops alternativeEvents and the last Automa in turn order', () => {
    // rules: setup.ts normalizeSetup slice(0, classCount - 1) and ae only with 4 classes
    const replaceState = vi.fn();
    vi.stubGlobal('history', { replaceState });
    useGameStore.getState().setSetup({
      classCount: 4,
      automas: ['working', 'middle', 'capitalist'],
      modules: ['alternativeEvents'],
    });
    replaceState.mockClear();
    useGameStore.getState().setPlayerCount(3);
    const state = useGameStore.getState();
    expect(state.playerCount).toBe(3);
    expect(state.setup).toEqual({
      classCount: 3,
      automas: ['working', 'middle'],
      modules: [],
    });
    expect(state.setupSegment).toBe('3p+wca+mca');
  });

  it('keeps 4 classes and writes 4p', () => {
    // rules: useGameStore.ts setPlayerCount updates setup, setupSegment and playerCount
    const replaceState = vi.fn();
    vi.stubGlobal('history', { replaceState });
    useGameStore.getState().setPlayerCount(4);
    const state = useGameStore.getState();
    expect(state.playerCount).toBe(4);
    expect(state.setup).toEqual({ classCount: 4, automas: [], modules: [] });
    expect(state.setupSegment).toBe('4p');
    expect(replaceState).toHaveBeenCalledWith(null, '', '#4p');
  });
});

describe('useGameStore.resetGame', () => {
  it('resets all seven Policies to the start of the game', () => {
    // rules: useGameStore.ts INITIAL_POLICIES: fiscal C, tax A, health B, education C (p. 30-31),
    // labor/trade/immigration B (unverified); App.tsx "Reset all policies to the start of the game?"
    useGameStore.getState().setPolicy('fiscal', 'A');
    useGameStore.getState().setPolicy('tax', 'C');
    useGameStore.getState().setPolicy('health', 'A');
    useGameStore.getState().resetGame();
    expect(useGameStore.getState().policies).toEqual(START_POLICIES);
  });
});

describe('stale localStorage cleanup on load', () => {
  it('removes the old hegemony-storage key and leaves other keys alone', async () => {
    // rules: useGameStore.ts comment "Policies used to be persisted; drop the stale copy"
    // -> localStorage.removeItem('hegemony-storage')
    const data = new Map<string, string>([
      ['hegemony-storage', '{"state":{"policies":{"fiscal":"B"}}}'],
      ['other-key', 'keep'],
    ]);
    const removeItem = vi.fn((key: string) => {
      data.delete(key);
    });
    vi.stubGlobal('localStorage', {
      removeItem,
      getItem: vi.fn((key: string) => data.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => {
        data.set(key, value);
      }),
      clear: vi.fn(() => {
        data.clear();
      }),
      key: vi.fn(() => null),
      get length() {
        return data.size;
      },
    });
    vi.resetModules();
    await import('@/stores/useGameStore');
    expect(removeItem).toHaveBeenCalledWith('hegemony-storage');
    expect(data.has('hegemony-storage')).toBe(false);
    expect(data.get('other-key')).toBe('keep');
  });

  it('still loads the store with the start Policies when localStorage.removeItem throws', async () => {
    // rules: useGameStore.ts try/catch comment "Storage can be unavailable (private mode)"
    vi.stubGlobal('localStorage', {
      removeItem: vi.fn(() => {
        throw new Error('SecurityError');
      }),
    });
    vi.resetModules();
    const mod = await import('@/stores/useGameStore');
    expect(mod.useGameStore.getState().policies).toEqual(START_POLICIES);
  });
});
