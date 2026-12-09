import { spawnRoleLabels } from "@domain/roles";
import {
  describeCurrentPresetValue,
  workspaceSetupText,
  type SetupDraft,
} from "@domain/workspaceSetup";
import type {
  ImageCatalog,
  PresetDifference,
  ResourceCatalog,
  SpawnRole,
} from "@api/types";

const SPAWN_ROLES = Object.keys(spawnRoleLabels) as SpawnRole[];

interface Props {
  draft: SetupDraft;
  /** The values the dialog started from; a value differing from it is "changed". */
  baseline: SetupDraft;
  imageCatalog: ImageCatalog;
  resourceCatalog: ResourceCatalog;
  /** Values the provider's current preset sets differently, shown as hints. */
  currentPreset?: { name: string; differences: PresetDifference[] };
  onChange: (draft: SetupDraft) => void;
}

/** One dropdown per value of the workspace setup. */
export function WorkspaceAdvancedSettings({
  draft,
  baseline,
  imageCatalog,
  resourceCatalog,
  currentPreset,
  onChange,
}: Props) {
  const hint = (
    match: (difference: PresetDifference) => boolean,
    label: (value: string) => string,
  ) => {
    const difference = currentPreset?.differences.find(match);
    if (!currentPreset || !difference?.current_value) return undefined;
    return describeCurrentPresetValue(
      currentPreset.name,
      label(difference.current_value),
    );
  };
  const familyLabel = (name: string) =>
    imageCatalog.families[name]?.display_name ?? name;
  const tags = imageCatalog.families[draft.family]?.tags ?? {};

  return (
    <div className="flex flex-col gap-5">
      <section>
        <h3 className="text-sm font-semibold text-gray-900 mb-2">Image</h3>
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Image"
            value={draft.family}
            changed={draft.family !== baseline.family}
            options={Object.keys(imageCatalog.families).map((name) => [
              name,
              familyLabel(name),
            ])}
            hint={hint((d) => d.kind === "image_family", familyLabel)}
            onChange={(family) =>
              onChange({
                ...draft,
                family,
                tag: imageCatalog.families[family]?.default_tag ?? "",
              })
            }
          />
          <Field
            label="Tag"
            value={draft.tag}
            changed={draft.tag !== baseline.tag}
            options={Object.entries(tags).map(([tag, info]) => [
              tag,
              `${tag} (${info.status})`,
            ])}
            hint={hint(
              (d) => d.kind === "image_tag",
              (tag) => tag,
            )}
            onChange={(tag) => onChange({ ...draft, tag })}
          />
        </div>
      </section>

      {SPAWN_ROLES.map((role) => (
        <section key={role}>
          <h3 className="text-sm font-semibold text-gray-900 mb-2">
            {spawnRoleLabels[role]}s
          </h3>
          <div className="grid grid-cols-2 gap-3">
            {Object.entries(resourceCatalog[role] ?? {}).map(
              ([name, category]) => {
                const value = draft.resources[role]?.[name] ?? "";
                const optionLabel = (option: string) =>
                  category.options[option]?.display_name ?? option;
                return (
                  <Field
                    key={name}
                    label={category.display_name}
                    value={value}
                    changed={value !== baseline.resources[role]?.[name]}
                    options={Object.keys(category.options).map((option) => [
                      option,
                      optionLabel(option),
                    ])}
                    hint={hint(
                      (d) =>
                        d.kind === "resource_option" &&
                        d.spawn_role === role &&
                        d.category === name,
                      optionLabel,
                    )}
                    onChange={(option) =>
                      onChange({
                        ...draft,
                        resources: {
                          ...draft.resources,
                          [role]: { ...draft.resources[role], [name]: option },
                        },
                      })
                    }
                  />
                );
              },
            )}
          </div>
        </section>
      ))}

      <p className="text-xs text-gray-500">{workspaceSetupText.changesApply}</p>
    </div>
  );
}

interface FieldProps {
  label: string;
  value: string;
  /** [value, label] pairs. */
  options: [string, string][];
  changed: boolean;
  hint?: string;
  onChange: (value: string) => void;
}

function Field({ label, value, options, changed, hint, onChange }: FieldProps) {
  // A stored value the catalog no longer offers stays visible until it is changed.
  const known = options.some(([option]) => option === value);
  return (
    <label className="block">
      <span className="block text-xs text-gray-600 mb-1">
        {label}
        {changed && (
          <span className="ml-1 font-semibold text-amber-700">
            {workspaceSetupText.changed}
          </span>
        )}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-hbrs-dark-blue ${
          changed ? "border-amber-400" : "border-gray-200"
        }`}
      >
        {!known && (
          <option value={value} disabled>
            {value} (no longer offered)
          </option>
        )}
        {options.map(([option, optionLabel]) => (
          <option key={option} value={option}>
            {optionLabel}
          </option>
        ))}
      </select>
      {hint && <span className="block mt-1 text-xs text-sky-800">{hint}</span>}
    </label>
  );
}
