import secrets
from datetime import datetime
from logging import Logger
from typing import List, Optional

from e2x_hub_rbac.api import BaseAPI
from e2x_hub_rbac.auth import UserLike
from e2x_hub_rbac.auth.decorator import require_permission
from sqlalchemy.orm import Session

from ..contract.providers import InfrastructureCatalogProvider
from ..db.repository import CourseRepository
from ..errors import (
    CourseExistsError,
    CourseNotFoundError,
    StudentJoinLinkInvalidError,
    TermExistsError,
    TermNotFoundError,
    WorkspacePresetNotFoundError,
    WorkspacePresetRequiredError,
)
from ..schema.catalog import InfrastructureCatalogOptions
from ..schema.course import (
    CourseConfig,
    CourseMetadata,
    StudentAccessPeriod,
    StudentJoinLink,
    StudentJoinTarget,
    TermConfig,
)
from ..schema.selection import (
    ImageSelection,
    SpawnRoleSelection,
)
from ..schema.types import SpawnRole
from ..schema.workspace_setup import (
    CustomWorkspace,
    PresetWorkspace,
    WorkspaceChoice,
    WorkspaceSetupStatus,
    compare_with_preset,
    matches_preset_snapshot,
)
from .course_permissions import COURSE_ROLE_PERMISSIONS, CoursePermission


class CourseAPI(BaseAPI):
    """API for managing course memberships.

    Handles adding, removing, and listing course members with proper
    permission checking and JupyterHub group synchronization.

    Attributes:
        hub_api: JupyterHub API client for group management
    """

    def __init__(
        self,
        course_repository: CourseRepository,
        infrastructure_catalog_provider: InfrastructureCatalogProvider,
        logger: Optional[Logger] = None,
    ):
        super().__init__(logger=logger, role_permissions=COURSE_ROLE_PERMISSIONS)
        self.course_repository = course_repository
        self._infrastructure_catalog_provider = infrastructure_catalog_provider

    @property
    def infrastructure_options(self) -> InfrastructureCatalogOptions:
        return self._infrastructure_catalog_provider.get_infrastructure_catalog()

    def _setup_from_preset(self, preset_name: str) -> TermConfig:
        """A setup with the preset's values, labelled with the preset and its snapshot."""
        catalog = self.infrastructure_options
        preset = catalog.workspace_presets.get(preset_name)
        if preset is None:
            raise WorkspacePresetNotFoundError(preset_name)
        return TermConfig(
            image=preset.image,
            spawn_role_selections=preset.spawn_role_selections,
            preset_name=preset_name,
            preset_snapshot=preset,
        )

    def _drop_preset_if_changed(self, term: TermConfig) -> None:
        """Make the term custom if its values no longer match its preset snapshot."""
        if term.preset_snapshot is None:
            return
        if not matches_preset_snapshot(self.infrastructure_options, term):
            term.preset_name = None
            term.preset_snapshot = None

    def _custom_setup(self) -> TermConfig:
        """The default image and no stored resource choices.

        Every category then follows the catalog's current default, even if the provider
        changes it later.
        """
        return TermConfig(
            image=self.infrastructure_options.get_default_image_selection(),
            spawn_role_selections={},
        )

    def _setup_for_new_term(
        self, course: CourseConfig, workspace: WorkspaceChoice | None
    ) -> TermConfig:
        """The setup a new term starts with.

        With a preset, the preset's; with a custom workspace, the defaults (see
        `_custom_setup`). Without a choice, a copy of the latest term's, including its
        preset label and snapshot. A custom setup gets the image family's current default
        tag, so a new term never starts on an old image; a preset's tag is kept, so the
        copy still matches its preset.

        If the catalog has presets, the first term of a course and a term whose latest term
        uses values or a preset the catalog no longer offers must make a choice. Without
        presets, the first term gets the defaults, and unavailable values are copied as is.
        """
        if isinstance(workspace, PresetWorkspace):
            return self._setup_from_preset(workspace.preset_name)
        if isinstance(workspace, CustomWorkspace):
            return self._custom_setup()
        catalog = self.infrastructure_options
        latest_id = course.get_latest_term_id()
        latest = course.terms[latest_id] if latest_id is not None else None
        if catalog.workspace_presets:
            if latest is None:
                raise WorkspacePresetRequiredError()
            unavailable = catalog.find_unavailable(latest.image, latest.spawn_role_selections)
            if unavailable:
                raise WorkspacePresetRequiredError(
                    latest_id, [item.model_dump(mode="json") for item in unavailable]
                )
            status, _ = compare_with_preset(catalog, latest)
            if status == WorkspaceSetupStatus.NO_LONGER_OFFERED:
                raise WorkspacePresetRequiredError(latest_id)
        if latest is None:
            return self._custom_setup()
        family = catalog.image_family_options.families.get(latest.image.family)
        keep_tag = latest.preset_snapshot is not None or family is None
        return TermConfig(
            image=ImageSelection(
                family=latest.image.family,
                tag=latest.image.tag if keep_tag else family.default_tag,
            ),
            spawn_role_selections=latest.spawn_role_selections,
            preset_name=latest.preset_name,
            preset_snapshot=latest.preset_snapshot,
        )

    def _get_course(self, course_id: str, session: Optional[Session] = None) -> CourseConfig:
        """Get a course by ID, raises CourseNotFoundError if not found."""
        course = self.course_repository.get_course(course_id, session=session)
        if not course:
            raise CourseNotFoundError(course_id)
        return course

    def _get_course_and_term(
        self, course_id: str, term_id: str, session: Optional[Session] = None
    ) -> tuple[CourseConfig, TermConfig]:
        course = self.course_repository.get_course(course_id, session=session)
        if course is None:
            raise CourseNotFoundError(course_id)
        term = course.terms.get(term_id)
        if term is None:
            raise TermNotFoundError(course_id, term_id)
        return course, term

    def get_permissions_in_course(
        self, user: UserLike, course_id: str, session: Optional[Session] = None
    ) -> List[str]:
        """Get a list of permissions the user has in the specified course.

        Args:
            user: The user for whom to check permissions
            course_id: The course ID
        Returns:
            List of Permission enums representing the permissions the user has in the course
        """
        checker = self.permission_checker(user)
        permissions = checker.get_permissions_in_course(course_id=course_id)
        return list([p.code for p in permissions])

    def get_permissions_in_term(
        self, user: UserLike, course_id: str, term_id: str, session: Optional[Session] = None
    ) -> List[str]:
        """Get a list of permissions the user has in the specified term.

        Args:
            user: The user for whom to check permissions
            course_id: The course ID
            term_id: The term ID
        Returns:
            List of Permission enums representing the permissions the user has in the term
        """
        checker = self.permission_checker(user)
        permissions = checker.get_permissions_in_term(course_id=course_id, term_id=term_id)
        return list([p.code for p in permissions])

    @require_permission(CoursePermission.COURSE_VIEW_METADATA)
    def get_course_metadata(
        self, user: UserLike, course_id: str, session: Optional[Session] = None
    ) -> CourseMetadata:
        """Retrieve metadata for the specified course.

        Args:
            user: The user requesting the course metadata
            course_id: The course ID
        Returns:
            CourseMetadata object containing the course metadata
        """
        course = self.course_repository.get_course(
            course_id, session=session
        )  # We know this exists from the previous check
        if course is None:
            raise CourseNotFoundError(course_id)
        return course.metadata

    @require_permission(CoursePermission.COURSE_EDIT_METADATA)
    def set_course_metadata(
        self,
        user: UserLike,
        course_id: str,
        course_name: Optional[str] = None,
        description: Optional[str] = None,
        session: Optional[Session] = None,
    ):
        """Set the metadata for the specified course.

        Args:
            user: The user setting the course metadata
            course_id: The course ID
            course_name: The new course name
            description: The new course description
        """
        course = self._get_course(course_id, session=session)
        course.metadata = CourseMetadata(
            course_id=course_id,
            course_name=course_name if course_name is not None else course.metadata.course_name,
            description=description if description is not None else course.metadata.description,
        )
        self.course_repository.update_course(course_id, course, session=session)

    @require_permission(CoursePermission.ADD_COURSE)
    def add_course(
        self, user: UserLike, course: CourseConfig, session: Optional[Session] = None
    ) -> CourseConfig:
        """Add a new course with the specified ID and name.

        Args:
            user: The user adding the course
            course: The CourseConfig object containing the course configuration
        Raises:
            CourseExistsError: If a course with the same ID already exists
        Returns:
            The CourseConfig object for the newly added course
        """
        if self.course_repository.get_course(course.metadata.course_id, session=session):
            raise CourseExistsError(course.metadata.course_id)
        return self.course_repository.create_course(course, session=session)

    @require_permission(CoursePermission.COURSE_REMOVE)
    def remove_course(self, user: UserLike, course_id: str, session: Optional[Session] = None):
        """Remove the specified course.

        Args:
            user: The user removing the course
            course_id: The course ID
        Raises:
            CourseNotFoundError: If the course does not exist
        """
        _ = self._get_course(course_id, session=session)
        self.course_repository.delete_course(course_id, session=session)

    @require_permission(CoursePermission.COURSE_VIEW)
    def get_course(
        self, user: UserLike, course_id: str, session: Optional[Session] = None
    ) -> CourseConfig:
        """Retrieve the full course configuration for the specified course.

        Args:
            user: The user requesting the course configuration
            course_id: The course ID
        Returns:
            CourseConfig object containing the full course configuration
        """
        return self._get_course(course_id, session=session)

    def list_courses(
        self, user: UserLike, session: Optional[Session] = None
    ) -> List[CourseMetadata]:
        """List all courses the user has access to.

        Args:
            user: The user requesting the course list
        Returns:
            List of CourseMetadata objects for courses the user has access to
        """
        all_courses = self.course_repository.list_courses(session=session)
        accessible_courses = []
        for course_id, course in all_courses.items():
            if self.has_permission(user, CoursePermission.COURSE_VIEW, course_id=course_id):
                accessible_courses.append(course.metadata)
        return accessible_courses

    @require_permission(CoursePermission.TERM_ADD)
    def add_term(
        self,
        user: UserLike,
        course_id: str,
        term_id: str,
        access_period: Optional[StudentAccessPeriod] = None,
        workspace: Optional[WorkspaceChoice] = None,
        session: Optional[Session] = None,
    ) -> TermConfig:
        """Add a new term with a standard or custom workspace, or a copy of the latest term's.

        See `_setup_for_new_term` for what is copied and when a choice is required.

        Args:
            user: The user adding the term
            course_id: The course ID
            term_id: The term ID
            access_period: When students may spawn the term; empty means no limit
            workspace: A standard (preset) or custom workspace; empty to copy the latest term
        Raises:
            TermExistsError: If a term with the same ID already exists
            WorkspacePresetNotFoundError: If the preset is not in the catalog
            WorkspacePresetRequiredError: If no workspace is given but a choice is required
        Returns:
            The TermConfig object for the newly added term
        """
        course = self._get_course(course_id, session=session)
        if term_id in course.terms:
            raise TermExistsError(course_id, term_id)
        term = self._setup_for_new_term(course, workspace)
        if access_period is not None:
            term.student_access_start = access_period.student_access_start
            term.student_access_end = access_period.student_access_end
        updated_course_config = self.course_repository.add_term(
            course_id, term_id, term, session=session
        )
        return updated_course_config.terms[term_id]

    @require_permission(CoursePermission.TERM_REMOVE)
    def remove_term(
        self, user: UserLike, course_id: str, term_id: str, session: Optional[Session] = None
    ):
        """Remove the specified term.

        Args:
            user: The user removing the term
            course_id: The course ID
            term_id: The term ID
        Raises:
            CourseNotFoundError: If the course does not exist
            TermNotFoundError: If the term does not exist within the course
        """
        _, _ = self._get_course_and_term(course_id, term_id, session=session)
        self.course_repository.remove_term(course_id, term_id, session=session)

    @require_permission(CoursePermission.TERM_VIEW)
    def get_term(
        self, user: UserLike, course_id: str, term_id: str, session: Optional[Session] = None
    ) -> TermConfig:
        """Retrieve the full term configuration for the specified term.

        Args:
            user: The user requesting the term configuration
            course_id: The course ID
            term_id: The term ID
        Returns:
            TermConfig object containing the full term configuration
        """
        _, term = self._get_course_and_term(course_id, term_id, session=session)
        return term

    @require_permission(CoursePermission.TERM_VIEW)
    def get_term_image(
        self, user: UserLike, course_id: str, term_id: str, session: Optional[Session] = None
    ) -> ImageSelection:
        """Retrieve the image for the specified term.

        Args:
            user: The user requesting the term image
            course_id: The course ID
            term_id: The term ID
        Returns:
            ImageSelection object containing the term image information
        """
        _, term = self._get_course_and_term(course_id, term_id, session=session)
        return term.image

    @require_permission(CoursePermission.TERM_SELECT_IMAGE)
    def set_term_image(
        self,
        user: UserLike,
        course_id: str,
        term_id: str,
        image_selection: ImageSelection,
        session: Optional[Session] = None,
    ):
        """Set the image for the specified term.

        If the image no longer matches the term's preset, the term becomes custom.

        Args:
            user: The user setting the term image
            course_id: The course ID
            term_id: The term ID
            image_selection: The image selection object containing the new image information
        """
        course, term = self._get_course_and_term(course_id, term_id, session=session)
        self.infrastructure_options.assert_image_selection_exists(image_selection)
        term.image = image_selection
        self._drop_preset_if_changed(term)
        self.course_repository.update_course(course_id, course, session=session)

    @require_permission(CoursePermission.TERM_SELECT_IMAGE)
    @require_permission(CoursePermission.TERM_SELECT_RESOURCES)
    def set_term_preset(
        self,
        user: UserLike,
        course_id: str,
        term_id: str,
        preset_name: str,
        session: Optional[Session] = None,
    ):
        """Replace the term's image and resources with a workspace preset's.

        The term is labelled with the preset and keeps a snapshot of it, to compare with.

        Args:
            user: The user picking the preset
            course_id: The course ID
            term_id: The term ID
            preset_name: The name of the preset in the catalog
        Raises:
            WorkspacePresetNotFoundError: If the preset is not in the catalog
        """
        course, term = self._get_course_and_term(course_id, term_id, session=session)
        setup = self._setup_from_preset(preset_name)
        term.image = setup.image
        term.spawn_role_selections = setup.spawn_role_selections
        term.preset_name = setup.preset_name
        term.preset_snapshot = setup.preset_snapshot
        self.course_repository.update_course(course_id, course, session=session)

    @require_permission(CoursePermission.TERM_SELECT_RESOURCES)
    def set_term_resources(
        self,
        user: UserLike,
        course_id: str,
        term_id: str,
        resource_selections: dict[SpawnRole, dict[str, str | None]],
        session: Optional[Session] = None,
    ):
        """Set resource options for the specified term; categories not given stay as they are.

        If the options no longer match the term's preset, the term becomes custom.

        Args:
            user: The user setting the term resources
            course_id: The course ID
            term_id: The term ID
            resource_selections: Per spawn role, the category name -> option name to set;
                None removes the stored choice, so the category uses the catalog's default
        """
        course, term = self._get_course_and_term(course_id, term_id, session=session)
        for spawn_role, changes in resource_selections.items():
            current = term.get_spawn_role_selection(spawn_role).resource_selections
            role_options = self.infrastructure_options.get_spawn_role_options(spawn_role)
            updated = dict(current)
            for category_name, option_name in changes.items():
                if option_name is None:
                    updated.pop(category_name, None)
                    continue
                if current.get(category_name) != option_name:
                    role_options.assert_resource_option_exists(category_name, option_name)
                updated[category_name] = option_name
            term.spawn_role_selections[spawn_role] = SpawnRoleSelection(resource_selections=updated)
        self._drop_preset_if_changed(term)
        self.course_repository.update_course(course_id, course, session=session)

    @require_permission(CoursePermission.TERM_EDIT_ACCESS_PERIOD)
    def set_term_student_access_period(
        self,
        user: UserLike,
        course_id: str,
        term_id: str,
        access_period: StudentAccessPeriod,
        session: Optional[Session] = None,
    ):
        """Set the period in which students may spawn the specified term.

        Args:
            user: The user setting the access period
            course_id: The course ID
            term_id: The term ID
            access_period: The new access period; empty bounds mean no limit on that side
        """
        course, term = self._get_course_and_term(course_id, term_id, session=session)
        term.student_access_start = access_period.student_access_start
        term.student_access_end = access_period.student_access_end
        self.course_repository.update_course(course_id, course, session=session)

    @require_permission(CoursePermission.TERM_MANAGE_STUDENT_JOIN_LINK)
    def get_term_student_join_link(
        self, user: UserLike, course_id: str, term_id: str, session: Optional[Session] = None
    ) -> StudentJoinLink:
        """Retrieve the student join link of the specified term.

        Args:
            user: The user requesting the join link
            course_id: The course ID
            term_id: The term ID
        Returns:
            The join link; an empty token means the link is off
        """
        return self.course_repository.get_student_join_link(course_id, term_id, session=session)

    @require_permission(CoursePermission.TERM_MANAGE_STUDENT_JOIN_LINK)
    def set_term_student_join_link(
        self,
        user: UserLike,
        course_id: str,
        term_id: str,
        expires_at: Optional[datetime],
        session: Optional[Session] = None,
    ) -> StudentJoinLink:
        """Turn the student join link on, or change when it expires.

        A link that is already on keeps its token, so links already shared keep working.

        Args:
            user: The user managing the join link
            course_id: The course ID
            term_id: The term ID
            expires_at: When the link stops working; empty means it works until turned off
        Returns:
            The updated join link
        """
        current = self.course_repository.get_student_join_link(course_id, term_id, session=session)
        join_link = StudentJoinLink(token=current.token or _new_join_token(), expires_at=expires_at)
        self.course_repository.set_student_join_link(course_id, term_id, join_link, session=session)
        return join_link

    @require_permission(CoursePermission.TERM_MANAGE_STUDENT_JOIN_LINK)
    def regenerate_term_student_join_link(
        self, user: UserLike, course_id: str, term_id: str, session: Optional[Session] = None
    ) -> StudentJoinLink:
        """Replace the token of the student join link, which invalidates the old link.

        The expiry is kept.

        Args:
            user: The user managing the join link
            course_id: The course ID
            term_id: The term ID
        Returns:
            The join link with its new token
        """
        current = self.course_repository.get_student_join_link(course_id, term_id, session=session)
        join_link = StudentJoinLink(token=_new_join_token(), expires_at=current.expires_at)
        self.course_repository.set_student_join_link(course_id, term_id, join_link, session=session)
        return join_link

    @require_permission(CoursePermission.TERM_MANAGE_STUDENT_JOIN_LINK)
    def disable_term_student_join_link(
        self, user: UserLike, course_id: str, term_id: str, session: Optional[Session] = None
    ) -> None:
        """Turn the student join link off.

        Args:
            user: The user managing the join link
            course_id: The course ID
            term_id: The term ID
        """
        self.course_repository.set_student_join_link(
            course_id, term_id, StudentJoinLink(), session=session
        )

    # No permission check: holding a valid token is what allows a user to join.
    def resolve_student_join_link(
        self, token: str, now: datetime, session: Optional[Session] = None
    ) -> StudentJoinTarget:
        """Find the term a student join link leads to.

        Args:
            token: The token from the join link
            now: The current (timezone-aware) time, to check the expiry against
        Returns:
            The term the link leads to, with only what the join page shows
        Raises:
            StudentJoinLinkInvalidError: If no term has the token, or the link has expired
        """
        found = self.course_repository.find_term_by_join_token(token, session=session)
        if found is None:
            raise StudentJoinLinkInvalidError()
        course_id, term_id = found

        join_link = self.course_repository.get_student_join_link(
            course_id, term_id, session=session
        )
        if join_link.expires_at is not None and now >= join_link.expires_at:
            raise StudentJoinLinkInvalidError()

        course, term = self._get_course_and_term(course_id, term_id, session=session)
        return StudentJoinTarget(
            course_id=course_id,
            course_name=course.metadata.course_name,
            term_id=term_id,
            student_access_start=term.student_access_start,
            student_access_end=term.student_access_end,
        )


def _new_join_token() -> str:
    """A random, URL-safe token that cannot be guessed."""
    return secrets.token_urlsafe(32)
