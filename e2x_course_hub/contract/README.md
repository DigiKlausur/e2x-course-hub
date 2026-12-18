# `e2x_course_hub.contract`

The shared contract between the **e2x course hub** and **the spawner** (the JupyterHub
Spawner that launches user containers).

## The two sides

|               | Course hub                                                        | Spawner                                          |
|---------------|-------------------------------------------------------------------|--------------------------------------------------|
| Knows         | courses, terms, users, roles (via `e2x_hub_rbac`), permissions, and the selection configured per course/term | what can actually be run: image families/tags, resource categories and their options |
| Implements    | `SpawnOfferingProvider`                                           | `InfrastructureCatalogProvider`                  |
| Consumes      | `InfrastructureCatalogProvider`                                   | `SpawnOfferingProvider`                          |
| Never does    | translates a selection to hardware                                | decides who is allowed to do what                |

The split is deliberate: **the course hub owns authorization and course configuration; the
spawner owns the runtime.** They meet only through this contract.

## Who decides what

| Decision                                             | Made by                                    | When                 |
|------------------------------------------------------|--------------------------------------------|----------------------|
| Which image / resource options a term uses           | A course manager (like instructor, owner, TA), via the course hub (gated by permission) | Course configuration |
| Which courses/terms a user may launch, and their role| The course hub (via `e2x_hub_rbac`)        | Spawn time           |
| Which course/term to launch                          | The user                                   | Spawn time           |
| How a selection becomes a running container          | The spawner (catalog + translation)        | Spawn time           |

The selection is **not** chosen by the spawning user. It is configured per course/term
by whoever has the permission to do so, stored by the hub, and handed to the spawner at
spawn time. The user's only spawn-time choice is *which course/term to launch* and *which spawn role within that course/term*.

## How a spawn works

```text
1.  JupyterHub ── provides the current User
2.  spawner ── get_spawn_offerings(user) ──→ e2x-course-hub
      ← list[SpawnOffering]
      One offering per course/term the user may launch, each carrying the
      user's role in it and the selection configured for that course/term.
3.  spawner ── use list[SpawnOffering] to render the spawn page and present the UI where a user can pick their course/term.

4.  The user picks which offering (course/term) to launch.

5.  spawner: start() translates the SpawnOffering to hardware and launches the container.
```

## Modules

| Module                 | What's in it                                                          |
|------------------------|-----------------------------------------------------------------------|
| `contract/providers.py` | The two protocols that define the boundary                           |
| `schema/types.py`      | Shared primitives used across the other modules: `SpawnRole`, `UserLike` |
| `schema/catalog.py`    | The infrastructure catalog (what *can* be run), `CatalogError` and the typed lookup errors |
| `schema/selection.py`  | The offer/selection layer (what a user *may* launch and where)        |

`e2x_course_hub.contract` re-exports the models from `schema/`. Import from there —
the submodules are an implementation detail:

```python
from e2x_course_hub.contract import (
    InfrastructureCatalogOptions,
    SpawnOffering,
    SpawnSelection,
    SpawnRole,
    CatalogError,
)
```

## The catalog — what *can* be run

"Option" in this package means **an available value** (a menu item): an
`ImageFamilyOption` is a family that exists, a `ResourceOption` is a value a resource
category offers.

```text
InfrastructureCatalogOptions
├── image_family_options: ImageFamilyOptions
│   ├── default_family: str
│   └── families: {name → ImageFamilyOption}
│       ├── display_name, description
│       ├── default_tag: str
│       └── tags: {tag → ImageTagInfo(status, message?)}
├── spawn_role_options: {SpawnRole → SpawnRoleOptions}   # SpawnRole: student, grader
│   └── resource_categories: {name → ResourceCategory}
│       ├── display_name, description
│       ├── default_option: str
│       └── options: {name → ResourceOption(display_name, description, warning?, metadata?)}
└── workspace_presets: {name → WorkspacePreset}          # optional, in display order
    ├── display_name, description
    ├── image: ImageSelection(family, tag)                # the tag is required
    └── spawn_role_selections: {SpawnRole → SpawnRoleSelection(resource_selections)}
```

A resource category is one independent choice per spawn role, such as the resource tier
(Small / Medium / Large) or the GPU. A term picks one option per category.

A workspace preset is a named starting point for a term, such as "Data" or "GPU": an
image plus resource options per role. A preset names its image tag, and unlike a term,
it must select an option for every category of every spawn role, so it is fully
explicit. A new tag is a new version of the preset: terms that picked it are offered
the update. A preset snapshot stored with a term may predate a category; there, as in a
term, a missing category uses its default. A provider without presets leaves the field
out.

Everything else a spawn needs (environment variables, mounts, …) is decided by the
provider per spawn role; the course hub never sees it.

`SpawnRole` only has two values — `student` and `grader` — because it's a configuration
axis: the set of environments a term admin can pick resource options for.
Read-only access to the grader environment (e.g. for observers) is not a third
environment; it's the `grader` environment spawned with `SpawnSelection.course_readonly`
set. See `SpawnSelection` below.

Guarantees, enforced at construction time:

- Every `default_*` refers to an entry that exists — a typo fails the load, with a
  message listing the valid keys.
- Every workspace preset uses only image families, tags, roles, categories and options
  that exist in the catalog, and selects an option for every category of every spawn
  role — otherwise the load fails, naming the preset.
- All models are `frozen` and `extra="forbid"` — immutable, and unknown keys are rejected.


## Selections and offerings — what a user *may* launch

| Type             | Meaning                                                                                  |
|------------------|------------------------------------------------------------------------------------------|
| `ImageSelection` | An image family + optional tag                                                            |
| `SpawnSelection` | The selection configured for a term: role + image + `resource_selections` (category name → option name), plus `course_readonly` (whether the course directory is mounted read-only for this spawn — never configured, always derived from the user's permission at spawn time) |
| `CourseReference`  | Where: course + term (+ display name / description)                                       |
| `SpawnOffering`  | A course/term the user may launch, carrying their role in it and its configured selection. The unit returned by `get_spawn_offerings()` |

> **Security note:** `SpawnSelection.spawn_role` is assigned by the hub from RBAC (a
> user is a student in one course, a grader in another). It is **authoritative** — the
> spawner must never present it as user-selectable or accept a user-supplied role. The
> configured selection is authoritative too: the user chooses the course/term, not the
> image or resources.

`SpawnSelection.resource_selections` carries only what the hub stored for the term. The
provider owns the catalog, so it completes the selection at spawn time:

- **A category without a value uses its `default_option`.** A category the provider adds
  later has no value in existing terms, so each default must be the safe choice
  (e.g. "No GPU").
- **A value for a category the catalog no longer has is ignored.**
- A value whose option no longer exists is the provider's "unavailable" case, as for a
  retired image tag.

`SpawnRoleOptions.resolve_resource_selections` does the first two.

## Errors

There are exactly two failure classes:

1. **Malformed catalog** → `pydantic.ValidationError` at construction time. Catalog data
   that doesn't fit the schema (including broken `default_*` and preset references) fails fast when
   the catalog is loaded.
2. **Invalid selection** → a `CatalogError` subclass at  `assert_*` time.
   All of them are also `ValueError`s, and all are catchable as `CatalogError`:

| Exception                      | Raised when                                      |
|--------------------------------|--------------------------------------------------|
| `UnknownSpawnRoleError`        | the selection's role has no entry in the catalog |
| `UnknownImageFamilyError`      | the image family doesn't exist                   |
| `UnknownImageTagError`         | the tag doesn't exist for that family            |
| `UnknownResourceCategoryError` | the category doesn't exist for that role         |
| `UnknownResourceOptionError`   | the option doesn't exist in that category        |

## `UserLike`

A minimal structural protocol — `username: str`, `groups: list[str]`. The spawner
adapts JupyterHub's `User` to it (`.name` → `username`, `.groups` → `groups`). Keep it
minimal: add an attribute only when the spawner actually needs it. Because it's
structural, any object with those attributes satisfies it — no import from
`e2x_hub_rbac` is required on either side.

