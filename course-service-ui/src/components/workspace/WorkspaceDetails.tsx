import type { ReactNode } from "react";
import {
  describeDifference,
  workspaceSetupText,
  type CatalogValue,
} from "@domain/workspaceSetup";
import type {
  ImageCatalog,
  PresetDifference,
  ResourceCatalog,
} from "@api/types";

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

/** A value's label, marked if the catalog no longer offers it. */
function Value({ value }: { value: CatalogValue }) {
  return (
    <>
      <span>{value.label}</span>
      {!value.offered && (
        <span className="ml-1 text-red-700">
          ({workspaceSetupText.notOffered})
        </span>
      )}
    </>
  );
}

function Warning({ text }: { text: string }) {
  return <span className="block text-amber-700">⚠ {text}</span>;
}
