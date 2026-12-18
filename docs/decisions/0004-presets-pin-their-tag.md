# 0004: Workspace presets name their image tag

_Date: 2026-12-17 · Status: accepted_

## Context

A workspace preset could leave out its image tag; the term then got the image family's
current `default_tag`. So a preset did not fully say what a semester gets: the tag
depended on the catalog's default at the time of picking.

This also made the comparison with the preset special: a term's tag only counted if the
preset pinned one. When the default tag moved on, semesters on an unpinned preset showed
no change, so there was no update to offer.

The same guess existed in the API for changing a term's image: a family without a tag
got the default tag.

## Decision

- A workspace preset always names its image tag (`WorkspacePreset.image` is an
  `ImageSelection`, tag required). A catalog with a preset without a tag fails to load.
- The tag always counts as part of the preset. Another tag on the term makes it custom;
  a new tag in the preset is a new version, shown as "older version" with an update.
- Changing a term's image requires family and tag (no default filled in).
- `PartialImageSelection` and `resolve_image_selection` are removed, also from the
  contract.
- Stored preset snapshots must have a tag too (no lenient model for old snapshots).

## Rejected alternatives

- **Keep the tag optional, meaning "always the current default".** Convenient for
  providers, but a semester's image would be decided by a guess at picking time, and
  updates would stay invisible.
- **Keep old snapshots without a tag loadable.** Would keep the special case in the
  comparison. Workspaces only exist in local data so far, so recreating those terms is
  cheaper.

## Consequences

- Preset YAML files must name a tag; providers bump it to release a new version. Terms
  that picked the preset are then offered the update (old → new).
- Local terms with a snapshot without a tag no longer load; recreate them. No
  migration (no deployment has workspaces).
- A new term that copies the latest one keeps a standard workspace's tag (so it still
  matches its preset); a custom workspace still gets the family's current default tag.
  What a new semester takes over in general stays parked for the stepper (see status).
- Unlike decision 0001 (categories), the rule applies to snapshots as well: a category
  can be added to a catalog later, a missing tag cannot appear later.
- `e2x-course-hub-kubespawner` needs no code change; its README and tests name tags.
