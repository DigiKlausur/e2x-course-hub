from datetime import datetime

from pydantic import AwareDatetime, BaseModel, Field

from ...schema.catalog import UnavailableSelection
from ...schema.course import StudentAccessPeriod
from ...schema.workspace_setup import WorkspaceChoice, WorkspaceSetupStatus
from ..actions import TermActions
from ..common.schemas import Environment


class TermSummaryResponse(BaseModel):
    course_id: str
    term_id: str
    created_at: datetime | None
    actions: TermActions
    unavailable: list[UnavailableSelection] = []
    workspace_status: WorkspaceSetupStatus


class TermDetailResponse(BaseModel):
    course_id: str
    term_id: str
    created_at: datetime | None
    environment: Environment
    access_period: StudentAccessPeriod
    actions: TermActions


class CreateTermRequest(BaseModel):
    """Request body for creating a term.

    The term's environment comes from a standard workspace (a preset), is a custom workspace
    with the defaults, or is copied from the latest term. If the catalog has presets, the
    first term and a term whose latest term is no longer fully available must choose.
    """

    access_period: StudentAccessPeriod | None = None
    workspace: WorkspaceChoice | None = Field(
        default=None,
        description="A standard (`kind: preset`) or custom (`kind: custom`) workspace. "
        "Empty to copy the latest term.",
    )


class StudentJoinLinkUpdate(BaseModel):
    """Request body for turning the student join link on or changing its expiry.

    The token is never sent by the client; the server creates it.
    """

    expires_at: AwareDatetime | None = Field(
        default=None,
        description="When the link stops working. Empty means it works until turned off.",
    )
