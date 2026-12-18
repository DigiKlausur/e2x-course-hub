import pytest
from conftest import CATALOG, SELECTIONS
from pydantic import ValidationError

from e2x_course_hub.schema.catalog import InfrastructureCatalogOptions, UnavailableSelection
from e2x_course_hub.schema.selection import ImageSelection, SpawnRoleSelection
from e2x_course_hub.schema.types import SpawnRole

IMAGE = ImageSelection(family="python", tag="2026-09")


def test_find_unavailable_is_empty_when_everything_is_in_the_catalog():
    image = ImageSelection(family="python", tag="2025-09")

    assert CATALOG.find_unavailable(image, SELECTIONS) == []


def test_find_unavailable_reports_a_missing_family_but_not_its_tag():
    image = ImageSelection(family="retired", tag="2025-09")

    assert CATALOG.find_unavailable(image, SELECTIONS) == [
        UnavailableSelection(kind="image_family", name="retired")
    ]


def test_find_unavailable_reports_a_missing_tag():
    image = ImageSelection(family="python", tag="2024-09")

    assert CATALOG.find_unavailable(image, SELECTIONS) == [
        UnavailableSelection(kind="image_tag", name="2024-09")
    ]


def test_find_unavailable_reports_a_missing_option_with_its_role_and_category():
    selections = {
        **SELECTIONS,
        SpawnRole.STUDENT: SpawnRoleSelection(resource_selections={"tier": "large"}),
    }

    assert CATALOG.find_unavailable(IMAGE, selections) == [
        UnavailableSelection(
            kind="resource_option", name="large", spawn_role=SpawnRole.STUDENT, category="tier"
        ),
    ]


def test_find_unavailable_ignores_values_of_removed_categories():
    selections = {
        **SELECTIONS,
        SpawnRole.STUDENT: SpawnRoleSelection(resource_selections={"fpga": "big"}),
    }

    assert CATALOG.find_unavailable(IMAGE, selections) == []


def test_resolve_resource_selections_uses_defaults_and_drops_removed_categories():
    role_options = CATALOG.get_spawn_role_options(SpawnRole.STUDENT)

    resolved = role_options.resolve_resource_selections({"tier": "medium", "fpga": "big"})

    assert resolved == {"tier": "medium", "gpu": "none"}


PYTHON = {"family": "python", "tag": "2026-09"}


def _catalog_with_preset(**preset) -> InfrastructureCatalogOptions:
    data = CATALOG.model_dump()
    data["workspace_presets"] = {
        "data": {"display_name": "Data", "description": "For data analysis", **preset}
    }
    return InfrastructureCatalogOptions.model_validate(data)


def _student_resources(**resource_selections) -> dict:
    return {SpawnRole.STUDENT: {"resource_selections": resource_selections}}


def _all_resources(**student) -> dict:
    """A value for every category of every role; `student` overrides student values."""
    selections = {role: selection.model_dump() for role, selection in SELECTIONS.items()}
    selections[SpawnRole.STUDENT]["resource_selections"].update(student)
    return selections


def test_a_complete_preset_is_accepted():
    catalog = _catalog_with_preset(image=PYTHON, spawn_role_selections=_all_resources(gpu="l40s"))

    assert list(catalog.workspace_presets) == ["data"]


def test_a_preset_must_pin_a_tag():
    with pytest.raises(ValidationError, match=r"workspace_presets\.data\.image\.tag"):
        _catalog_with_preset(image={"family": "python"}, spawn_role_selections=_all_resources())


@pytest.mark.parametrize(
    ("spawn_role_selections", "error"),
    [
        (
            {SpawnRole.STUDENT: _all_resources()[SpawnRole.STUDENT]},
            "Missing resource options for spawn role 'grader': tier, gpu",
        ),
        (
            {**_all_resources(), **_student_resources(tier="medium")},
            "Missing resource options for spawn role 'student': gpu",
        ),
    ],
)
def test_a_preset_must_select_an_option_for_every_role_and_category(spawn_role_selections, error):
    with pytest.raises(ValidationError, match=f"workspace preset 'data': {error}"):
        _catalog_with_preset(image=PYTHON, spawn_role_selections=spawn_role_selections)


@pytest.mark.parametrize(
    ("preset", "error"),
    [
        ({"image": {"family": "retired", "tag": "2026-09"}}, "Image family 'retired'"),
        ({"image": {"family": "python", "tag": "2024-09"}}, "Image tag '2024-09'"),
        (
            {"image": PYTHON, "spawn_role_selections": _student_resources(fpga="big")},
            "Resource category 'fpga'",
        ),
        (
            {"image": PYTHON, "spawn_role_selections": _student_resources(gpu="h100")},
            "Resource option 'h100'",
        ),
    ],
)
def test_a_preset_must_use_values_from_the_catalog(preset, error):
    with pytest.raises(ValidationError, match=f"workspace preset 'data': {error}"):
        _catalog_with_preset(**preset)
