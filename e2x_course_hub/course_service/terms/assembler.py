from e2x_hub_rbac.auth import PermissionChecker

from ...schema.catalog import InfrastructureCatalogOptions, UnavailableSelection
from ...schema.course import StudentAccessPeriod, TermConfig
from ...schema.workspace_setup import (
    WorkspaceSetupStatus,
    compare_with_preset,
    displayed_preset,
    matches_preset_snapshot,
)
from ..actions import TermActions, term_actions, user_can
from ..common.schemas import Environment
from .schemas import TermDetailResponse, TermSummaryResponse


class TermAssembler:
    def __init__(
        self,
        permission_checker: PermissionChecker,
        catalog: InfrastructureCatalogOptions | None,
    ):
        """`catalog` is None if it cannot be read; terms then show their stored values."""
        self.permission_checker = permission_checker
        self.catalog = catalog

    def _actions(self, course_id: str, term_id: str) -> TermActions:
        return term_actions(user_can(self.permission_checker, course_id, term_id))

    def _unavailable(self, term_config: TermConfig) -> list[UnavailableSelection]:
        if self.catalog is None:
            return []
        return self.catalog.find_unavailable(term_config.image, term_config.spawn_role_selections)

    def _status(self, term_config: TermConfig) -> WorkspaceSetupStatus:
        if self.catalog is None:
            return WorkspaceSetupStatus.CATALOG_UNAVAILABLE
        return compare_with_preset(self.catalog, term_config)[0]

    def _stored_environment(self, term_config: TermConfig) -> Environment:
        """The term's values as stored, for when the catalog cannot be read."""
        return Environment(
            image=term_config.image.model_dump(),
            preset_name=term_config.preset_name,
            preset=term_config.preset_snapshot,
            status=WorkspaceSetupStatus.CATALOG_UNAVAILABLE,
            resource_selections={
                role: selection.resource_selections
                for role, selection in term_config.spawn_role_selections.items()
            },
        )

    def environment(self, term_config: TermConfig) -> Environment:
        """
        Assemble the environment configuration of a term.

        Args:
            term_config (TermConfig): The configuration of the term, including selected environment.
        Returns:
            Environment: The image and, per spawn role, the option of every resource
                category in the catalog (the category default where the term has no value).
                Without a catalog, the stored values only.
        """
        if self.catalog is None:
            return self._stored_environment(term_config)
        status, differences = compare_with_preset(self.catalog, term_config)
        # A label whose values were changed (data from before decision 0002) is not shown.
        is_preset = matches_preset_snapshot(self.catalog, term_config)
        return Environment(
            image=term_config.image.model_dump(),
            preset_name=term_config.preset_name if is_preset else None,
            preset=displayed_preset(self.catalog, term_config) if is_preset else None,
            status=status,
            preset_differences=differences,
            resource_selections={
                role: role_options.resolve_resource_selections(
                    term_config.get_spawn_role_selection(role).resource_selections
                )
                for role, role_options in self.catalog.spawn_role_options.items()
            },
            unavailable=self._unavailable(term_config),
        )

    def access_period(self, term_config: TermConfig) -> StudentAccessPeriod:
        """
        Assemble the student access period of a term.

        Args:
            term_config (TermConfig): The configuration of the term.
        Returns:
            StudentAccessPeriod: The period in which students may spawn the term.
        """
        return StudentAccessPeriod(
            student_access_start=term_config.student_access_start,
            student_access_end=term_config.student_access_end,
        )

    def summary(self, course_id: str, term_id: str, term_config: TermConfig) -> TermSummaryResponse:
        """
        Assemble a summary representation of the term metadata, including actions.

        Args:
            course_id (str): The ID of the course to which the term belongs.
            term_id (str): The ID of the term to summarize.
            term_config (TermConfig): The configuration of the term.
        Returns:
            TermSummaryResponse: The assembled summary response containing term metadata and
                actions.
        """
        return TermSummaryResponse(
            course_id=course_id,
            term_id=term_id,
            created_at=term_config.created_at,
            actions=self._actions(course_id, term_id),
            unavailable=self._unavailable(term_config),
            workspace_status=self._status(term_config),
        )

    def detail(self, course_id: str, term_id: str, term_config: TermConfig) -> TermDetailResponse:
        """
        Assemble a detailed representation of the term metadata, including actions and
        environment selections.

        Args:
            course_id (str): The ID of the course to which the term belongs.
            term_id (str): The ID of the term to detail.
            term_config (TermConfig): The configuration of the term, including selected environment.
        Returns:
            TermDetailResponse: The assembled detailed response containing term metadata,
                actions, and environment selections.
        """
        return TermDetailResponse(
            course_id=course_id,
            term_id=term_id,
            created_at=term_config.created_at,
            environment=self.environment(term_config),
            access_period=self.access_period(term_config),
            actions=self._actions(course_id, term_id),
        )
