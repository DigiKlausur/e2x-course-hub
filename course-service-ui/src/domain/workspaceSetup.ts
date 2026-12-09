import type {
  Environment,
  EnvironmentUpdate,
  ImageCatalog,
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

/** The badge next to the setup's name; statuses without one show none. */
export const workspaceSetupBadges: Partial<
  Record<
    WorkspaceSetupStatus,
    { label: string; variant: "warning" | "default" | "error" }
  >
> = {
  customized: { label: "Customized", variant: "warning" },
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
