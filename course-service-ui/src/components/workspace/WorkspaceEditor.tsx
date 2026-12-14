import {
  RichSelect,
  RichSelectReadOnly,
  type RichSelectOption,
} from "@components/ui/RichSelect";
import { spawnRoleLabels, spawnRoles } from "@domain/roles";
import {
  chooseValue,
  pickerFor,
  workspaceSetupText,
  type EditTarget,
  type Picker,
  type SetupDraft,
} from "@domain/workspaceSetup";
import type { ImageCatalog, ResourceCatalog } from "@api/types";

interface Props {
  draft: SetupDraft;
  /** The values editing started from; a value differing from it is "changed". */
  baseline?: SetupDraft;
  imageCatalog: ImageCatalog;
  resourceCatalog: ResourceCatalog;
  /** Without it, the values are shown read-only in the same layout. */
  onChange?: (draft: SetupDraft) => void;
}

/** The editor of a custom workspace: one rich dropdown per value. */
export function WorkspaceEditor({
  draft,
  baseline = draft,
  imageCatalog,
  resourceCatalog,
  onChange,
}: Props) {
  const field = (
    target: EditTarget,
    label: string,
    changed: boolean,
    key: string,
  ) => {
    const picker = pickerFor(target, draft, imageCatalog, resourceCatalog);
    return (
      <Field
        key={key}
        label={label}
        changed={changed}
        picker={picker}
        onChoose={
          onChange &&
          ((value) => onChange(chooseValue(draft, target, value, imageCatalog)))
        }
      />
    );
  };

  return (
    <div className="flex flex-col gap-5">
      <section>
        <h3 className="text-sm font-semibold text-gray-900 mb-2">
          {workspaceSetupText.image}
        </h3>
        <div className="grid grid-cols-2 gap-3">
          {field(
            { kind: "image_family" },
            workspaceSetupText.image,
            draft.family !== baseline.family,
            "family",
          )}
          {field(
            { kind: "image_tag" },
            workspaceSetupText.imageTag,
            draft.tag !== baseline.tag,
            "tag",
          )}
        </div>
      </section>

      {spawnRoles.map((role) => (
        <section key={role}>
          <h3 className="text-sm font-semibold text-gray-900 mb-2">
            {spawnRoleLabels[role]}s
          </h3>
          <div className="grid grid-cols-2 gap-3">
            {Object.entries(resourceCatalog[role] ?? {}).map(
              ([category, info]) =>
                field(
                  { kind: "resource_option", role, category },
                  info.display_name,
                  draft.resources[role]?.[category] !==
                    baseline.resources[role]?.[category],
                  category,
                ),
            )}
          </div>
        </section>
      ))}

      {onChange && (
        <p className="text-xs text-gray-500">
          {workspaceSetupText.changesApply}
        </p>
      )}
    </div>
  );
}

interface FieldProps {
  label: string;
  changed: boolean;
  picker: Picker;
  /** Without it, the field is read-only. */
  onChoose?: (value: string) => void;
}

function Field({ label, changed, picker, onChoose }: FieldProps) {
  const options: RichSelectOption[] = picker.options.map((option) => ({
    value: option.value,
    label: option.label,
    hint: option.isDefault ? workspaceSetupText.defaultOption : undefined,
    description: option.description,
    warning: option.warning,
  }));
  return (
    <div>
      <span className="block text-xs text-gray-600">
        {label}
        {changed && (
          <span className="ml-1 font-semibold text-amber-700">
            {workspaceSetupText.changed}
          </span>
        )}
      </span>
      {picker.description && (
        <span className="block text-xs text-gray-500">
          {picker.description}
        </span>
      )}
      <div className="mt-1">
        {onChoose ? (
          <RichSelect
            value={picker.selected}
            options={options}
            onChange={onChoose}
            label={label}
            unknownSuffix={workspaceSetupText.notOffered}
            highlighted={changed}
          />
        ) : (
          <RichSelectReadOnly
            value={picker.selected}
            options={options}
            label={label}
            unknownSuffix={workspaceSetupText.notOffered}
          />
        )}
      </div>
    </div>
  );
}
