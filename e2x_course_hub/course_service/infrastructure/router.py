from fastapi import APIRouter

from ..common.dependency_types import CurrentUser, InfrastructureAPIDep
from .dependencies import InfrastructureAssemblerDep
from .schemas import ImageCatalogResponse, ResourceCategoriesResponse, WorkspacePresetsResponse

router = APIRouter(prefix="/v1/catalogs", tags=["Infrastructure"])


@router.get("/image-catalog", response_model=ImageCatalogResponse)
async def list_images(
    user: CurrentUser,
    infrastructure_api: InfrastructureAPIDep,
    infrastructure_assembler: InfrastructureAssemblerDep,
):
    return infrastructure_assembler.image_catalog(infrastructure_api.list_images(user))


@router.get("/resource-categories", response_model=ResourceCategoriesResponse)
async def list_resources(
    user: CurrentUser,
    infrastructure_api: InfrastructureAPIDep,
    infrastructure_assembler: InfrastructureAssemblerDep,
):
    return infrastructure_assembler.resource_categories(infrastructure_api.list_resources(user))


@router.get("/workspace-presets", response_model=WorkspacePresetsResponse)
async def list_workspace_presets(
    user: CurrentUser,
    infrastructure_api: InfrastructureAPIDep,
    infrastructure_assembler: InfrastructureAssemblerDep,
):
    return infrastructure_assembler.workspace_presets(
        infrastructure_api.list_workspace_presets(user)
    )
