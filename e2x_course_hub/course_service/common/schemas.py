from pydantic import BaseModel

from ...schema.catalog import UnavailableSelection
from ...schema.selection import PartialImageSelection
from ...schema.types import SpawnRole


class Environment(BaseModel):
    """Response body containing the environment configuration of a term."""

    image: PartialImageSelection
    resources: dict[SpawnRole, str] = {}
    unavailable: list[UnavailableSelection] = []


class EnvironmentUpdate(BaseModel):
    """Request body for updating the environment configuration of a term.

    Without an image tag, the term gets the family's default tag.
    """

    image: PartialImageSelection | None = None
    resources: dict[SpawnRole, str] | None = None
