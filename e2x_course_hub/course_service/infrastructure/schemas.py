from pydantic import BaseModel

from ...schema.catalog import ImageFamilyOptions, ResourceTierOptions
from ...schema.types import SpawnRole
from ..actions import CatalogActions


class ImageCatalogResponse(BaseModel):
    actions: CatalogActions
    catalog: ImageFamilyOptions


class ResourceTiersResponse(BaseModel):
    actions: CatalogActions
    catalog: dict[SpawnRole, ResourceTierOptions]
