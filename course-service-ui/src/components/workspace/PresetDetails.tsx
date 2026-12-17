import { WorkspaceEditor } from "@components/workspace/WorkspaceEditor";
import { useImageCatalog, useResourceCatalog } from "@hooks/catalog";
import { draftFromPreset } from "@domain/workspaceSetup";
import type { WorkspacePreset } from "@api/types";

/** A standard workspace's name and purpose over its settings, read-only. */
export function PresetDetails({ preset }: { preset: WorkspacePreset }) {
  const { data: imageCatalog } = useImageCatalog();
  const { data: resourceCatalog } = useResourceCatalog();
  if (!imageCatalog || !resourceCatalog) return null;

  return (
    <>
      <p className="text-sm font-semibold text-gray-900">
        {preset.display_name}
      </p>
      <p className="text-sm text-gray-500 mb-4">{preset.description}</p>
      <WorkspaceEditor
        draft={draftFromPreset(preset, resourceCatalog.catalog)}
        imageCatalog={imageCatalog.catalog}
        resourceCatalog={resourceCatalog.catalog}
      />
    </>
  );
}
