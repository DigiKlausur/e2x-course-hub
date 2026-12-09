"""How a term's workspace setup relates to the preset it is based on.

The values drive spawning; the preset name is a label, and the snapshot (the preset as
it was when picked) is what the setup is compared with.
"""

from enum import StrEnum
from typing import Literal

from pydantic import BaseModel

from .catalog import InfrastructureCatalogOptions, WorkspacePreset
from .course import TermConfig
from .selection import PartialImageSelection, SpawnRoleSelection
from .types import SpawnRole

# (kind, spawn role, category) -> value
_Key = tuple[str, SpawnRole | None, str | None]


class WorkspaceSetupStatus(StrEnum):
    """How a term's setup relates to its preset, in order of precedence (last first)."""

    CUSTOM = "custom"  # not based on a preset
    AS_PICKED = "as_picked"  # values = snapshot = current preset
    CUSTOMIZED = "customized"  # values differ from the snapshot
    OLDER_VERSION = "older_version"  # values = snapshot, but the preset has changed since
    NEEDS_ATTENTION = "needs_attention"  # a value is no longer in the catalog


class PresetDifference(BaseModel):
    """A value in which the provider's current preset differs from the term's snapshot."""

    kind: Literal["image_family", "image_tag", "resource_option"]
    spawn_role: SpawnRole | None = None
    category: str | None = None
    snapshot_value: str | None = None
    current_value: str | None = None


def _values(
    catalog: InfrastructureCatalogOptions,
    image: PartialImageSelection,
    spawn_role_selections: dict[SpawnRole, SpawnRoleSelection],
) -> dict[_Key, str]:
    """The setup's values with category defaults filled in. The tag counts only if given."""
    values: dict[_Key, str] = {("image_family", None, None): image.family}
    if image.tag is not None:
        values[("image_tag", None, None)] = image.tag
    for role, role_options in catalog.spawn_role_options.items():
        selection = spawn_role_selections.get(role, SpawnRoleSelection())
        resolved = role_options.resolve_resource_selections(selection.resource_selections)
        for category, option in resolved.items():
            values[("resource_option", role, category)] = option
    return values


def _preset_values(
    catalog: InfrastructureCatalogOptions, preset: WorkspacePreset
) -> dict[_Key, str]:
    return _values(catalog, preset.image, preset.spawn_role_selections)


def preset_differences(
    catalog: InfrastructureCatalogOptions, snapshot: WorkspacePreset, current: WorkspacePreset
) -> list[PresetDifference]:
    """Where the current preset differs from the snapshot, both with defaults filled in."""
    snapshot_values = _preset_values(catalog, snapshot)
    current_values = _preset_values(catalog, current)
    differences = []
    for key in {**snapshot_values, **current_values}:
        if snapshot_values.get(key) == current_values.get(key):
            continue
        kind, role, category = key
        differences.append(
            PresetDifference(
                kind=kind,
                spawn_role=role,
                category=category,
                snapshot_value=snapshot_values.get(key),
                current_value=current_values.get(key),
            )
        )
    return differences


def compare_with_preset(
    catalog: InfrastructureCatalogOptions, term: TermConfig
) -> tuple[WorkspaceSetupStatus, list[PresetDifference]]:
    """The term's setup status, and how the current preset differs from its snapshot.

    The differences are empty without a snapshot or when the provider no longer has the
    preset.
    """
    snapshot = term.preset_snapshot
    current = catalog.workspace_presets.get(term.preset_name) if term.preset_name else None
    differences = preset_differences(catalog, snapshot, current) if snapshot and current else []

    if catalog.find_unavailable(term.image, term.spawn_role_selections):
        return WorkspaceSetupStatus.NEEDS_ATTENTION, differences
    if snapshot is None:
        return WorkspaceSetupStatus.CUSTOM, differences
    # The term's tag only counts if the snapshot pins one.
    term_image = PartialImageSelection(
        family=term.image.family, tag=term.image.tag if snapshot.image.tag else None
    )
    term_values = _values(catalog, term_image, term.spawn_role_selections)
    if term_values != _preset_values(catalog, snapshot):
        return WorkspaceSetupStatus.CUSTOMIZED, differences
    if differences:
        return WorkspaceSetupStatus.OLDER_VERSION, differences
    return WorkspaceSetupStatus.AS_PICKED, differences
