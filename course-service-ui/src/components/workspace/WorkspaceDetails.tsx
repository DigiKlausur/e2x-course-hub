import type { ReactNode } from "react";
import { spawnRoleLabels, spawnRoles } from "@domain/roles";
import {
  describeCategory,
  describeDifference,
  describeFamily,
  describeOption,
  workspaceSetupText,
  type CatalogValue,
  type SetupDraft,
} from "@domain/workspaceSetup";
import type {
  ImageCatalog,
  PresetDifference,
  ResourceCatalog,
} from "@api/types";

interface DetailsProps {
  /** The workspace's values: a term's own, or a preset's. */
  values: SetupDraft;
  imageCatalog: ImageCatalog;
  resourceCatalog: ResourceCatalog;
  /** For a preset without a pinned tag: the tag is the family's current default. */
  tagIsCurrentDefault?: boolean;
}

/** What a workspace contains, read-only: the image and every category's option. */
export function WorkspaceDetails({
  values,
  imageCatalog,
  resourceCatalog,
  tagIsCurrentDefault = false,
}: DetailsProps) {
  const tag = tagIsCurrentDefault
    ? `${values.tag} (${workspaceSetupText.currentDefault})`
    : values.tag;
  return (
    <dl className="flex flex-col gap-4 text-sm">
      <Row label={workspaceSetupText.image}>
        <Value value={describeFamily(imageCatalog, values.family)} />
        {values.tag && <span className="text-gray-500"> · {tag}</span>}
      </Row>
      {spawnRoles.map((role) => (
        <div key={role}>
          <h4 className="font-semibold text-gray-900 mb-2">
            {spawnRoleLabels[role]}s
          </h4>
          <div className="flex flex-col gap-2">
            {Object.keys(resourceCatalog[role] ?? {}).map((category) => {
              const option = values.resources[role]?.[category];
              return (
                <Row
                  key={category}
                  label={describeCategory(resourceCatalog, role, category)}
                >
                  {option ? (
                    <Value
                      value={describeOption(
                        resourceCatalog,
                        role,
                        category,
                        option,
                      )}
                      withNotes
                    />
                  ) : (
                    "—"
                  )}
                </Row>
              );
            })}
          </div>
        </div>
      ))}
    </dl>
  );
}

interface ChangesProps {
  differences: PresetDifference[];
  imageCatalog: ImageCatalog;
  resourceCatalog: ResourceCatalog;
}

/** What changed, read-only: each changed value as old → new. */
export function WorkspaceChanges({
  differences,
  imageCatalog,
  resourceCatalog,
}: ChangesProps) {
  return (
    <dl className="flex flex-col gap-2 text-sm">
      {differences.map((difference, index) => {
        const { label, before, after } = describeDifference(
          difference,
          imageCatalog,
          resourceCatalog,
        );
        return (
          <Row key={index} label={label}>
            {before ? <Value value={before} /> : "—"}
            <span className="mx-2 text-gray-400" aria-label="changes to">
              →
            </span>
            {after ? <Value value={after} /> : "—"}
            {after?.warning && <Warning text={after.warning} />}
          </Row>
        );
      })}
    </dl>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[10rem_1fr] gap-3">
      <dt className="text-gray-600">{label}</dt>
      <dd className="text-gray-900">{children}</dd>
    </div>
  );
}

/** A value's label; with `withNotes`, also its description and warning. */
function Value({
  value,
  withNotes = false,
}: {
  value: CatalogValue;
  withNotes?: boolean;
}) {
  return (
    <>
      <span>{value.label}</span>
      {!value.offered && (
        <span className="ml-1 text-red-700">
          ({workspaceSetupText.notOffered})
        </span>
      )}
      {withNotes && value.description && (
        <span className="block text-gray-500">{value.description}</span>
      )}
      {withNotes && value.warning && <Warning text={value.warning} />}
    </>
  );
}

function Warning({ text }: { text: string }) {
  return <span className="block text-amber-700">⚠ {text}</span>;
}
