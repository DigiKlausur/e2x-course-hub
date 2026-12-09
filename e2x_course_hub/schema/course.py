from datetime import datetime, timezone

from pydantic import AwareDatetime, BaseModel, Field, model_validator
from pydantic.json_schema import SkipJsonSchema

from .catalog import WorkspacePreset
from .selection import ImageSelection, SpawnRoleSelection, SpawnSelection
from .types import SpawnRole

# Sorts terms created before creation dates were recorded as the oldest.
_UNKNOWN_CREATION = datetime.min.replace(tzinfo=timezone.utc)


class StudentAccessPeriod(BaseModel):
    """The period in which students may spawn a term. Staff are not restricted."""

    student_access_start: AwareDatetime | None = Field(
        default=None,
        description="From when students may spawn the term. Empty means immediately.",
    )
    student_access_end: AwareDatetime | None = Field(
        default=None,
        description="Until when students may spawn the term. Empty means indefinitely.",
    )

    @model_validator(mode="after")
    def _check_end_after_start(self) -> "StudentAccessPeriod":
        if (
            self.student_access_start is not None
            and self.student_access_end is not None
            and self.student_access_end <= self.student_access_start
        ):
            raise ValueError("student_access_end must be after student_access_start.")
        return self

    def is_student_access_open(self, now: datetime) -> bool:
        """Whether students may spawn the term at the given (timezone-aware) time."""
        if self.student_access_start is not None and now < self.student_access_start:
            return False
        if self.student_access_end is not None and now >= self.student_access_end:
            return False
        return True


class StudentJoinLink(BaseModel):
    """The link with which students join a term themselves."""

    token: str | None = Field(
        default=None,
        description="Token identifying the term in the link. Empty means the link is off.",
    )
    expires_at: AwareDatetime | None = Field(
        default=None,
        description="When the link stops working. Empty means it works until turned off.",
    )


class StudentJoinTarget(StudentAccessPeriod):
    """The term a student join link leads to, with only what the join page shows."""

    course_id: str
    course_name: str
    term_id: str


class TermConfig(StudentAccessPeriod):
    """Configuration for a specific term."""

    image: ImageSelection = Field(
        ...,
        description="Image configuration.",
    )
    spawn_role_selections: dict[SpawnRole, SpawnRoleSelection] = Field(
        ...,
        description="Per-spawn role selection configuration.",
    )
    preset_name: str | None = Field(
        default=None,
        description="Name of the workspace preset the setup is based on. A label only: "
        "spawning uses the values above. Empty for a custom setup.",
    )
    preset_snapshot: WorkspacePreset | None = Field(
        default=None,
        description="The preset as it was when it was picked, to compare the setup with.",
    )

    # Hidden from the API schema: TermConfig is only used as request input, and
    # the term responses expose created_at themselves.
    created_at: SkipJsonSchema[datetime | None] = Field(
        default=None,
        description="When the term was created. Set by the database, ignored on write. "
        "Empty for terms created before this was recorded.",
    )

    def get_spawn_role_selection(self, spawn_role: SpawnRole) -> SpawnRoleSelection:
        """The term's selection for the role; empty (all category defaults) without one."""
        return self.spawn_role_selections.get(spawn_role, SpawnRoleSelection())

    def get_spawn_selection(self, spawn_role: SpawnRole) -> SpawnSelection:
        return SpawnSelection(
            spawn_role=spawn_role,
            image=self.image,
            resource_selections=self.get_spawn_role_selection(spawn_role).resource_selections,
        )


class CourseMetadata(BaseModel):
    """
    Metadata information about a course.
    """

    course_id: str = Field(..., description="The id of the course.")
    course_name: str = Field(..., description="The full name of the course")
    description: str | None = Field(
        default=None, description="An optional text describing the course."
    )
    # Hidden from the API schema, so clients cannot send it when creating a course;
    # CourseMetadataResponse exposes it in responses.
    created_at: SkipJsonSchema[datetime | None] = Field(
        default=None,
        description="When the course was created. Set by the database, ignored on write. "
        "Empty for courses created before this was recorded.",
    )


class CourseConfig(BaseModel):
    metadata: CourseMetadata = Field(..., description="Metadata information about the course.")
    terms: dict[str, TermConfig] = Field(
        default_factory=dict,
        description="Per-term configuration.",
    )

    def get_latest_term_id(self) -> str | None:
        """The ID of the most recently created term, which a new term copies; None without
        terms."""
        if not self.terms:
            return None
        return max(
            self.terms, key=lambda term_id: self.terms[term_id].created_at or _UNKNOWN_CREATION
        )
