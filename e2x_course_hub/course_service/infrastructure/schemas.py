from pydantic import BaseModel

from ...schema.catalog import ImageFamilyOptions, ResourceCategory, WorkspacePreset
from ...schema.types import SpawnRole
from ..actions import CatalogActions


class ImageCatalogResponse(BaseModel):
    actions: CatalogActions
    catalog: ImageFamilyOptions


class ResourceCategoriesResponse(BaseModel):
    actions: CatalogActions
    catalog: dict[SpawnRole, dict[str, ResourceCategory]]


class WorkspacePresetsResponse(BaseModel):
    """The workspace presets, in display order; empty if the provider defines none."""

    actions: CatalogActions
    catalog: dict[str, WorkspacePreset]
