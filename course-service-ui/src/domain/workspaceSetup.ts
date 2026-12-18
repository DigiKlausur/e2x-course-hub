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
    tag: environment.image.tag,
    resources: environment.resource_selections,
  };
}

/** The workspace's name: the picked preset's, or "Custom workspace". */
export function workspaceName(environment: Environment): string {
  return environment.preset?.display_name ?? workspaceSetupText.customName;
}

/** What the workspace is for: the picked preset's purpose, or the custom one's. */
export function workspacePurpose(environment: Environment): string {
  return (
    environment.preset?.description ?? workspaceSetupText.customDescription
  );
}

/** The preset's values, with the category defaults for a stored snapshot's gaps. */
export function draftFromPreset(
  preset: WorkspacePreset,
  resourceCatalog: ResourceCatalog,
): SetupDraft {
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
    family: preset.image.family,
    tag: preset.image.tag,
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

/** The badge next to the workspace's name; statuses without one show none. */
export const workspaceSetupBadges: Partial<
  Record<
    WorkspaceSetupStatus,
    { label: string; variant: "warning" | "default" | "error" }
  >
> = {
  older_version: { label: "Update available", variant: "default" },
  no_longer_offered: { label: "No longer offered", variant: "warning" },
  needs_attention: { label: "Needs attention", variant: "error" },
};

export const workspaceSetupText = {
  title: "Workspace",
  description:
    "What students and graders get when they start their server in this semester.",
  customName: "Custom workspace",
  customDescription: "Software and hardware chosen for this semester.",
  customCardDescription: "Choose the software and hardware yourself.",
  copyNote:
    "The semester gets a copy of the workspace's settings. Later changes to the " +
    "workspace only apply when you update.",
  useStandard: "Use a standard workspace",
  details: "Details",
  back: "Back",
  customize: "Customize",
  useThis: "Use this workspace",
  defaultOption: "default",
  needsAttention:
    "Students and graders can't start their servers until another workspace is chosen.",
  chooseAnother: "Choose another workspace",
  catalogUnavailable:
    "The workspace catalog can't be read right now, so details and changes are " +
    "unavailable. Try again later or contact the administrators.",
  noLongerOffered:
    "This standard workspace is no longer offered. The semester keeps its settings, " +
    "so servers still start.",
  dialogDescription:
    "What students and graders get when they start their server: software and computing power.",
  saveError: "Could not save the workspace",
  changed: "· changed",
  changesApply: "Changes apply to servers started after saving.",
  image: "Image",
  imageTag: "Image version",
  notOffered: "no longer offered",
  close: "Close",
  reviewUpdate: "Review update",
  updateTitle: (name: string) => `Update “${name}”?`,
  updateDescription:
    "These settings change to the workspace's current version. Servers started " +
    "after updating use them.",
  updateNow: "Update to current version",
  updateError: "Could not update the workspace",
};

/**
 * Whether a new semester must pick a preset, as the backend decides it: only if the
 * catalog has presets, and the course has no semester yet or its latest semester (by
 * creation date, undated ones oldest) uses values or a standard workspace the catalog
 * no longer offers.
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
  const stale =
    (latest?.unavailable ?? []).length > 0 ||
    latest?.workspace_status === "no_longer_offered";
  return { required: hasPresets && (latest === null || stale), latest };
}

export const createSemesterText = {
  firstSemester: "Pick a workspace for the first semester of this course.",
  latestUnavailable: (termId: string) =>
    `The workspace of ${termId} is no longer fully available:`,
  latestNoLongerOffered: (termId: string) =>
    `The standard workspace of ${termId} is no longer offered.`,
  pickPreset: "Pick a workspace for the new semester.",
  catalogUnavailable:
    "The workspace catalog can't be read right now, so no semester can be created. " +
    "Try again later or contact the administrators.",
  customCard:
    "Starts with the default image and settings. Adjust them after creating.",
  copiesLatest: (termId: string) =>
    `Starts with a copy of the workspace of ${termId}. You can change it ` +
    "afterwards.",
};

function countChanges(count: number): string {
  return count === 1 ? "1 change" : `${count} changes`;
}

/** The note for a semester whose preset has changed since it was picked. */
export function describeOlderVersion(differenceCount: number): string {
  return (
    "A newer version of this workspace is available " +
    `(${countChanges(differenceCount)}). This semester keeps its version until ` +
    "you update."
  );
}
