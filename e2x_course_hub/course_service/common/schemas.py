from pydantic import BaseModel, Field

from ...schema.catalog import UnavailableSelection
from ...schema.selection import PartialImageSelection
from ...schema.types import SpawnRole


class Environment(BaseModel):
    """Response body containing the environment configuration of a term."""

    image: PartialImageSelection
    resource_selections: dict[SpawnRole, dict[str, str]] = Field(
        default={},
        description="Per spawn role: category name -> option name, for every category "
        "in the catalog. A category the term has no value for shows its default.",
    )
    unavailable: list[UnavailableSelection] = []


class EnvironmentUpdate(BaseModel):
    """Request body for updating the environment configuration of a term.

    Without an image tag, the term gets the family's default tag. A preset is applied
    first, so the other fields adjust it.
    """

    preset_name: str | None = Field(
        default=None,
        description="A workspace preset whose image and resources replace the term's.",
    )
    image: PartialImageSelection | None = None
    resource_selections: dict[SpawnRole, dict[str, str]] | None = Field(
        default=None,
        description="Per spawn role: category name -> option name. Only the categories "
        "given are changed.",
    )
