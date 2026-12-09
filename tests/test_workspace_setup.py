from conftest import CATALOG, CATALOG_WITH_PRESETS

from e2x_course_hub.schema.catalog import WorkspacePreset
from e2x_course_hub.schema.course import TermConfig
from e2x_course_hub.schema.selection import (
    ImageSelection,
    PartialImageSelection,
    SpawnRoleSelection,
)
from e2x_course_hub.schema.types import SpawnRole
from e2x_course_hub.schema.workspace_setup import (
    PresetDifference,
    WorkspaceSetupStatus,
    compare_with_preset,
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


def test_a_changed_value_makes_the_term_customized():
    status, _ = compare_with_preset(CATALOG_WITH_PRESETS, _picked(gpu="l40s"))

    assert status == WorkspaceSetupStatus.CUSTOMIZED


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


def test_a_category_left_out_counts_as_its_default():
    explicit_default = _snapshot(
        spawn_role_selections={
            SpawnRole.STUDENT: SpawnRoleSelection(
                resource_selections={"tier": "medium", "gpu": "none"}
            )
        }
    )

    status, differences = compare_with_preset(CATALOG_WITH_PRESETS, _picked(explicit_default))

    assert (status, differences) == (WorkspaceSetupStatus.AS_PICKED, [])


def test_a_value_no_longer_in_the_catalog_needs_attention():
    status, _ = compare_with_preset(CATALOG_WITH_PRESETS, _picked(tier="retired"))

    assert status == WorkspaceSetupStatus.NEEDS_ATTENTION


def test_the_tag_only_counts_if_the_preset_pins_one():
    pinned = _snapshot(image=PartialImageSelection(family="python", tag="2026-09"))

    other_tag = compare_with_preset(CATALOG_WITH_PRESETS, _picked(tag="2025-09"))
    other_than_pinned = compare_with_preset(CATALOG_WITH_PRESETS, _picked(pinned, "2025-09"))

    assert other_tag[0] == WorkspaceSetupStatus.AS_PICKED
    assert other_than_pinned[0] == WorkspaceSetupStatus.CUSTOMIZED


def test_a_preset_the_provider_removed_has_no_differences():
    assert compare_with_preset(CATALOG, _picked()) == (WorkspaceSetupStatus.AS_PICKED, [])
