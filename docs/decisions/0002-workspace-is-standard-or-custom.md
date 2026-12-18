# 0002: A semester's workspace is either a standard workspace or custom

_Date: 2026-12-14 · Status: accepted, not yet implemented_

## Context

A term (semester) can start from a workspace preset ("standard workspace"). Picking a
preset copies its values onto the term; the hub stores the preset name and a snapshot.
Values could then be changed one by one in the advanced view, and the term was shown as
"Datascience (customized)".

That label has no boundary: every value can be changed, so a "customized Datascience"
could in fact be an ML setup. The advanced view also mixed two jobs: editing values and
showing how the provider's current preset differs from the term's.

## Decision

- **A term's workspace is either a standard workspace or a custom workspace.** A term
  labelled with a preset has exactly the preset's values as they were when picked.
  Saving values that differ from them makes the workspace custom: the preset name and
  snapshot are cleared. The `customized` status is removed.
- **"Older version" stays.** If the provider changes a preset after a term picked it,
  the term still is that preset, in an older version. Nothing changes on its own.
- **A custom workspace keeps no link to the preset it came from.** Where to draw the
  line ("mostly Datascience") cannot be decided, so no "started from" note.
- **A term counts as a standard workspace only if one was picked**, never because its
  values happen to equal a preset.
- **Change dialog:** a term with a standard workspace opens the cards (the presets plus
  a **Custom workspace** card); a custom term opens the editor directly, with a way back
  to the cards. The Custom card is a UI choice, not a preset in the provider's catalog.
  It starts from the term's current values; for a new semester from the category
  defaults. It replaces the "Advanced settings" link.
- **The editor is only for custom workspaces.** It shows the descriptions, warnings and
  default option of categories and options, and no longer shows preset differences.
- **Details:** each preset card has a read-only details view (image, then per role every
  category's option with description and warning). The semester card shows the
  workspace name, description and a details link showing the term's own values.
  Cards show no single values (such as the former "Software: …" line); values only
  appear in the details.
- **Preset updates:** for a term on an older version, "Review update" opens a read-only
  view of the changed values (old → new). Its only action is "Update to current
  version".
- **The copy is explained where it matters:** one sentence when picking a workspace,
  and in the older-version note. No "based on" wording elsewhere.
- **One term in the UI: "workspace"** (no longer "setup" / "workspace setup").

## Rejected alternatives

- **Keep "customized" with the preset name.** Has no boundary; see context.
- **Recognize a custom workspace as a preset when its values match one.** Would be
  convenient, but confusing: a workspace could change its name without anyone picking
  anything.
- **Remember "started from" for custom workspaces.** No meaningful line to draw.
- **Make "Custom" a preset in the provider's catalog.** Custom is not something the
  provider defines; a term without stored resource options already gets the category
  defaults.

## Consequences

- Existing `customized` terms must become custom (preset name and snapshot cleared).
- Creating a semester accepts "custom" as an explicit choice, next to a preset.
- Until the semester stepper exists, a new semester with a custom workspace starts with
  the defaults and is adjusted via Change.
- What a new semester takes over from the previous one (image tag, current version of
  its preset) is left open; it belongs to the stepper (see status).
