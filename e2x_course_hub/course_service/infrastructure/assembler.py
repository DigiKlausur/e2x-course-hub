from e2x_hub_rbac.auth import PermissionChecker

from ...schema.catalog import ImageFamilyOptions, ResourceCategory, WorkspacePreset
from ...schema.types import SpawnRole
from ..actions import LmsActions, lms_actions, user_can
from .schemas import ImageCatalogResponse, ResourceCategoriesResponse, WorkspacePresetsResponse


class InfrastructureAssembler:
    def __init__(self, permission_checker: PermissionChecker):
        self.permission_checker = permission_checker

    def _lms_actions(self) -> LmsActions:
        return lms_actions(user_can(self.permission_checker))

    def image_catalog(self, image_catalog: ImageFamilyOptions) -> ImageCatalogResponse:
        return ImageCatalogResponse(
            actions=self._lms_actions().catalogs.images, catalog=image_catalog
        )

    def resource_categories(
        self, resource_categories: dict[SpawnRole, dict[str, ResourceCategory]]
    ) -> ResourceCategoriesResponse:
        return ResourceCategoriesResponse(
            actions=self._lms_actions().catalogs.resources, catalog=resource_categories
        )

    def workspace_presets(
        self, workspace_presets: dict[str, WorkspacePreset]
    ) -> WorkspacePresetsResponse:
        return WorkspacePresetsResponse(
            actions=self._lms_actions().catalogs.resources, catalog=workspace_presets
        )
