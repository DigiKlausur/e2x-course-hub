from datetime import datetime, timezone

from e2x_hub_rbac.api import BaseAPI
from e2x_hub_rbac.auth import UserLike

from ..contract.providers import SpawnOfferingProvider
from ..db.repository import CourseRepository
from ..schema.selection import CourseReference, SpawnOffering
from .spawn_permissions import (
    PERMISSION_TO_SPAWN,
    SPAWN_ROLE_PERMISSIONS,
    SpawnPermission,
)


class SpawnOfferingAPI(BaseAPI, SpawnOfferingProvider):
    def __init__(self, course_repository: CourseRepository, logger=None):
        super().__init__(logger=logger, role_permissions=SPAWN_ROLE_PERMISSIONS)
        self._course_repository = course_repository

    def get_spawn_offerings_in_course(self, user: UserLike, course_id: str) -> list[SpawnOffering]:
        course = self._course_repository.get_course(course_id)
        if course is None:
            raise ValueError(f"Course with ID '{course_id}' not found.")

        now = datetime.now(timezone.utc)
        spawn_offerings = []
        for term_id in course.terms:
            for permission, (spawn_role, course_readonly) in PERMISSION_TO_SPAWN.items():
                if self.has_permission(user, permission, course_id=course_id, term_id=term_id):
                    term = self._course_repository.get_term(
                        course_id, term_id
                    )  # Ensure term exists
                    if term is None:
                        continue  # Skip if term does not exist
                    if (
                        permission == SpawnPermission.SPAWN_STUDENT_PROFILE
                        and not term.is_student_access_open(now)
                    ):
                        continue  # Students may only spawn within the access period
                    # Stored values only: the provider uses each category's default
                    # for a missing value.
                    spawn_selection = term.get_spawn_selection(spawn_role).model_copy(
                        update={"course_readonly": course_readonly}
                    )
                    spawn_offerings.append(
                        SpawnOffering(
                            course=CourseReference(
                                course_id=course.metadata.course_id,
                                term_id=term_id,
                                course_display_name=course.metadata.course_name,
                                course_description=course.metadata.description,
                            ),
                            selection=spawn_selection,
                        )
                    )
        return spawn_offerings

    def get_spawn_offerings(self, user: UserLike) -> list[SpawnOffering]:
        spawn_offerings = []
        for course_id in self._course_repository.list_course_ids():
            spawn_offerings.extend(self.get_spawn_offerings_in_course(user, course_id))
        return spawn_offerings
