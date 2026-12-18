"""A missing or failing catalog provider makes only what needs the catalog unavailable."""

import pytest
from conftest import SELECTIONS, make_course, make_term
from fastapi import FastAPI
from fastapi.testclient import TestClient
from jupyterhub_fastapi_adapter.dependencies import User, require_authenticated_user

from e2x_course_hub.api.api import API
from e2x_course_hub.api.catalog_access import MissingCatalogProvider
from e2x_course_hub.course_service.courses.router import router as courses_router
from e2x_course_hub.course_service.exception_handlers import api_error_handler
from e2x_course_hub.course_service.infrastructure.router import router as catalog_router
from e2x_course_hub.course_service.terms.assembler import TermAssembler
from e2x_course_hub.course_service.terms.router import router as terms_router
from e2x_course_hub.errors import APIError
from e2x_course_hub.loader import _load_provider_or_stand_in
from e2x_course_hub.schema.workspace_setup import WorkspaceSetupStatus

OWNER = User(username="owner", groups=["lms.course-creator", "lms.course.c1.course-owner"])


@pytest.fixture
def client(repository) -> TestClient:
    repository.create_course(make_course(terms={"t1": make_term()}))
    app = FastAPI()
    app.state.api = API(None, repository, MissingCatalogProvider("no provider"))  # type: ignore[arg-type]
    app.add_exception_handler(APIError, api_error_handler)
    for router in (courses_router, terms_router, catalog_router):
        app.include_router(router)
    app.dependency_overrides[require_authenticated_user] = lambda: OWNER
    return TestClient(app)


def test_an_unknown_provider_is_replaced_by_a_stand_in():
    assert isinstance(_load_provider_or_stand_in("does-not-exist"), MissingCatalogProvider)


def test_a_course_still_lists_its_semesters(client):
    response = client.get("/v1/courses/c1")

    assert response.status_code == 200, response.text
    [term] = response.json()["terms"]
    assert term["workspace_status"] == WorkspaceSetupStatus.CATALOG_UNAVAILABLE


def test_a_semester_shows_its_stored_workspace(client):
    response = client.get("/v1/courses/c1/terms/t1/environment")

    assert response.status_code == 200, response.text
    assert response.json()["status"] == WorkspaceSetupStatus.CATALOG_UNAVAILABLE


@pytest.mark.parametrize(
    "method, path",
    [
        ("post", "/v1/courses/c1/terms/t2"),
        ("get", "/v1/catalogs/image-catalog"),
        ("get", "/v1/catalogs/workspace-presets"),
    ],
)
def test_what_needs_the_catalog_is_unavailable(client, method, path):
    response = client.request(method, path)

    assert response.status_code == 503, response.text
    assert response.json()["type"] == "urn:e2x-course-hub:catalog-unavailable"


def test_without_catalog_the_environment_has_the_stored_values():
    term = make_term(preset_name="data")

    environment = TermAssembler(None, None).environment(term)  # type: ignore[arg-type]

    assert environment.preset_name == "data"
    assert environment.resource_selections == {
        role: selection.resource_selections for role, selection in SELECTIONS.items()
    }
    assert environment.unavailable == []
