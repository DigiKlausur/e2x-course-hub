from conftest import CATALOG, SELECTIONS

from e2x_course_hub.schema.catalog import UnavailableSelection
from e2x_course_hub.schema.selection import PartialImageSelection, SpawnRoleSelection
from e2x_course_hub.schema.types import SpawnRole


def test_find_unavailable_is_empty_when_everything_is_in_the_catalog():
    image = PartialImageSelection(family="python", tag="2025-09")

    assert CATALOG.find_unavailable(image, SELECTIONS) == []


def test_find_unavailable_reports_a_missing_family_but_not_its_tag():
    image = PartialImageSelection(family="retired", tag="2025-09")

    assert CATALOG.find_unavailable(image, SELECTIONS) == [
        UnavailableSelection(kind="image_family", name="retired")
    ]


def test_find_unavailable_reports_a_missing_tag():
    image = PartialImageSelection(family="python", tag="2024-09")

    assert CATALOG.find_unavailable(image, SELECTIONS) == [
        UnavailableSelection(kind="image_tag", name="2024-09")
    ]


def test_find_unavailable_reports_a_missing_option_with_its_role_and_category():
    selections = {
        **SELECTIONS,
        SpawnRole.STUDENT: SpawnRoleSelection(resource_selections={"tier": "large"}),
    }

    assert CATALOG.find_unavailable(PartialImageSelection(family="python"), selections) == [
        UnavailableSelection(
            kind="resource_option", name="large", spawn_role=SpawnRole.STUDENT, category="tier"
        ),
    ]


def test_find_unavailable_ignores_values_of_removed_categories():
    selections = {
        **SELECTIONS,
        SpawnRole.STUDENT: SpawnRoleSelection(resource_selections={"fpga": "big"}),
    }

    assert CATALOG.find_unavailable(PartialImageSelection(family="python"), selections) == []


def test_resolve_resource_selections_uses_defaults_and_drops_removed_categories():
    role_options = CATALOG.get_spawn_role_options(SpawnRole.STUDENT)

    resolved = role_options.resolve_resource_selections({"tier": "medium", "fpga": "big"})

    assert resolved == {"tier": "medium", "gpu": "none"}
