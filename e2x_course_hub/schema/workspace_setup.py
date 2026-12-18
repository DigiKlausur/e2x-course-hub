"""How a term's workspace setup relates to the preset it is based on.

The values drive spawning; the preset name is a label, and the snapshot (the preset as
it was when picked) is what the setup is compared with. A term labelled with a preset has
the snapshot's values; one whose values differ is custom (see decision 0002).
"""

from enum import StrEnum
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

from .catalog import InfrastructureCatalogOptions, WorkspacePreset
from .course import TermConfig
from .selection import ImageSelection, SpawnRoleSelection
from .types import SpawnRole

# (kind, spawn role, category) -> value
_Key = tuple[str, SpawnRole | None, str | None]


class WorkspaceSetupStatus(StrEnum):
    """How a term's setup relates to its preset, in order of precedence (last first)."""

    CUSTOM = "custom"  # no preset, or values that differ from its snapshot
    AS_PICKED = "as_picked"  # values = snapshot = current preset
    OLDER_VERSION = "older_version"  # values = snapshot, but the preset has changed since
    NO_LONGER_OFFERED = "no_longer_offered"  # values = snapshot, but the preset is gone
    NEEDS_ATTENTION = "needs_attention"  # a value is no longer in the catalog
    # Not decided by compare_with_preset: the catalog cannot be read, so nothing is known.
    CATALOG_UNAVAILABLE = "catalog_unavailable"


class PresetWorkspace(BaseModel):
    """A standard workspace: the term gets the preset's values."""

    model_config = ConfigDict(extra="forbid")

    kind: Literal["preset"]
    preset_name: str = Field(min_length=1)


class CustomWorkspace(BaseModel):
    """A custom workspace: the default image and every category's default option."""

    model_config = ConfigDict(extra="forbid")

    kind: Literal["custom"]


# Tagged by `kind`, so a preset's name can never be mistaken for the custom choice.
WorkspaceChoice = Annotated[PresetWorkspace | CustomWorkspace, Field(discriminator="kind")]


class PresetDifference(BaseModel):
    """A value in which the provider's current preset differs from the term's snapshot."""

    kind: Literal["image_family", "image_tag", "resource_option"]
    spawn_role: SpawnRole | None = None
    category: str | None = None
    snapshot_value: str | None = None
    current_value: str | None = None


def _values(
    catalog: InfrastructureCatalogOptions,
    image: ImageSelection,
    spawn_role_selections: dict[SpawnRole, SpawnRoleSelection],
) -> dict[_Key, str]:
    """The setup's values with category defaults filled in."""
    values: dict[_Key, str] = {
        ("image_family", None, None): image.family,
        ("image_tag", None, None): image.tag,
    }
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


def matches_preset_snapshot(catalog: InfrastructureCatalogOptions, term: TermConfig) -> bool:
    """Whether the term has its preset snapshot's values, with defaults filled in.

    Only then is the term's workspace that preset; otherwise it is custom. False without
    a snapshot.
    """
    snapshot = term.preset_snapshot
    if snapshot is None:
        return False
    term_values = _values(catalog, term.image, term.spawn_role_selections)
    return term_values == _preset_values(catalog, snapshot)


def displayed_preset(
    catalog: InfrastructureCatalogOptions, term: TermConfig
) -> WorkspacePreset | None:
    """The term's preset snapshot with the provider's current name and purpose.

    Texts are not part of a preset's version, so they follow the catalog; a preset the
    catalog no longer has keeps the snapshot's texts. None without a snapshot.
    """
    snapshot = term.preset_snapshot
    current = catalog.workspace_presets.get(term.preset_name) if term.preset_name else None
    if snapshot is None or current is None:
        return snapshot
    return snapshot.model_copy(
        update={"display_name": current.display_name, "description": current.description}
    )


def compare_with_preset(
    catalog: InfrastructureCatalogOptions, term: TermConfig
) -> tuple[WorkspaceSetupStatus, list[PresetDifference]]:
    """The term's setup status, and how the current preset differs from its snapshot.

    A term whose values differ from its snapshot counts as custom, without differences.
    A preset the catalog no longer has (removed, or its key renamed) has no differences;
    the term keeps working with its values.
    """
    needs_attention = bool(catalog.find_unavailable(term.image, term.spawn_role_selections))
    if not matches_preset_snapshot(catalog, term):
        if needs_attention:
            return WorkspaceSetupStatus.NEEDS_ATTENTION, []
        return WorkspaceSetupStatus.CUSTOM, []

    snapshot = term.preset_snapshot
    current = catalog.workspace_presets.get(term.preset_name) if term.preset_name else None
    differences = preset_differences(catalog, snapshot, current) if current else []
    if needs_attention:
        return WorkspaceSetupStatus.NEEDS_ATTENTION, differences
    if current is None:
        return WorkspaceSetupStatus.NO_LONGER_OFFERED, []
    if differences:
        return WorkspaceSetupStatus.OLDER_VERSION, differences
    return WorkspaceSetupStatus.AS_PICKED, differences
