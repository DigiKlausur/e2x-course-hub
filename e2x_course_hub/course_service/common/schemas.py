from pydantic import BaseModel, Field

from ...schema.catalog import UnavailableSelection, WorkspacePreset
from ...schema.selection import PartialImageSelection
from ...schema.types import SpawnRole
from ...schema.workspace_setup import PresetDifference, WorkspaceSetupStatus


class Environment(BaseModel):
    """Response body containing the environment configuration of a term."""

    image: PartialImageSelection
    resource_selections: dict[SpawnRole, dict[str, str]] = Field(
        default={},
        description="Per spawn role: category name -> option name, for every category "
        "in the catalog. A category the term has no value for shows its default.",
    )
    unavailable: list[UnavailableSelection] = []
    preset_name: str | None = Field(
        default=None,
        description="The workspace preset the term uses; empty for a custom workspace.",
    )
    preset: WorkspacePreset | None = Field(
        default=None,
        description="The preset as it was when picked, so its name and purpose show even "
        "if the provider has changed or removed it since.",
    )
    status: WorkspaceSetupStatus = WorkspaceSetupStatus.CUSTOM
    preset_differences: list[PresetDifference] = Field(
        default=[],
        description="Where the provider's current preset differs from the one picked.",
    )


class EnvironmentUpdate(BaseModel):
    """Request body for updating the environment configuration of a term.

    Without an image tag, the term gets the family's default tag. A preset is applied
    first; an image or resource options that differ from the term's preset make the term
    custom (no preset name).
    """

    preset_name: str | None = Field(
        default=None,
        description="A workspace preset whose image and resources replace the term's.",
    )
    image: PartialImageSelection | None = None
    resource_selections: dict[SpawnRole, dict[str, str | None]] | None = Field(
        default=None,
        description="Per spawn role: category name -> option name. Only the categories "
        "given are changed; null resets a category to the catalog's default.",
    )
