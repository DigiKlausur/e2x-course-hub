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
    ? { label: info.display_name, description: info.description, offered: true }
    : { label: family, offered: false };
}

/** A tag of the family; its status and message are its description. */
export function describeTag(
  imageCatalog: ImageCatalog,
  family: string,
  tag: string,
): CatalogValue {
  const info = imageCatalog.families[family]?.tags[tag];
  if (!info) return { label: tag, offered: false };
  const description = [info.status, info.message].filter(Boolean).join(" · ");
  return { label: tag, description, offered: true };
}

/** A value of a custom workspace that can be edited. */
export type EditTarget =
  | { kind: "image_family" }
  | { kind: "image_tag" }
  | { kind: "resource_option"; role: SpawnRole; category: string };

/** One choice in the list for an edited value. */
export interface PickerOption {
  value: string;
  label: string;
  description?: string;
  warning?: string | null;
  isDefault: boolean;
}

/** What is chosen for `target`: a title, what it is for, the choices and the current one. */
export interface Picker {
  title: string;
  description?: string;
  options: PickerOption[];
  selected: string;
}

export function pickerFor(
  target: EditTarget,
  values: SetupDraft,
  imageCatalog: ImageCatalog,
  resourceCatalog: ResourceCatalog,
): Picker {
  if (target.kind === "image_family") {
    return {
      title: workspaceSetupText.image,
      options: Object.entries(imageCatalog.families).map(([name, family]) => ({
        value: name,
        label: family.display_name,
        description: family.description,
        isDefault: name === imageCatalog.default_family,
      })),
      selected: values.family,
    };
  }
  if (target.kind === "image_tag") {
    const family = imageCatalog.families[values.family];
    return {
      title: workspaceSetupText.imageTag,
      options: Object.keys(family?.tags ?? {}).map((tag) => ({
        value: tag,
        label: tag,
        description: describeTag(imageCatalog, values.family, tag).description,
        isDefault: tag === family?.default_tag,
      })),
      selected: values.tag,
    };
  }
  const { role, category } = target;
  const info = resourceCatalog[role]?.[category];
  return {
    title: `${spawnRoleLabels[role]}s · ${info?.display_name ?? category}`,
    description: info?.description,
    options: Object.entries(info?.options ?? {}).map(([name, option]) => ({
      value: name,
      label: option.display_name,
      description: option.description,
      warning: option.warning,
      isDefault: name === info?.default_option,
    })),
    selected: values.resources[role]?.[category] ?? "",
  };
}

/** The values with `value` chosen for `target`; a new image family gets its default tag. */
export function chooseValue(
  values: SetupDraft,
  target: EditTarget,
  value: string,
  imageCatalog: ImageCatalog,
): SetupDraft {
  if (target.kind === "image_family") {
    const tag = imageCatalog.families[value]?.default_tag ?? "";
    return { ...values, family: value, tag };
  }
  if (target.kind === "image_tag") return { ...values, tag: value };
  const { role, category } = target;
  return {
    ...values,
    resources: {
      ...values.resources,
      [role]: { ...values.resources[role], [category]: value },
    },
  };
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
  customName: "Custom workspace",
  customDescription: "Software and hardware chosen for this semester.",
  customCardDescription: "Choose the software and hardware yourself.",
  copyNote:
    "The semester gets a copy of the workspace's settings. Later changes to the " +
    "workspace only apply when you update.",
  useStandard: "Use a standard workspace",
  showDetails: "Show details",
  hideDetails: "Hide details",
  defaultOption: "default",
  needsAttention:
    "Students and graders can't start their servers until another setup is chosen.",
  chooseAnother: "Choose another setup",
  dialogDescription:
    "What students and graders get when they start their server: software and computing power.",
  saveError: "Could not save the workspace setup",
  changed: "· changed",
  changesApply: "Changes apply to servers started after saving.",
  image: "Image",
  imageTag: "Image version",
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

function countDifferences(count: number): string {
  return count === 1 ? "1 difference" : `${count} differences`;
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
