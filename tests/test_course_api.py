from datetime import datetime, timezone
from types import SimpleNamespace

import pytest
from conftest import IMAGE, SELECTIONS, StubCatalogProvider, make_course, make_term

from e2x_course_hub.api.course_api import CourseAPI
from e2x_course_hub.schema.catalog import UnknownResourceOptionError
from e2x_course_hub.schema.course import StudentAccessPeriod, TermConfig
from e2x_course_hub.schema.selection import ImageSelection, SpawnRoleSelection
from e2x_course_hub.schema.types import SpawnRole

START = datetime(2026, 11, 2, 9, 0, tzinfo=timezone.utc)

OWNER = SimpleNamespace(username="owner", groups=["lms.course.c1.course-owner"])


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


def test_first_term_of_a_course_gets_the_catalog_defaults(repository):
    repository.create_course(make_course())

    term = _course_api(repository).add_term(OWNER, "c1", "t1")

    assert term.image == ImageSelection(family="python", tag="2026-09")
    assert term.spawn_role_selections == SELECTIONS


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

    assert course.get_latest_term() == dated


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
