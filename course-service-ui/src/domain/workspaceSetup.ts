import { spawnRoleLabels } from "@domain/roles";
import type {
  Environment,
  EnvironmentUpdate,
  ImageCatalog,
  PresetDifference,
  ResourceCatalog,
  ResourceSelections,
  SpawnRole,
  TermSummaryResponse,
  WorkspacePreset,
  WorkspaceSetupStatus,
} from "@api/types";

/** The values edited in the advanced view: the image and every category per role. */
export interface SetupDraft {
  family: string;
  tag: string;
  resources: ResourceSelections;
}

export function draftFromEnvironment(environment: Environment): SetupDraft {
  return {
    family: environment.image.family,
    tag: environment.image.tag ?? "",
    resources: environment.resource_selections,
  };
}

/** The preset's values, with the family's default tag and the category defaults. */
export function draftFromPreset(
  preset: WorkspacePreset,
  imageCatalog: ImageCatalog,
  resourceCatalog: ResourceCatalog,
): SetupDraft {
  const family = preset.image.family;
  const resources: ResourceSelections = {};
  for (const role of Object.keys(resourceCatalog) as SpawnRole[]) {
    const selected = preset.spawn_role_selections?.[role]?.resource_selections;
    resources[role] = Object.fromEntries(
      Object.entries(resourceCatalog[role]).map(([name, category]) => [
        name,
        selected?.[name] ?? category.default_option,
      ]),
    );
  }
  return {
    family,
    tag: preset.image.tag ?? imageCatalog.families[family]?.default_tag ?? "",
    resources,
  };
}

/** The update that turns `baseline` into `draft`, holding only what changed. */
export function draftChanges(
  draft: SetupDraft,
  baseline: SetupDraft,
): EnvironmentUpdate {
  const update: EnvironmentUpdate = {};
  if (draft.family !== baseline.family || draft.tag !== baseline.tag) {
    update.image = { family: draft.family, tag: draft.tag };
  }
  const resources: ResourceSelections = {};
  for (const role of Object.keys(draft.resources) as SpawnRole[]) {
    const roleOptions = draft.resources[role] ?? {};
    for (const [category, option] of Object.entries(roleOptions)) {
      if (baseline.resources[role]?.[category] !== option) {
        resources[role] = { ...resources[role], [category]: option };
      }
    }
  }
  if (Object.keys(resources).length > 0) {
    update.resource_selections = resources;
  }
  return update;
}

/** A stored value as the catalog describes it; `offered` is false if it no longer has it. */
export interface CatalogValue {
  label: string;
  description?: string;
  warning?: string | null;
  offered: boolean;
}

export function describeFamily(
  imageCatalog: ImageCatalog,
  family: string,
): CatalogValue {
  const info = imageCatalog.families[family];
  return info
    ? { label: info.display_name, offered: true }
    : { label: family, offered: false };
}

export function describeCategory(
  resourceCatalog: ResourceCatalog,
  role: SpawnRole,
  category: string,
): string {
  return resourceCatalog[role]?.[category]?.display_name ?? category;
}

export function describeOption(
  resourceCatalog: ResourceCatalog,
  role: SpawnRole,
  category: string,
  option: string,
): CatalogValue {
  const info = resourceCatalog[role]?.[category]?.options[option];
  return info
    ? {
        label: info.display_name,
        description: info.description,
        warning: info.warning,
        offered: true,
      }
    : { label: option, offered: false };
}

/** One changed value: what it is, and its value before and after (empty if unset). */
export interface DescribedDifference {
  label: string;
  before: CatalogValue | null;
  after: CatalogValue | null;
}

/** A difference reported by the backend, in catalog terms. Tags are shown as they are. */
export function describeDifference(
  difference: PresetDifference,
  imageCatalog: ImageCatalog,
  resourceCatalog: ResourceCatalog,
): DescribedDifference {
  const describe = (value: string | null | undefined): CatalogValue | null => {
    if (value == null) return null;
    if (difference.kind === "image_family") {
      return describeFamily(imageCatalog, value);
    }
    if (difference.kind === "image_tag" || !difference.spawn_role) {
      return { label: value, offered: true };
    }
    return describeOption(
      resourceCatalog,
      difference.spawn_role,
      difference.category ?? "",
      value,
    );
  };
  let label: string = workspaceSetupText.image;
  if (difference.kind === "image_tag") label = workspaceSetupText.imageTag;
  if (difference.kind === "resource_option" && difference.spawn_role) {
    const role = difference.spawn_role;
    label = `${spawnRoleLabels[role]}s · ${describeCategory(
      resourceCatalog,
      role,
      difference.category ?? "",
    )}`;
  }
  return {
    label,
    before: describe(difference.snapshot_value),
    after: describe(difference.current_value),
  };
}

/** The badge next to the setup's name; statuses without one show none. */
export const workspaceSetupBadges: Partial<
  Record<
    WorkspaceSetupStatus,
    { label: string; variant: "warning" | "default" | "error" }
  >
> = {
  older_version: { label: "Older version", variant: "default" },
  needs_attention: { label: "Needs attention", variant: "error" },
};

export const workspaceSetupText = {
  title: "Workspace setup",
  description:
    "What students and graders get when they start their server in this semester.",
  customName: "Custom setup",
  customDescription: "Not based on a standard setup.",
  needsAttention:
    "Students and graders can't start their servers until another setup is chosen.",
  chooseAnother: "Choose another setup",
  dialogDescription:
    "What students and graders get when they start their server: software and computing power.",
  saveError: "Could not save the workspace setup",
  advanced: "Advanced settings",
  backToPresets: "Back to standard setups",
  basedOn: "Based on",
  changed: "· changed",
  changesApply: "Changes apply to servers started after saving.",
  image: "Image",
  imageTag: "Image tag",
  notOffered: "no longer offered",
  currentDefault: "current default",
};

/**
 * Whether a new semester must pick a preset, as the backend decides it: only if the
 * catalog has presets, and the course has no semester yet or its latest semester (by
 * creation date, undated ones oldest) uses values the catalog no longer offers.
 */
export function presetRequirement(
  terms: TermSummaryResponse[],
  hasPresets: boolean,
): { required: boolean; latest: TermSummaryResponse | null } {
  const latest = terms.reduce<TermSummaryResponse | null>(
    (newest, term) =>
      newest === null || (term.created_at ?? "") > (newest.created_at ?? "")
        ? term
        : newest,
    null,
  );
  const stale = (latest?.unavailable ?? []).length > 0;
  return { required: hasPresets && (latest === null || stale), latest };
}

export const createSemesterText = {
  firstSemester:
    "Pick a workspace setup for the first semester of this course.",
  latestUnavailable: (termId: string) =>
    `The setup of ${termId} is no longer fully available:`,
  pickPreset: "Pick a workspace setup for the new semester.",
  copiesLatest: (termId: string) =>
    `Starts with the workspace setup of ${termId}, with the current version of ` +
    "its image. You can change it afterwards.",
};

/** The hint under a value that the provider's current preset sets differently. */
export function describeCurrentPresetValue(
  presetName: string,
  value: string,
): string {
  return `Current “${presetName}”: ${value}`;
}

function countDifferences(count: number): string {
  return count === 1 ? "1 difference" : `${count} differences`;
}

/** The hint on the preset card of a semester that uses an older version of it. */
export function describeOlderVersionCard(differenceCount: number): string {
  return (
    `This semester uses an older version (${countDifferences(differenceCount)}). ` +
    "Pick it to use the current version."
  );
}

/** The note for a semester whose preset has changed since it was picked. */
export function describeOlderVersion(
  presetName: string,
  differenceCount: number,
): string {
  return (
    `The “${presetName}” setup has changed since this semester picked it ` +
    `(${countDifferences(differenceCount)}). Nothing changes for this semester ` +
    "unless you change it."
  );
}
