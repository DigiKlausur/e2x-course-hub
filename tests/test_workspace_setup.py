import pytest
from conftest import CATALOG, CATALOG_WITH_PRESETS
from pydantic import TypeAdapter, ValidationError

from e2x_course_hub.schema.catalog import WorkspacePreset
from e2x_course_hub.schema.course import TermConfig
from e2x_course_hub.schema.selection import ImageSelection, SpawnRoleSelection
from e2x_course_hub.schema.types import SpawnRole
from e2x_course_hub.schema.workspace_setup import (
    PresetDifference,
    PresetWorkspace,
    WorkspaceChoice,
    WorkspaceSetupStatus,
    compare_with_preset,
    displayed_preset,
)

DATA = CATALOG_WITH_PRESETS.workspace_presets["data"]


def _picked(snapshot: WorkspacePreset = DATA, tag: str = "2026-09", **student):
    """A term that picked `snapshot`, with the student resources changed by `student`."""
    selections = dict(snapshot.spawn_role_selections)
    if student:
        current = selections.get(SpawnRole.STUDENT, SpawnRoleSelection()).resource_selections
        selections[SpawnRole.STUDENT] = SpawnRoleSelection(
            resource_selections={**current, **student}
        )
    return TermConfig(
        image=ImageSelection(family="python", tag=tag),
        spawn_role_selections=selections,
        preset_name="data",
        preset_snapshot=snapshot,
    )


def _snapshot(**changes) -> WorkspacePreset:
    return DATA.model_copy(update=changes)


def test_a_term_without_preset_is_custom():
    term = TermConfig(
        image=ImageSelection(family="python", tag="2026-09"), spawn_role_selections={}
    )

    assert compare_with_preset(CATALOG_WITH_PRESETS, term) == (
        WorkspaceSetupStatus.CUSTOM,
        [],
    )


def test_a_term_with_the_current_preset_is_as_picked():
    assert compare_with_preset(CATALOG_WITH_PRESETS, _picked()) == (
        WorkspaceSetupStatus.AS_PICKED,
        [],
    )


def test_a_changed_value_makes_the_term_custom():
    assert compare_with_preset(CATALOG_WITH_PRESETS, _picked(gpu="l40s")) == (
        WorkspaceSetupStatus.CUSTOM,
        [],
    )


def test_a_preset_changed_since_it_was_picked_is_an_older_version():
    old = _snapshot(
        spawn_role_selections={
            SpawnRole.STUDENT: SpawnRoleSelection(resource_selections={"tier": "small"})
        }
    )

    assert compare_with_preset(CATALOG_WITH_PRESETS, _picked(old)) == (
        WorkspaceSetupStatus.OLDER_VERSION,
        [
            PresetDifference(
                kind="resource_option",
                spawn_role=SpawnRole.STUDENT,
                category="tier",
                snapshot_value="small",
                current_value="medium",
            )
        ],
    )


def test_a_role_or_category_a_stored_snapshot_leaves_out_counts_as_its_default():
    partial = _snapshot(
        spawn_role_selections={
            SpawnRole.STUDENT: SpawnRoleSelection(resource_selections={"tier": "medium"})
        }
    )

    status, differences = compare_with_preset(CATALOG_WITH_PRESETS, _picked(partial))

    assert (status, differences) == (WorkspaceSetupStatus.AS_PICKED, [])


def test_a_value_no_longer_in_the_catalog_needs_attention():
    status, _ = compare_with_preset(CATALOG_WITH_PRESETS, _picked(tier="retired"))

    assert status == WorkspaceSetupStatus.NEEDS_ATTENTION


def test_another_tag_makes_the_term_custom():
    status, _ = compare_with_preset(CATALOG_WITH_PRESETS, _picked(tag="2025-09"))

    assert status == WorkspaceSetupStatus.CUSTOM


def test_a_new_tag_in_the_preset_is_an_older_version():
    old = _snapshot(image=ImageSelection(family="python", tag="2025-09"))

    assert compare_with_preset(CATALOG_WITH_PRESETS, _picked(old, "2025-09")) == (
        WorkspaceSetupStatus.OLDER_VERSION,
        [
            PresetDifference(
                kind="image_tag",
                spawn_role=None,
                category=None,
                snapshot_value="2025-09",
                current_value="2026-09",
            )
        ],
    )


WORKSPACE_CHOICE = TypeAdapter(WorkspaceChoice)


def test_a_preset_named_custom_is_still_a_preset():
    choice = WORKSPACE_CHOICE.validate_python({"kind": "preset", "preset_name": "custom"})

    assert choice == PresetWorkspace(kind="preset", preset_name="custom")


@pytest.mark.parametrize(
    "workspace",
    [
        {"kind": "custom", "preset_name": "data"},
        {"kind": "preset"},
        {"preset_name": "data"},
        "custom",
    ],
)
def test_a_malformed_workspace_choice_is_rejected(workspace):
    with pytest.raises(ValidationError):
        WORKSPACE_CHOICE.validate_python(workspace)


def test_a_preset_the_provider_removed_is_no_longer_offered():
    assert compare_with_preset(CATALOG, _picked()) == (WorkspaceSetupStatus.NO_LONGER_OFFERED, [])


def test_the_displayed_preset_has_the_current_texts_and_the_snapshots_values():
    snapshot = _snapshot(display_name="Old name", description="Old purpose")
    term = _picked(snapshot)

    shown = displayed_preset(CATALOG_WITH_PRESETS, term)

    assert (shown.display_name, shown.description) == (DATA.display_name, DATA.description)
    assert shown.spawn_role_selections == snapshot.spawn_role_selections
    assert compare_with_preset(CATALOG_WITH_PRESETS, term)[0] == WorkspaceSetupStatus.AS_PICKED


def test_a_removed_preset_is_displayed_with_the_snapshots_texts():
    snapshot = _snapshot(display_name="Old name")

    assert displayed_preset(CATALOG, _picked(snapshot)).display_name == "Old name"


def test_a_removed_preset_with_a_value_no_longer_in_the_catalog_needs_attention():
    snapshot = _snapshot(
        spawn_role_selections={
            **DATA.spawn_role_selections,
            SpawnRole.STUDENT: SpawnRoleSelection(resource_selections={"tier": "retired"}),
        }
    )

    status, _ = compare_with_preset(CATALOG, _picked(snapshot))

    assert status == WorkspaceSetupStatus.NEEDS_ATTENTION
