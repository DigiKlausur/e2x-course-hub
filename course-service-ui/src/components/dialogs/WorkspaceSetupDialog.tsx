import { useState } from "react";
import { Alert } from "@components/ui/Alert";
import { Badge } from "@components/ui/Badge";
import { Button } from "@components/ui/Button";
import { Modal } from "@components/ui/Modal";
import { PresetCards } from "@components/workspace/PresetCards";
import { WorkspaceEditor } from "@components/workspace/WorkspaceEditor";
import {
  useImageCatalog,
  useResourceCatalog,
  useWorkspacePresets,
} from "@hooks/catalog";
import { useUpdateTermEnvironment } from "@hooks/course";
import { getErrorMessage } from "@/lib/errorMessage";
import {
  draftChanges,
  draftFromEnvironment,
  workspaceSetupBadges,
  workspaceSetupText,
  type SetupDraft,
} from "@domain/workspaceSetup";
import type { Environment, EnvironmentUpdate } from "@api/types";

interface Props {
  courseId: string;
  termId: string;
  environment: Environment;
  onClose: () => void;
}

/**
 * Change the semester's workspace: pick a standard workspace from the cards, or edit
 * a custom one. A custom semester opens the editor; without standard workspaces in the
 * catalog, only the editor is shown. Values that differ from the semester's standard
 * workspace make it custom (decided by the backend).
 */
export function WorkspaceSetupDialog({
  courseId,
  termId,
  environment,
  onClose,
}: Props) {
  const { data: presets } = useWorkspacePresets();
  const { data: imageCatalog } = useImageCatalog();
  const { data: resourceCatalog } = useResourceCatalog();
  const updateEnvironment = useUpdateTermEnvironment(courseId, termId);

  const isCustom = environment.preset_name == null;
  const [view, setView] = useState<"cards" | "editor">(
    isCustom ? "editor" : "cards",
  );
  const [selected, setSelected] = useState<string | null>(
    environment.preset_name ?? null,
  );
  const [baseline] = useState<SetupDraft>(() =>
    draftFromEnvironment(environment),
  );
  const [draft, setDraft] = useState<SetupDraft>(baseline);

  const presetCatalog = presets?.catalog ?? {};
  const hasPresets = Object.keys(presetCatalog).length > 0;
  const showEditor =
    view === "editor" || (presets !== undefined && !hasPresets);

  let update: EnvironmentUpdate = {};
  if (showEditor) {
    update = draftChanges(draft, baseline);
  } else if (selected && selected !== environment.preset_name) {
    update = { preset_name: selected };
  }
  const hasChanges = Object.keys(update).length > 0;

  const handleSave = () => {
    updateEnvironment.mutate(update, { onSuccess: onClose });
  };

  const badge = isCustom ? workspaceSetupBadges[environment.status] : undefined;

  return (
    <Modal
      open
      wide
      onClose={onClose}
      title={workspaceSetupText.title}
      description={workspaceSetupText.dialogDescription}
      footer={
        <>
          {showEditor && hasPresets && (
            <button
              type="button"
              onClick={() => setView("cards")}
              className="mr-auto text-sm font-semibold text-hbrs-dark-blue underline"
            >
              {workspaceSetupText.useStandard}
            </button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleSave}
            disabled={!hasChanges || updateEnvironment.isPending}
          >
            Save Changes
          </Button>
        </>
      }
    >
      {updateEnvironment.error && (
        <Alert className="mb-4" title={workspaceSetupText.saveError}>
          {getErrorMessage(updateEnvironment.error)}
        </Alert>
      )}

      {showEditor ? (
        imageCatalog &&
        resourceCatalog && (
          <>
            <p className="flex items-center gap-2 text-sm font-semibold text-gray-900 mb-4">
              {workspaceSetupText.customName}
              {badge && <Badge variant={badge.variant}>{badge.label}</Badge>}
            </p>
            <WorkspaceEditor
              draft={draft}
              baseline={baseline}
              imageCatalog={imageCatalog.catalog}
              resourceCatalog={resourceCatalog.catalog}
              onChange={setDraft}
            />
          </>
        )
      ) : (
        <>
          <p className="text-sm text-gray-600 mb-4">
            {workspaceSetupText.copyNote}
          </p>
          <PresetCards
            presets={presetCatalog}
            imageCatalog={imageCatalog?.catalog}
            resourceCatalog={resourceCatalog?.catalog}
            selected={selected}
            onSelect={setSelected}
            onSelectCustom={() => setView("editor")}
          />
        </>
      )}
    </Modal>
  );
}
