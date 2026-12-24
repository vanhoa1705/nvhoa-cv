/** Which CV section is open, which one is being asked about, and which one should not be asked about again. */
export type FlowState = {
  active: string | null;
  pending: string | null;
  /** Declined or closed at this door: no question until the visitor walks away. */
  dismissed: string | null;
  projectIndex: number;
  visited: readonly string[];
};

export type FlowAction =
  | { type: 'arrive' | 'open'; id: string }
  | { type: 'confirm' | 'decline' | 'close' | 'leaveDoor' }
  | { type: 'project'; delta: number; count: number };

export const INITIAL_FLOW: FlowState = { active: null, pending: null, dismissed: null, projectIndex: 0, visited: [] };

function open(state: FlowState, id: string): FlowState {
  const visited = state.visited.includes(id) ? state.visited : [...state.visited, id];
  return { active: id, pending: null, dismissed: null, projectIndex: 0, visited };
}

/** Brings a scene that has just become ready in line with what happened in the menu while it was being built. */
export function joinScene(
  flow: FlowState,
  scene: { standAt(id: string): void },
  dispatch: (action: FlowAction) => void
): void {
  const place = flow.active ?? flow.pending;
  if (place) scene.standAt(place);
  // The visitor starts at the gate, so they are not at the door they closed.
  else dispatch({ type: 'leaveDoor' });
}

export function areaFlow(state: FlowState, action: FlowAction): FlowState {
  switch (action.type) {
    case 'arrive':
      return state.active || state.dismissed === action.id ? state : { ...state, pending: action.id };
    case 'open':
      return open(state, action.id);
    case 'confirm':
      return state.pending ? open(state, state.pending) : state;
    case 'decline':
      return state.pending ? { ...state, pending: null, dismissed: state.pending } : state;
    case 'close':
      return state.active ? { ...state, active: null, dismissed: state.active } : state;
    case 'leaveDoor':
      return { ...state, dismissed: null };
    case 'project':
      return action.count > 0
        ? { ...state, projectIndex: (state.projectIndex + action.delta + action.count) % action.count }
        : state;
  }
}
