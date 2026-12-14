from typing import Callable, Literal, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator

from .selection import ImageSelection, PartialImageSelection, SpawnRoleSelection
from .types import SpawnRole


class CatalogError(ValueError):
    """Base class for catalog-related errors."""


class UnknownSpawnRoleError(CatalogError):
    """Raised when a spawn role is not found in the catalog."""

    def __init__(self, spawn_role: str):
        super().__init__(f"Spawn role '{spawn_role}' not found in the catalog.")


class UnknownResourceCategoryError(CatalogError):
    """Raised when a resource category is not found in the catalog."""

    def __init__(self, category_name: str):
        super().__init__(f"Resource category '{category_name}' not found in the catalog.")


class UnknownResourceOptionError(CatalogError):
    """Raised when a resource option is not found in its category."""

    def __init__(self, category_name: str, option_name: str):
        super().__init__(
            f"Resource option '{option_name}' not found for category '{category_name}' "
            "in the catalog."
        )


class MissingResourceOptionsError(CatalogError):
    """Raised when a selection leaves out resource categories of a spawn role."""

    def __init__(self, spawn_role: str, category_names: list[str]):
        super().__init__(
            f"Missing resource options for spawn role '{spawn_role}': {', '.join(category_names)}."
        )


class UnknownImageFamilyError(CatalogError):
    """Raised when an image family is not found in the catalog."""

    def __init__(self, family_name: str):
        super().__init__(f"Image family '{family_name}' not found in the catalog.")


class UnknownImageTagError(CatalogError):
    """Raised when an image tag is not found in the catalog."""

    def __init__(self, family_name: str, tag: str):
        super().__init__(f"Image tag '{tag}' not found for family '{family_name}' in the catalog.")


class UnavailableSelection(BaseModel):
    """A selected image family, image tag or resource option that is not in the catalog."""

    kind: Literal["image_family", "image_tag", "resource_option"]
    name: str
    spawn_role: SpawnRole | None = Field(default=None, description="Set for resource options.")
    category: str | None = Field(default=None, description="Set for resource options.")


def _fails(check: Callable[[], None]) -> bool:
    try:
        check()
    except CatalogError:
        return True
    return False


class ResourceOption(BaseModel):
    """An option of a resource category, e.g. a resource tier or a GPU model."""

    model_config = ConfigDict(extra="forbid", frozen=True)
    display_name: str = Field(min_length=1)
    description: str = Field(min_length=1)
    warning: str | None = None
    metadata: dict[str, str] | None = None


class ResourceCategory(BaseModel):
    """One independent resource choice of a spawn role, e.g. the resource tier or the GPU.

    A term without a value for the category uses its default option, so the default
    should be the safe choice (e.g. "No GPU").
    """

    model_config = ConfigDict(extra="forbid", frozen=True)

    display_name: str = Field(min_length=1)
    description: str = Field(min_length=1)
    default_option: str = Field(min_length=1)
    options: dict[str, ResourceOption]

    @model_validator(mode="after")
    def _default_option_must_exist(self) -> Self:
        if self.default_option not in self.options:
            raise ValueError(
                f"default_option '{self.default_option}' not in options: "
                f"{list(self.options.keys())}"
            )
        return self


class SpawnRoleOptions(BaseModel):
    """Options for a specific spawn role."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    resource_categories: dict[str, ResourceCategory]

    def assert_resource_option_exists(self, category_name: str, option_name: str) -> None:
        if category_name not in self.resource_categories:
            raise UnknownResourceCategoryError(category_name)
        if option_name not in self.resource_categories[category_name].options:
            raise UnknownResourceOptionError(category_name, option_name)

    def assert_all_categories_selected(
        self, spawn_role: SpawnRole, resource_selections: dict[str, str]
    ) -> None:
        missing = [name for name in self.resource_categories if name not in resource_selections]
        if missing:
            raise MissingResourceOptionsError(spawn_role, missing)

    def resolve_resource_selections(self, resource_selections: dict[str, str]) -> dict[str, str]:
        """The option of every category: the selected one, or the default without a value.

        Values for categories the catalog no longer has are dropped.
        """
        return {
            name: resource_selections.get(name, category.default_option)
            for name, category in self.resource_categories.items()
        }


class ImageTagInfo(BaseModel):
    """Information about a specific image tag."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    status: str
    message: str | None = None


class ImageFamilyOption(BaseModel):
    """An option for a specific image family."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    display_name: str = Field(min_length=1)
    description: str = Field(min_length=1)
    default_tag: str = Field(min_length=1)
    tags: dict[str, ImageTagInfo]

    @model_validator(mode="after")
    def _default_tag_must_exist(self) -> Self:
        if self.default_tag not in self.tags:
            raise ValueError(
                f"default_tag '{self.default_tag}' not in tags: {list(self.tags.keys())}"
            )
        return self


class ImageFamilyOptions(BaseModel):
    """A collection of image family options."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    default_family: str = Field(min_length=1)
    families: dict[str, ImageFamilyOption]

    @model_validator(mode="after")
    def _default_family_must_exist(self) -> Self:
        if self.default_family not in self.families:
            raise ValueError(
                f"default_family '{self.default_family}' not in families: "
                f"{list(self.families.keys())}"
            )
        return self

    def assert_family_and_tag_exists(self, family_name: str, tag: str | None) -> None:
        if family_name not in self.families:
            raise UnknownImageFamilyError(family_name=family_name)
        if tag is None:
            return  # No tag specified, nothing to check
        if tag not in self.families[family_name].tags:
            raise UnknownImageTagError(family_name=family_name, tag=tag)


class WorkspacePreset(BaseModel):
    """A named workspace setup a term can start from: an image and resource options.

    In a catalog, a preset selects an option for every category of every spawn role
    (checked by InfrastructureCatalogOptions). A snapshot stored with a term may predate
    a category; there, as in a term, a category without a value uses its default.
    """

    model_config = ConfigDict(extra="forbid", frozen=True)

    display_name: str = Field(min_length=1)
    description: str = Field(min_length=1, description="What the preset is for.")
    image: PartialImageSelection = Field(
        description="Without a tag, the image family's default tag is used."
    )
    spawn_role_selections: dict[SpawnRole, SpawnRoleSelection] = Field(default_factory=dict)


class InfrastructureCatalogOptions(BaseModel):
    """The complete infrastructure catalog, including image families and spawn role options."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    image_family_options: ImageFamilyOptions
    spawn_role_options: dict[SpawnRole, SpawnRoleOptions]
    workspace_presets: dict[str, WorkspacePreset] = Field(
        default_factory=dict, description="Preset name -> preset, in display order."
    )

    @model_validator(mode="after")
    def _presets_must_be_complete_and_use_catalog_values(self) -> Self:
        for name, preset in self.workspace_presets.items():
            try:
                self.image_family_options.assert_family_and_tag_exists(
                    preset.image.family, preset.image.tag
                )
                for role, selection in preset.spawn_role_selections.items():
                    role_options = self.get_spawn_role_options(role)
                    for category, option in selection.resource_selections.items():
                        role_options.assert_resource_option_exists(category, option)
                for role, role_options in self.spawn_role_options.items():
                    selection = preset.spawn_role_selections.get(role, SpawnRoleSelection())
                    role_options.assert_all_categories_selected(role, selection.resource_selections)
            except CatalogError as error:
                raise ValueError(f"workspace preset '{name}': {error}") from error
        return self

    def assert_image_selection_exists(self, image_selection: ImageSelection) -> None:
        self.image_family_options.assert_family_and_tag_exists(
            image_selection.family, image_selection.tag
        )

    def get_spawn_role_options(self, spawn_role: SpawnRole) -> SpawnRoleOptions:
        if spawn_role not in self.spawn_role_options:
            raise UnknownSpawnRoleError(spawn_role)
        return self.spawn_role_options[spawn_role]

    def find_unavailable(
        self,
        image: ImageSelection | PartialImageSelection,
        spawn_role_selections: dict[SpawnRole, SpawnRoleSelection],
    ) -> list[UnavailableSelection]:
        """List what is missing from the catalog; a tag is only checked if its family exists.

        Values for categories the catalog no longer has are ignored, not reported.
        """
        images = self.image_family_options
        unavailable = []
        if _fails(lambda: images.assert_family_and_tag_exists(image.family, tag=None)):
            unavailable.append(UnavailableSelection(kind="image_family", name=image.family))
        elif image.tag is not None and _fails(
            lambda: images.assert_family_and_tag_exists(image.family, image.tag)
        ):
            unavailable.append(UnavailableSelection(kind="image_tag", name=image.tag))
        for role, selection in spawn_role_selections.items():
            role_options = self.spawn_role_options.get(role)
            if role_options is None:
                continue
            for category, option in selection.resource_selections.items():
                known_category = role_options.resource_categories.get(category)
                if known_category is not None and option not in known_category.options:
                    unavailable.append(
                        UnavailableSelection(
                            kind="resource_option", name=option, spawn_role=role, category=category
                        )
                    )
        return unavailable

    def resolve_image_selection(self, image: PartialImageSelection) -> ImageSelection:
        """The image, with the family's default tag where no tag is given."""
        self.image_family_options.assert_family_and_tag_exists(image.family, image.tag)
        default_tag = self.image_family_options.families[image.family].default_tag
        return ImageSelection(family=image.family, tag=image.tag or default_tag)

    def get_default_image_selection(self) -> ImageSelection:
        return ImageSelection(
            family=self.image_family_options.default_family,
            tag=self.image_family_options.families[
                self.image_family_options.default_family
            ].default_tag,
        )
