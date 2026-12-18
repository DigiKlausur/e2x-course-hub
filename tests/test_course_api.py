from datetime import datetime, timezone
from types import SimpleNamespace

import pytest
from conftest import (
    CATALOG,
    CATALOG_WITH_PRESETS,
    DATA_PRESET,
    IMAGE,
    SELECTIONS,
    StubCatalogProvider,
    make_course,
    make_term,
)

from e2x_course_hub.api.course_api import CourseAPI
from e2x_course_hub.errors import WorkspacePresetNotFoundError, WorkspacePresetRequiredError
from e2x_course_hub.schema.catalog import (
    InfrastructureCatalogOptions,
    UnknownImageTagError,
    UnknownResourceOptionError,
)
from e2x_course_hub.schema.course import StudentAccessPeriod, TermConfig
from e2x_course_hub.schema.selection import ImageSelection, SpawnRoleSelection
from e2x_course_hub.schema.types import SpawnRole
from e2x_course_hub.schema.workspace_setup import (
    CustomWorkspace,
    PresetWorkspace,
    WorkspaceSetupStatus,
    compare_with_preset,
)

START = datetime(2026, 11, 2, 9, 0, tzinfo=timezone.utc)

OWNER = SimpleNamespace(username="owner", groups=["lms.course.c1.course-owner"])

DATA = CATALOG_WITH_PRESETS.workspace_presets["data"]


def _course_api(repository) -> CourseAPI:
    return CourseAPI(repository, StubCatalogProvider())


def _term(tag: str, student_tier: str) -> TermConfig:
    return TermConfig(
        image=ImageSelection(family="python", tag=tag),
        spawn_role_selections={
            **SELECTIONS,
            SpawnRole.STUDENT: SpawnRoleSelection(resource_selections={"tier": student_tier}),
        },
    )


def _student_resources(repository, term_id: str) -> dict[str, str]:
    term = repository.get_term("c1", term_id)
    return term.get_spawn_role_selection(SpawnRole.STUDENT).resource_selections


def test_first_term_of_a_course_gets_the_default_image_and_stores_no_resources(repository):
    repository.create_course(make_course())

    term = _course_api(repository).add_term(OWNER, "c1", "t1")

    assert term.image == ImageSelection(family="python", tag="2026-09")
    assert term.spawn_role_selections == {}
    assert repository.get_term("c1", "t1").spawn_role_selections == {}


def test_new_term_copies_the_latest_term_but_gets_the_default_tag(repository):
    repository.create_course(make_course())
    repository.add_term("c1", "older", _term("2025-09", "small"))
    repository.add_term("c1", "latest", _term("2025-09", "medium"))

    term = _course_api(repository).add_term(OWNER, "c1", "new")

    assert term.image == ImageSelection(family="python", tag="2026-09")
    assert term.spawn_role_selections[SpawnRole.STUDENT].resource_selections == {"tier": "medium"}


def test_new_term_copies_a_value_the_catalog_no_longer_offers(repository):
    repository.create_course(make_course())
    repository.add_term("c1", "latest", _term("2026-09", "retired"))

    term = _course_api(repository).add_term(OWNER, "c1", "new")

    assert term.spawn_role_selections[SpawnRole.STUDENT].resource_selections == {"tier": "retired"}


def _preset_api(repository) -> CourseAPI:
    return CourseAPI(repository, StubCatalogProvider(CATALOG_WITH_PRESETS))


def _preset(name: str) -> PresetWorkspace:
    return PresetWorkspace(kind="preset", preset_name=name)


def test_first_term_must_pick_a_preset_if_the_catalog_has_presets(repository):
    repository.create_course(make_course())

    with pytest.raises(WorkspacePresetRequiredError) as error:
        _preset_api(repository).add_term(OWNER, "c1", "t1")

    assert error.value.extra["latest_term_id"] is None


def test_new_term_with_a_preset_gets_its_values_label_and_snapshot(repository):
    repository.create_course(make_course())

    term = _preset_api(repository).add_term(OWNER, "c1", "t1", workspace=_preset("data"))

    assert term.image == ImageSelection(family="python", tag="2026-09")
    assert term.spawn_role_selections == DATA.spawn_role_selections
    assert term.preset_name == "data"
    assert term.preset_snapshot == CATALOG_WITH_PRESETS.workspace_presets["data"]


def test_new_term_must_pick_a_preset_if_the_latest_term_is_no_longer_available(repository):
    repository.create_course(make_course())
    repository.add_term("c1", "latest", _term("2026-09", "retired"))

    with pytest.raises(WorkspacePresetRequiredError) as error:
        _preset_api(repository).add_term(OWNER, "c1", "new")

    assert error.value.extra["latest_term_id"] == "latest"
    assert error.value.extra["unavailable"] == [
        {"kind": "resource_option", "name": "retired", "spawn_role": "student", "category": "tier"}
    ]


def test_new_term_copies_the_preset_label_and_snapshot_of_the_latest_term(repository):
    repository.create_course(make_course())
    api = _preset_api(repository)
    api.add_term(OWNER, "c1", "latest", workspace=_preset("data"))

    term = api.add_term(OWNER, "c1", "new")

    assert term.preset_name == "data"
    assert term.preset_snapshot == CATALOG_WITH_PRESETS.workspace_presets["data"]


def test_new_term_must_pick_a_preset_if_the_latest_terms_preset_is_no_longer_offered(
    repository,
):
    repository.create_course(make_course())
    _preset_api(repository).add_term(OWNER, "c1", "latest", workspace=_preset("data"))
    renamed = InfrastructureCatalogOptions.model_validate(
        {**CATALOG.model_dump(), "workspace_presets": {"data-renamed": DATA_PRESET}}
    )

    with pytest.raises(WorkspacePresetRequiredError) as error:
        CourseAPI(repository, StubCatalogProvider(renamed)).add_term(OWNER, "c1", "new")

    assert error.value.extra["latest_term_id"] == "latest"
    assert error.value.extra["unavailable"] == []


def test_new_term_keeps_the_tag_the_latest_terms_preset_pins(repository):
    pinned = {**DATA_PRESET, "image": {"family": "python", "tag": "2025-09"}}
    catalog = InfrastructureCatalogOptions.model_validate(
        {**CATALOG.model_dump(), "workspace_presets": {"pinned": pinned}}
    )
    repository.create_course(make_course())
    api = CourseAPI(repository, StubCatalogProvider(catalog))
    api.add_term(OWNER, "c1", "latest", workspace=_preset("pinned"))

    term = api.add_term(OWNER, "c1", "new")

    assert term.image == ImageSelection(family="python", tag="2025-09")
    assert compare_with_preset(catalog, term)[0] == WorkspaceSetupStatus.AS_PICKED


def test_new_term_with_a_custom_workspace_gets_the_defaults(repository):
    repository.create_course(make_course())

    term = _preset_api(repository).add_term(
        OWNER, "c1", "t1", workspace=CustomWorkspace(kind="custom")
    )

    assert term.image == ImageSelection(family="python", tag="2026-09")
    assert term.spawn_role_selections == {}
    assert (term.preset_name, term.preset_snapshot) == (None, None)


def test_unknown_preset_is_rejected(repository):
    repository.create_course(make_course())

    with pytest.raises(WorkspacePresetNotFoundError):
        _preset_api(repository).add_term(OWNER, "c1", "t1", workspace=_preset("gpu"))


def test_picking_a_preset_replaces_the_values_and_the_label(repository):
    repository.create_course(make_course())
    repository.add_term("c1", "t1", _term("2025-09", "small"))

    _preset_api(repository).set_term_preset(OWNER, "c1", "t1", "data")

    stored = repository.get_term("c1", "t1")
    assert stored.image == ImageSelection(family="python", tag="2026-09")
    assert stored.spawn_role_selections == DATA.spawn_role_selections
    assert stored.preset_name == "data"


def test_changing_a_value_makes_a_preset_term_custom(repository):
    repository.create_course(make_course())
    api = _preset_api(repository)
    api.add_term(OWNER, "c1", "t1", workspace=_preset("data"))

    api.set_term_resources(OWNER, "c1", "t1", {SpawnRole.STUDENT: {"gpu": "l40s"}})

    stored = repository.get_term("c1", "t1")
    assert (stored.preset_name, stored.preset_snapshot) == (None, None)


def test_values_that_still_match_the_preset_keep_it(repository):
    repository.create_course(make_course())
    api = _preset_api(repository)
    api.add_term(OWNER, "c1", "t1", workspace=_preset("data"))

    api.set_term_resources(OWNER, "c1", "t1", {SpawnRole.STUDENT: {"tier": "medium"}})
    api.set_term_image(OWNER, "c1", "t1", ImageSelection(family="python", tag="2026-09"))

    assert repository.get_term("c1", "t1").preset_name == "data"


def test_another_tag_makes_a_preset_term_custom(repository):
    repository.create_course(make_course())
    api = _preset_api(repository)
    api.add_term(OWNER, "c1", "t1", workspace=_preset("data"))

    api.set_term_image(OWNER, "c1", "t1", ImageSelection(family="python", tag="2025-09"))

    assert repository.get_term("c1", "t1").preset_name is None


def test_an_image_tag_the_catalog_does_not_offer_is_rejected(repository):
    repository.create_course(make_course())
    repository.add_term("c1", "t1", make_term())

    with pytest.raises(UnknownImageTagError):
        _course_api(repository).set_term_image(
            OWNER, "c1", "t1", ImageSelection(family="python", tag="2024-09")
        )


def test_set_term_resources_changes_only_the_given_categories(repository):
    repository.create_course(make_course())
    repository.add_term("c1", "t1", make_term())

    _course_api(repository).set_term_resources(
        OWNER, "c1", "t1", {SpawnRole.STUDENT: {"gpu": "l40s"}}
    )

    stored = repository.get_term("c1", "t1")
    assert _student_resources(repository, "t1") == {"tier": "small", "gpu": "l40s"}
    assert stored.spawn_role_selections[SpawnRole.GRADER] == SELECTIONS[SpawnRole.GRADER]


def test_set_term_resources_on_a_term_without_stored_values(repository):
    repository.create_course(make_course())
    repository.add_term("c1", "t1", TermConfig(image=IMAGE, spawn_role_selections={}))

    _course_api(repository).set_term_resources(
        OWNER, "c1", "t1", {SpawnRole.STUDENT: {"gpu": "l40s"}}
    )

    assert _student_resources(repository, "t1") == {"gpu": "l40s"}


def test_set_term_resources_none_resets_a_category_to_the_default(repository):
    repository.create_course(make_course())
    repository.add_term("c1", "t1", make_term())

    _course_api(repository).set_term_resources(
        OWNER, "c1", "t1", {SpawnRole.STUDENT: {"gpu": None}}
    )

    assert _student_resources(repository, "t1") == {"tier": "small"}


def test_set_term_resources_none_clears_a_category_the_catalog_no_longer_has(repository):
    repository.create_course(make_course())
    repository.add_term(
        "c1",
        "t1",
        TermConfig(
            image=IMAGE,
            spawn_role_selections={
                SpawnRole.STUDENT: SpawnRoleSelection(resource_selections={"retired": "x"})
            },
        ),
    )

    _course_api(repository).set_term_resources(
        OWNER, "c1", "t1", {SpawnRole.STUDENT: {"retired": None}}
    )

    assert _student_resources(repository, "t1") == {}


def test_set_term_resources_rejects_an_unknown_option(repository):
    repository.create_course(make_course())
    repository.add_term("c1", "t1", make_term())

    with pytest.raises(UnknownResourceOptionError):
        _course_api(repository).set_term_resources(
            OWNER, "c1", "t1", {SpawnRole.STUDENT: {"gpu": "h100"}}
        )


def test_latest_term_counts_terms_without_creation_date_as_oldest():
    dated = make_term(created_at=START)
    course = make_course(terms={"dated": dated, "undated": make_term()})

    assert course.get_latest_term_id() == "dated"


def test_add_term_without_access_period_is_unrestricted(repository):
    repository.create_course(make_course())

    term = _course_api(repository).add_term(OWNER, "c1", "t1")

    assert term.student_access_start is None
    assert term.student_access_end is None


def test_add_term_with_access_period(repository):
    repository.create_course(make_course())

    _course_api(repository).add_term(
        OWNER, "c1", "t1", access_period=StudentAccessPeriod(student_access_start=START)
    )

    stored = repository.get_term("c1", "t1")
    assert stored.student_access_start == START
    assert stored.student_access_end is None
