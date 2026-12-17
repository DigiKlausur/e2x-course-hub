# 0001: Workspace presets select an option for every resource category

_Date: 2026-12-14 · Status: accepted_

## Context

A workspace preset bundles an image with resource options per spawn role. Until now a
preset could leave out a role or category, which then used the category's
`default_option`, the same fallback terms use.

That made presets implicit: what a preset gives a term depended on the catalog's
current defaults, not on the preset itself. A provider could not see at a glance what a
preset selects.

## Decision

In a catalog, every workspace preset must select an option for **every category of
every spawn role** the catalog defines. Otherwise the catalog fails to load, with an
error naming the preset, the role and the missing categories.

The check is part of `InfrastructureCatalogOptions` (the catalog), not of
`WorkspacePreset` itself. A preset snapshot stored with a term is also a
`WorkspacePreset`, and older snapshots may lack a role or a category added later; they
must still load.

## Rejected alternatives

- **Enforce it for term setups too.** Terms are stored in the hub DB. When a provider
  adds a category, existing terms have no value for it, so the rule would break them or
  need a migration. Terms keep the default fallback; that is why each default must be
  the safe choice.
- **Only require all categories of the roles a preset lists.** A preset could still
  leave out a whole role and silently get its defaults, so it would not be fully
  explicit.

## Consequences

- Preset YAML files must list every role and category. Existing partial presets had to
  be completed (with the defaults, so their effective values did not change and terms
  based on them still compare as picked).
- When a provider adds a category, every preset needs a value for it in the same
  change, or the catalog fails to load. Terms are unaffected.
- The default fallback stays in `resolve_resource_selections` and in the
  preset comparison, for terms and stored snapshots.
- `e2x-course-hub-kubespawner` needs no code change: it passes presets through the
  contract model, so the hub's check applies when the spawner loads its catalog.
