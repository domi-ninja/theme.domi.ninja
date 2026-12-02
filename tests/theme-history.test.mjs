import assert from "node:assert/strict";
import test from "node:test";

import {
  pushHistory,
  redoHistory,
  THEME_HISTORY_LIMIT,
  undoHistory,
} from "../src/shared/theme-history.ts";

test("undo and redo traverse history in order and branch cleanly on new edits", () => {
  let state = { past: [], future: [] };
  let current = "A";

  assert.equal(undoHistory(state, current), null);
  assert.equal(redoHistory(state, current), null);

  state = pushHistory(state, current);
  current = "B";
  state = pushHistory(state, current);
  current = "C";

  assert.deepEqual(state, { past: ["A", "B"], future: [] });

  const undo1 = undoHistory(state, current);
  assert.ok(undo1);
  state = undo1.state;
  current = undo1.target;
  assert.equal(current, "B");
  assert.deepEqual(state, { past: ["A"], future: ["C"] });

  const undo2 = undoHistory(state, current);
  assert.ok(undo2);
  state = undo2.state;
  current = undo2.target;
  assert.equal(current, "A");
  assert.deepEqual(state, { past: [], future: ["C", "B"] });
  assert.equal(undoHistory(state, current), null);

  const redo1 = redoHistory(state, current);
  assert.ok(redo1);
  state = redo1.state;
  current = redo1.target;
  assert.equal(current, "B");
  assert.deepEqual(state, { past: ["A"], future: ["C"] });

  // A new edit after undo clears the redo stack.
  state = pushHistory(state, current);
  current = "D";
  assert.deepEqual(state, { past: ["A", "B"], future: [] });
  assert.equal(redoHistory(state, current), null);
});

test("pushHistory, undoHistory, and redoHistory enforce the stack limit", () => {
  let state = { past: [], future: [] };
  for (let i = 0; i < THEME_HISTORY_LIMIT + 15; i++) {
    state = pushHistory(state, i);
  }
  assert.equal(state.past.length, THEME_HISTORY_LIMIT);
  assert.equal(state.past[0], 15);
  assert.equal(state.past[state.past.length - 1], THEME_HISTORY_LIMIT + 14);

  let small = { past: [1, 2, 3], future: [10, 20, 30] };
  const undone = undoHistory(small, 99, 3);
  assert.ok(undone);
  assert.deepEqual(undone.state.future, [20, 30, 99]);

  small = { past: [1, 2, 3], future: [10, 20, 30] };
  const redone = redoHistory(small, 99, 3);
  assert.ok(redone);
  assert.deepEqual(redone.state.past, [2, 3, 99]);
});
