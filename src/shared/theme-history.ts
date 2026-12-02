export type ThemeHistoryState<T> = {
  past: T[];
  future: T[];
};

export const THEME_HISTORY_LIMIT = 100;

export function pushHistory<T>(
  state: ThemeHistoryState<T>,
  previous: T,
  limit = THEME_HISTORY_LIMIT,
): ThemeHistoryState<T> {
  const past =
    state.past.length < limit
      ? [...state.past, previous]
      : [...state.past.slice(state.past.length - limit + 1), previous];
  return { past, future: [] };
}

export function undoHistory<T>(
  state: ThemeHistoryState<T>,
  current: T,
  limit = THEME_HISTORY_LIMIT,
): { state: ThemeHistoryState<T>; target: T } | null {
  if (!state.past.length) return null;
  const target = state.past[state.past.length - 1]!;
  const past = state.past.slice(0, -1);
  const future =
    state.future.length < limit
      ? [...state.future, current]
      : [...state.future.slice(state.future.length - limit + 1), current];
  return { state: { past, future }, target };
}

export function redoHistory<T>(
  state: ThemeHistoryState<T>,
  current: T,
  limit = THEME_HISTORY_LIMIT,
): { state: ThemeHistoryState<T>; target: T } | null {
  if (!state.future.length) return null;
  const target = state.future[state.future.length - 1]!;
  const future = state.future.slice(0, -1);
  const past =
    state.past.length < limit
      ? [...state.past, current]
      : [...state.past.slice(state.past.length - limit + 1), current];
  return { state: { past, future }, target };
}
