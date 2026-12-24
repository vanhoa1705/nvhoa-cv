import { describe, expect, it } from 'vitest';
import { INITIAL_FLOW, areaFlow } from '../../src/town-map/area-flow';
import type { FlowAction } from '../../src/town-map/area-flow';

const after = (...actions: FlowAction[]) => actions.reduce(areaFlow, INITIAL_FLOW);

describe('areaFlow', () => {
  it('asks before entering on arrival', () => {
    expect(after({ type: 'arrive', id: 'skills' })).toMatchObject({ pending: 'skills', active: null });
  });

  it('opens and remembers a confirmed area', () => {
    const state = after({ type: 'arrive', id: 'skills' }, { type: 'confirm' });
    expect(state).toMatchObject({ pending: null, active: 'skills', visited: ['skills'] });
  });

  it('does not ask again after "not now" until the visitor leaves the door', () => {
    const declined = after({ type: 'arrive', id: 'skills' }, { type: 'decline' });
    expect(declined.pending).toBeNull();
    expect(areaFlow(declined, { type: 'arrive', id: 'skills' }).pending).toBeNull();
    const left = areaFlow(declined, { type: 'leaveDoor' });
    expect(areaFlow(left, { type: 'arrive', id: 'skills' }).pending).toBe('skills');
  });

  it('opens straight from the menu, even while another question is open', () => {
    const state = after({ type: 'arrive', id: 'skills' }, { type: 'open', id: 'relia' });
    expect(state).toMatchObject({ pending: null, active: 'relia', visited: ['relia'] });
  });

  it('does not ask at the door right after closing', () => {
    const closed = after({ type: 'open', id: 'relia' }, { type: 'close' });
    expect(closed.active).toBeNull();
    expect(areaFlow(closed, { type: 'arrive', id: 'relia' }).pending).toBeNull();
    expect(areaFlow(closed, { type: 'arrive', id: 'flynk' }).pending).toBe('flynk');
  });

  it('ignores arrivals while an area is open', () => {
    const state = after({ type: 'open', id: 'relia' }, { type: 'arrive', id: 'flynk' });
    expect(state).toMatchObject({ pending: null, active: 'relia' });
  });

  it('counts a place once however often it is opened', () => {
    const state = after({ type: 'open', id: 'relia' }, { type: 'close' }, { type: 'open', id: 'relia' });
    expect(state.visited).toEqual(['relia']);
  });

  it('cycles through projects and starts over in the next company', () => {
    const open = after({ type: 'open', id: 'relia' });
    const last = areaFlow(open, { type: 'project', delta: -1, count: 4 });
    expect(last.projectIndex).toBe(3);
    expect(areaFlow(last, { type: 'project', delta: 1, count: 4 }).projectIndex).toBe(0);
    expect(areaFlow(last, { type: 'project', delta: 1, count: 0 }).projectIndex).toBe(3);
    expect(areaFlow(last, { type: 'open', id: 'flynk' }).projectIndex).toBe(0);
  });

  it('keeps still when there is nothing to confirm, decline or close', () => {
    for (const type of ['confirm', 'decline', 'close'] as const) expect(after({ type })).toEqual(INITIAL_FLOW);
  });
});
