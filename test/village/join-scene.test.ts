import { describe, expect, it } from 'vitest';
import { INITIAL_FLOW, areaFlow, joinScene } from '../../src/town-map/area-flow';
import type { FlowAction } from '../../src/town-map/area-flow';
import { STATIC_OBSTACLES } from '../../src/village/layout';
import { NavGrid } from '../../src/village/navigation';
import { Visitor } from '../../src/village/visitor';

const grid = new NavGrid([...STATIC_OBSTACLES]);

/** The page and a scene that becomes ready only after `before` has happened in the menu. */
function lateScene(...before: FlowAction[]) {
  const page = { flow: before.reduce(areaFlow, INITIAL_FLOW) };
  const dispatch = (action: FlowAction) => {
    page.flow = areaFlow(page.flow, action);
  };
  const visitor = new Visitor(grid, {
    onArrive: (id) => dispatch({ type: 'arrive', id }),
    onLeave: () => dispatch({ type: 'leaveDoor' })
  });
  joinScene(page.flow, visitor, dispatch);
  const walkTo = (id: string) => {
    visitor.walkTo(id);
    for (let i = 0; i < 60 * 40; i++) visitor.step({ x: 0, z: 0 }, 1 / 60);
  };
  return { page, dispatch, walkTo };
}

describe('joinScene', () => {
  it('asks on the first visit to a section closed before the scene was ready', () => {
    const { page, walkTo } = lateScene({ type: 'open', id: 'contact' }, { type: 'close' });
    walkTo('contact');
    expect(page.flow.pending).toBe('contact');
  });

  it('puts the visitor at the open section, so that closing it does not ask again', () => {
    const { page, dispatch, walkTo } = lateScene({ type: 'open', id: 'contact' });
    dispatch({ type: 'close' });
    expect(page.flow).toMatchObject({ pending: null, dismissed: 'contact' });
    walkTo('contact');
    expect(page.flow.pending).toBe('contact');
  });

  it('puts the visitor at the door of an unanswered question', () => {
    const { page, dispatch, walkTo } = lateScene({ type: 'arrive', id: 'contact' });
    dispatch({ type: 'decline' });
    walkTo('contact');
    expect(page.flow.pending).toBe('contact');
  });
});
