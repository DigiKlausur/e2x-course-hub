from pydantic import BaseModel

from ...schema.catalog import ImageFamilyOptions, ResourceCategory
from ...schema.types import SpawnRole
from ..actions import CatalogActions


class ImageCatalogResponse(BaseModel):
    actions: CatalogActions
    catalog: ImageFamilyOptions


class ResourceCategoriesResponse(BaseModel):
    actions: CatalogActions
    catalog: dict[SpawnRole, dict[str, ResourceCategory]]
