# theme.domi.ninja

This is an experimental project. Commit verified changes and deploy them immediately with `pp deploy` from the repository root. Check the release on https://theme.domi.ninja.

After deployment, run CodeRabbit on the commits since the previous production release. Check each finding against the code. If a finding needs a fix, implement it, verify it, and deploy a follow-up release.

Write styles in stylesheets or Tailwind classes. Use classes, native element state, or ARIA attributes for interactions. Keep JavaScript style writes out of components, browser checks, and tests.

## Design Consistency & Mandatory Visual Review

Before committing or finishing any UI, styling, or theme-generation change, run a mandatory visual design review on real rendered screenshots (not just DOM assertions):

1. **Enforce component consistency**:
   - All text inputs, textareas, selects, and outline controls (`Input`, `Textarea`, `SelectTrigger`, `Button variant="outline"`, `Toggle variant="outline"`, native selects) must share consistent surface (`bg-background`) and border (`border-input`) styling — never mix transparent/card-colored inputs with `bg-background` selects or outline buttons.
   - Elements sitting inside a `Card` (such as divider labels) must use `bg-card`, not `bg-background`.
   - Every interactive control must use the theme's `--ring` focus ring (`focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`), never raw browser default focus outlines or Tailwind's hardcoded blue ring.
   - Hover and active states must be clearly visible across both light and dark modes (prefer OKLab `color-mix` over low-contrast alpha fades).
2. **Capture and inspect screenshots before finishing**:
   - Render the built app in headless Chrome across **both light and dark modes** (and relevant interactive states: `:hover`, `:focus-visible`, popovers, dialogs, wide viewports).
   - Inspect every screenshot for visual weirdness, clipped rings, mismatched control surfaces, unreadable text, awkward wrapping, or broken spacing — and fix issues immediately before finishing.
   - When available in the harness/orchestrator, delegate an independent visual review of the screenshots to a second review agent (for example via `delegate_task` or a fresh review subagent) so a fresh pair of eyes audits the rendered UI alongside code review.
