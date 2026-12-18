/**
 * Public API types for the course service.
 *
 * These are thin aliases over `schema.d.ts`, which is generated from the
 * service's OpenAPI document — see `npm run generate:api-types`. Do not add
 * free-standing interfaces here: a shape that is not derived from the generated
 * schema can drift from the backend without the compiler noticing, which is
 * exactly what this indirection exists to prevent.
 *
 * The aliases serve two purposes beyond renaming. They give the UI stable names
 * that survive backend renames (`ImageCatalog` rather than `ImageFamilyOptions`),
 * and they restore the spawn-role keys described below.
 *
 * On `SpawnRoleMap`: the backend types these maps as `dict[SpawnRole, ...]` and
 * FastAPI faithfully emits `propertyNames: {$ref: SpawnRole}` for them, but
 * openapi-typescript discards `propertyNames` and widens the result to an open
 * `{ [key: string]: T }` index signature. Under that signature `catalog.student`
 * type-checks as a guaranteed entry even when the key is absent,
 * and a typo like `catalog.studnet` type-checks too. Re-narrowing to the
 * generated `SpawnRole` union restores both checks. The union itself still comes
 * from the schema, so adding a spawn role on the backend propagates here.
 */
import type { components } from "./schema";

type Schemas = components["schemas"];

/** A map keyed by spawn role, with every role present. */
export type SpawnRoleMap<T> = Record<SpawnRole, T>;
/** A map keyed by spawn role where roles may be absent (the backend defaults these to `{}`). */
export type PartialSpawnRoleMap<T> = Partial<Record<SpawnRole, T>>;

// ── Selections ───────────────────────────────────────────────────────
export type SpawnRole = Schemas["SpawnRole"];
/** An image family and its tag; both are always given. */
export type ImageSelection = Schemas["ImageSelection"];
export type SpawnRoleSelection = Schemas["SpawnRoleSelection"];
/** A selection that is no longer in the catalog, so notebook servers cannot use it. */
export type UnavailableSelection = Schemas["UnavailableSelection"];

/** Per spawn role: resource category name → option name. */
export type ResourceSelections = PartialSpawnRoleMap<Record<string, string>>;

// ── Environment ──────────────────────────────────────────────────────
export type Environment = Omit<
  Schemas["Environment"],
  "resource_selections"
> & {
  resource_selections: ResourceSelections;
};

export type EnvironmentUpdate = Omit<
  Schemas["EnvironmentUpdate"],
  "resource_selections"
> & {
  resource_selections?: ResourceSelections | null;
};

// ── Workspace setup ──────────────────────────────────────────────────
export type WorkspacePreset = Schemas["WorkspacePreset"];
export type WorkspaceSetupStatus = Schemas["WorkspaceSetupStatus"];
export type PresetDifference = Schemas["PresetDifference"];
/** A new semester's workspace: a standard one, or custom with the defaults. */
export type WorkspaceChoice =
  Schemas["PresetWorkspace"] | Schemas["CustomWorkspace"];
/** Keyed by preset name, in display order. */
export type WorkspacePresetsResponse = Schemas["WorkspacePresetsResponse"];

// ── Courses ──────────────────────────────────────────────────────────
// The response variant: the UI only reads metadata, and only responses carry
// the read-only creation date.
export type CourseMetadata = Schemas["CourseMetadataResponse"];
export type CourseMetadataUpdate = Schemas["CourseMetadataUpdate"];
export type CourseActions = Schemas["CourseActions"];
export type LmsActions = Schemas["LmsActions"];

export type CourseConfig = Omit<Schemas["CourseConfig"], "terms"> & {
  /** Keyed by term id, not by spawn role. */
  terms?: Record<string, TermConfig>;
};

export type CourseSummaryResponse = Schemas["CourseSummaryResponse"];
export type CourseDetailResponse = Schemas["CourseDetailResponse"];

export type CourseCollectionResponse = Schemas["CourseCollectionResponse"];

// ── Terms ────────────────────────────────────────────────────────────
export type TermConfig = Omit<
  Schemas["TermConfig"],
  "spawn_role_selections"
> & {
  spawn_role_selections: SpawnRoleMap<SpawnRoleSelection>;
};

export type TermActions = Schemas["TermActions"];
export type StudentAccessPeriod = Schemas["StudentAccessPeriod"];
export type StudentJoinLink = Schemas["StudentJoinLink"];
export type StudentJoinLinkUpdate = Schemas["StudentJoinLinkUpdate"];
export type TermSummaryResponse = Schemas["TermSummaryResponse"];

export type TermDetailResponse = Omit<
  Schemas["TermDetailResponse"],
  "environment"
> & {
  environment: Environment;
};

export type CreateTermRequest = Omit<Schemas["CreateTermRequest"], "term"> & {
  term?: TermConfig | null;
};

// ── Student join ─────────────────────────────────────────────────────
export type StudentJoinInfo = Schemas["StudentJoinInfo"];
export type StudentJoinStatus = Schemas["StudentJoinStatus"];

// ── Membership ───────────────────────────────────────────────────────
export type MemberListActions = Schemas["MemberListActions"];

// ── Roles ────────────────────────────────────────────────────────────
export type RoleName = Schemas["RoleName"];
export type RoleActionsResponse = Schemas["RoleActionsResponse"];
export type MembershipCollectionResponse =
  Schemas["MembershipCollectionResponse"];
export type MembershipPatch = Schemas["MembershipPatch"];

// ── Infrastructure catalogs ──────────────────────────────────────────
// The backend names these `*Options`; the UI has always called them catalogs.
export type TagInfo = Schemas["ImageTagInfo"];
export type ImageFamily = Schemas["ImageFamilyOption"];
export type ImageCatalog = Schemas["ImageFamilyOptions"];
export type ResourceOption = Schemas["ResourceOption"];
export type ResourceCategory = Schemas["ResourceCategory"];

/** Per spawn role: resource category name → category. */
export type ResourceCatalog = SpawnRoleMap<Record<string, ResourceCategory>>;

export type CatalogActions = Schemas["CatalogActions"];

export type ImageCatalogResponse = Schemas["ImageCatalogResponse"];

export type ResourceCatalogResponse = Omit<
  Schemas["ResourceCategoriesResponse"],
  "catalog"
> & {
  catalog: ResourceCatalog;
};

// ── Me ───────────────────────────────────────────────────────────────
export type CurrentUser = Schemas["UserResponse"];
