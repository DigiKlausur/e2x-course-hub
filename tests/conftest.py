import os

import pytest

# The JupyterHub auth dependencies read these when their module is imported.
# The values are irrelevant because the tests never talk to a hub.
os.environ.setdefault("JUPYTERHUB_API_URL", "http://localhost:8081/hub/api")
os.environ.setdefault("JUPYTERHUB_API_TOKEN", "")
os.environ.setdefault("JUPYTERHUB_SERVICE_PREFIX", "/")

from e2x_course_hub.db.repository import CourseRepository, get_course_repository_from_db_url
from e2x_course_hub.schema.catalog import InfrastructureCatalogOptions
from e2x_course_hub.schema.course import CourseConfig, CourseMetadata, TermConfig
from e2x_course_hub.schema.selection import ImageSelection, SpawnRoleSelection
from e2x_course_hub.schema.types import SpawnRole

IMAGE = ImageSelection(family="python", tag="latest")
SELECTIONS = {
    role: SpawnRoleSelection(resource_selections={"tier": "small", "gpu": "none"})
    for role in SpawnRole
}

# Matches `SELECTIONS`, which holds every default: "2026-09" over an older tag,
# "small" over "medium" and "none" over "l40s".
CATALOG = InfrastructureCatalogOptions.model_validate(
    {
        "image_family_options": {
            "default_family": "python",
            "families": {
                "python": {
                    "display_name": "Python",
                    "description": "Python",
                    "default_tag": "2026-09",
                    "tags": {"2025-09": {"status": "old"}, "2026-09": {"status": "stable"}},
                }
            },
        },
        "spawn_role_options": {
            role: {
                "resource_categories": {
                    "tier": {
                        "display_name": "Resources",
                        "description": "CPU and memory",
                        "default_option": "small",
                        "options": {
                            "small": {"display_name": "Small", "description": "Small"},
                            "medium": {"display_name": "Medium", "description": "Medium"},
                        },
                    },
                    "gpu": {
                        "display_name": "GPU",
                        "description": "Graphics card",
                        "default_option": "none",
                        "options": {
                            "none": {"display_name": "No GPU", "description": "No GPU"},
                            "l40s": {"display_name": "L40S", "description": "L40S"},
                        },
                    },
                },
            }
            for role in SpawnRole
        },
    }
)


DATA_PRESET = {
    "display_name": "Data",
    "description": "For data analysis",
    "image": {"family": "python", "tag": "2026-09"},
    "spawn_role_selections": {
        SpawnRole.STUDENT: {"resource_selections": {"tier": "medium", "gpu": "none"}},
        SpawnRole.GRADER: {"resource_selections": {"tier": "small", "gpu": "none"}},
    },
}

CATALOG_WITH_PRESETS = InfrastructureCatalogOptions.model_validate(
    {**CATALOG.model_dump(), "workspace_presets": {"data": DATA_PRESET}}
)


class StubCatalogProvider:
    """Provides a test catalog in place of the infrastructure spawner."""

    def __init__(self, catalog: InfrastructureCatalogOptions = CATALOG):
        self._catalog = catalog

    def get_infrastructure_catalog(self) -> InfrastructureCatalogOptions:
        return self._catalog


def make_term(**fields) -> TermConfig:
    return TermConfig(image=IMAGE, spawn_role_selections=SELECTIONS, **fields)


def make_course(course_id: str = "c1", terms: dict[str, TermConfig] | None = None) -> CourseConfig:
    return CourseConfig(
        metadata=CourseMetadata(course_id=course_id, course_name="Course"),
        terms=terms or {},
    )


@pytest.fixture
def db_url(tmp_path) -> str:
    return f"sqlite:///{tmp_path / 'courses.db'}"


@pytest.fixture
def repository(db_url) -> CourseRepository:
    return get_course_repository_from_db_url(db_url)
