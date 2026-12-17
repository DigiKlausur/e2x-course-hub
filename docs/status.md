# Status

_Last updated: 2026-12-17_

## Where things stand

Workspace setups for terms are in place, end to end:

- **Resource categories** replace the single resource tier: each spawn role has
  independent choices (e.g. compute, GPU), each with a safe `default_option`.
- **Workspace presets** in the infrastructure catalog bundle an image with resource
  options. A term can start from a preset; the hub stores the preset name and a
  snapshot, and reports how the term relates to it (as picked, customized, older
  version, needs attention).
- **New terms** copy the latest term (keeping a pinned tag), or must pick a preset when
  the catalog has presets and there is nothing usable to copy. The first term of a
  course stores no resource choices.
- **UI**: workspace setup card on the semester page, preset picker in the Change and
  create dialogs, advanced view for individual options; documented in the semester
  guide.
- **Presets must be complete** (latest change): a catalog preset must select an option
  for every category of every spawn role, or the catalog fails to load. Term setups
  and stored snapshots keep the default fallback.
  See [decision 0001](decisions/0001-complete-workspace-presets.md).
- **Presets name their image tag** (latest change): there is no "family's default tag"
  for presets any more, and a new tag is a new preset version. Changing a term's image
  also requires a tag. See [decision 0004](decisions/0004-presets-pin-their-tag.md).

The companion package `e2x-course-hub-kubespawner` provides the catalog (including
presets) and follows the same contract; its tests and README cover the rule above.

## Next steps

Implement [decision 0002](decisions/0002-workspace-is-standard-or-custom.md): a
semester's workspace is either a standard workspace or custom. One commit per step:

1. ✅ **Backend:** the `customized` status is removed; saving values that differ from
   the picked preset makes the term custom; a stored label whose values differ is
   reported as custom (no migration, only local data). Creating a semester takes a
   workspace choice tagged by `kind` (`preset` or `custom`).
2. ✅ **Workspace details components** (read-only): `WorkspaceChanges` (old → new).
   `WorkspaceDetails` was replaced by the read-only editor (step 3).
3. ✅ **Change dialog:** preset cards plus a Custom workspace card; custom terms open
   the editor directly. The editor uses rich dropdowns, see
   [decision 0003](decisions/0003-custom-workspace-editor.md). A card's Details opens
   the editor's layout read-only (Back, Customize, Use this workspace).
4. ✅ **Semester card:** name, purpose and a Details link for every semester (read-only
   editor layout); the "Software" line is gone. An older version shows "Update
   available" and "Review update", which lists the changes (old → new) with "Update to
   current version".
5. ✅ **Create semester dialog:** when a choice is required, a Custom card (defaults,
   adjusted after creating) next to the presets. A card's Details shows the read-only
   editor layout (Back, Use this workspace); no Customize yet, see the stepper idea.
6. ✅ **Texts and docs:** "workspace" in all UI texts; the copy is explained when
   picking and in the older-version note; the semester guide describes the new flow.

### Small maintenance tasks

- Remove unused frontend dependencies, e.g. `@radix-ui/react-accordion`,
  `@radix-ui/react-dialog`, `@radix-ui/react-label` and `@radix-ui/react-slot` are not
  imported anywhere (also removes duplicated Radix internals from the lockfile).
- `npm audit` reports 18 vulnerabilities (1 critical) in the frontend's existing
  dependencies (seen in the Docker build on 2026-12-14); check and update.

### Afterwards: robustness against a missing or changed catalog

Goal: neither the hub nor the course service fails because of the provider or its
catalog. Affected parts degrade instead (e.g. "workspaces unavailable", a value shown as
no longer available), and the rest keeps working.

Known cases:

- No catalog provider registered: the hub breaks.
- A resource option's key is renamed in the catalog: the frontend breaks for terms that
  still use the old key.
- ✅ A preset is removed or its key renamed: the term shows "No longer offered" (servers
  still start), and a new term must pick a workspace instead of copying it.

First step: an audit of further cases, e.g. provider missing or raising, invalid
catalog, and catalog changes (image family, tag, category, option or spawn role removed
or renamed) against stored terms and preset snapshots, in the hub, the service and the
frontend. Then fix them case by case, each with a test.

## Open questions

- None at the moment. (Answered: workspaces exist only in local data, so contract
  changes such as decision 0004 need no migration; recreate local terms instead. A
  preset's texts follow the catalog while it exists; only its values are versioned.)

## Parked ideas

- **Stepper for creating a semester** instead of the small dialog (e.g. Semester →
  Access period → Workspace → Review), reusing the cards, details and editor. Decided:
  the stepper lets you customize the workspace right away. This needs the backend's
  `CustomWorkspace` to carry an image and options (today it always means the defaults).
- **What a new semester takes over from the previous one** (part of the stepper,
  undecided). Today a standard workspace is copied as it is (tag, options, snapshot), so
  it can start as an older version; a custom one gets the family's current default tag.
  Options:
  - A: keep everything from the previous semester.
  - B: let the user choose between the previous and the current versions.
  - C: use the current versions by default (current preset; for custom, the current
    default tag) and show what changes (old → new), with an opt-out to keep the
    previous semester's settings.
