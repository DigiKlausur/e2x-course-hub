from typing import Optional

from e2x_hub_rbac.errors import APIError


class UnauthorizedError(APIError):
    """
    Error raised when a user is not authenticated.
    """

    status_code: int = 401
    type_uri: str = "urn:e2x-course-hub:unauthorized"
    title: str = "Unauthorized"

    def __init__(self, detail: Optional[str] = None):
        """
        :param detail: Human-readable explanation specific to this occurrence.
        """
        detail = detail or "Authentication is required to perform this action."
        super().__init__(detail=detail)


class CourseNotFoundError(APIError):
    """
    Error raised when a specified course is not found.
    """

    status_code: int = 404
    type_uri: str = "urn:e2x-course-hub:course-not-found"
    title: str = "Course Not Found"

    def __init__(self, course_id: str):
        """
        :param course_id: The ID of the course that was not found.
        """
        detail = f"Course with ID '{course_id}' was not found."
        super().__init__(detail=detail, course_id=course_id)


class CourseExistsError(APIError):
    """
    Error raised when a course with the same ID already exists.
    """

    status_code: int = 409
    type_uri: str = "urn:e2x-course-hub:course-exists"
    title: str = "Course Already Exists"

    def __init__(self, course_id: str):
        """
        :param course_id: The ID of the course that already exists.
        """
        detail = f"Course with ID '{course_id}' already exists."
        super().__init__(detail=detail, course_id=course_id)


class TermExistsError(APIError):
    """
    Error raised when a term with the same ID already exists within a course.
    """

    status_code: int = 409
    type_uri: str = "urn:e2x-course-hub:term-exists"
    title: str = "Term Already Exists"

    def __init__(self, course_id: str, term_id: str):
        """
        :param course_id: The ID of the course.
        :param term_id: The ID of the term that already exists.
        """
        detail = f"Term with ID '{term_id}' already exists in course '{course_id}'."
        super().__init__(detail=detail, course_id=course_id, term_id=term_id)


class TermNotFoundError(APIError):
    """
    Error raised when a specified term is not found within a course.
    """

    status_code: int = 404
    type_uri: str = "urn:e2x-course-hub:term-not-found"
    title: str = "Term Not Found"

    def __init__(self, course_id: str, term_id: str):
        """
        :param course_id: The ID of the course.
        :param term_id: The ID of the term that was not found.
        """
        detail = f"Term with ID '{term_id}' was not found in course '{course_id}'."
        super().__init__(detail=detail, course_id=course_id, term_id=term_id)


class StudentJoinLinkInvalidError(APIError):
    """
    Error raised when a student join link does not lead to a term.

    Unknown, expired, replaced and turned-off links all raise this same error, so the
    response does not reveal whether a link ever existed.
    """

    status_code: int = 404
    type_uri: str = "urn:e2x-course-hub:student-join-link-invalid"
    title: str = "Join Link Not Valid"

    def __init__(self):
        detail = (
            "This join link doesn't work. It may be mistyped, expired or replaced. "
            "Ask your course staff for a current link."
        )
        super().__init__(detail=detail)


class StudentAccessEndedError(APIError):
    """
    Error raised when a student tries to join a term whose student access period has ended.
    """

    status_code: int = 409
    type_uri: str = "urn:e2x-course-hub:student-access-ended"
    title: str = "Semester Has Ended"

    def __init__(self, course_id: str, term_id: str):
        """
        :param course_id: The ID of the course.
        :param term_id: The ID of the term that has ended.
        """
        detail = "This semester has ended, so it can no longer be joined."
        super().__init__(detail=detail, course_id=course_id, term_id=term_id)


class RoleNotFoundError(APIError):
    """
    Error raised when a specified role is not found.
    """

    status_code: int = 404
    type_uri: str = "urn:e2x-course-hub:role-not-found"
    title: str = "Role Not Found"

    def __init__(self, role_id: str):
        """
        :param role_id: The ID of the role that was not found.
        """
        detail = f"Role with ID '{role_id}' was not found."
        super().__init__(detail=detail, role_id=role_id)


class InvalidUsernamesError(APIError):
    """
    Error raised when usernames match none of the configured username formats.
    """

    status_code: int = 422
    type_uri: str = "urn:e2x-course-hub:invalid-usernames"
    title: str = "Invalid Usernames"

    def __init__(self, usernames: list[str], hints: list[str]):
        """
        :param usernames: The usernames that match none of the formats.
        :param hints: The hints of the configured username formats.
        """
        detail = f"Usernames match none of the accepted formats: {', '.join(usernames)}."
        super().__init__(detail=detail, usernames=usernames, hints=hints)


class WorkspacePresetNotFoundError(APIError):
    """
    Error raised when a workspace preset is not in the infrastructure catalog.
    """

    status_code: int = 404
    type_uri: str = "urn:e2x-course-hub:workspace-preset-not-found"
    title: str = "Workspace Preset Not Found"

    def __init__(self, preset_name: str):
        """
        :param preset_name: The name of the preset that was not found.
        """
        detail = f"Workspace preset '{preset_name}' was not found in the infrastructure catalog."
        super().__init__(detail=detail, preset_name=preset_name)


class WorkspacePresetRequiredError(APIError):
    """
    Error raised when a new term cannot copy the latest term, so a standard (preset) or
    custom workspace must be chosen.

    That is the case for the first term of a course, and when the latest term uses values
    the catalog no longer offers.
    """

    status_code: int = 422
    type_uri: str = "urn:e2x-course-hub:workspace-preset-required"
    title: str = "Workspace Preset Required"

    def __init__(
        self,
        latest_term_id: Optional[str] = None,
        unavailable: Optional[list[dict]] = None,
    ):
        """
        :param latest_term_id: The latest term, if it could not be copied; empty for a
            course without terms.
        :param unavailable: What the latest term uses that the catalog no longer offers.
        """
        if latest_term_id is None:
            detail = "Choose a standard or custom workspace for the first semester of the course."
        else:
            detail = (
                f"The workspace of '{latest_term_id}' is no longer fully available, "
                "so choose a standard or custom workspace."
            )
        super().__init__(
            detail=detail, latest_term_id=latest_term_id, unavailable=unavailable or []
        )


class ImageTagNotFoundError(APIError):
    """
    Error raised when a specified image tag is not found in the infrastructure catalog.
    """

    status_code: int = 404
    type_uri: str = "urn:e2x-course-hub:image-tag-not-found"
    title: str = "Image Tag Not Found"

    def __init__(self, family_name: str, tag_name: str):
        """
        :param family_name: The name of the image family.
        :param tag_name: The name of the image tag that was not found.
        """
        detail = (
            f"Image tag '{tag_name}' in family '{family_name}' was not found "
            "in the infrastructure catalog."
        )
        super().__init__(detail=detail, family_name=family_name, tag_name=tag_name)


class CatalogUnavailableError(APIError):
    """
    Error raised when the infrastructure catalog cannot be read: the provider is missing
    or failed. The provider's error is logged, not returned.
    """

    status_code: int = 503
    type_uri: str = "urn:e2x-course-hub:catalog-unavailable"
    title: str = "Catalog Unavailable"

    def __init__(self):
        super().__init__(
            detail="The workspace catalog cannot be read right now. Try again later or "
            "contact the administrators."
        )
