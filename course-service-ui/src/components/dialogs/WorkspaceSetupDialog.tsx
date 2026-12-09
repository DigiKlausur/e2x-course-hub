import { useState } from "react";
import { Alert } from "@components/ui/Alert";
import { Button } from "@components/ui/Button";
import { Modal } from "@components/ui/Modal";
import { useImageCatalog, useWorkspacePresets } from "@hooks/catalog";
import { useUpdateTermEnvironment } from "@hooks/course";
import { getErrorMessage } from "@/lib/errorMessage";
import {
  describeOlderVersionCard,
  workspaceSetupText,
} from "@domain/workspaceSetup";
import type { Environment } from "@api/types";

interface Props {
  courseId: string;
  termId: string;
  environment: Environment;
  onClose: () => void;
}

/** Pick the semester's workspace setup from the provider's presets. */
export function WorkspaceSetupDialog({
  courseId,
  termId,
  environment,
  onClose,
}: Props) {
  const { data: presets } = useWorkspacePresets();
  const { data: imageCatalog } = useImageCatalog();
  const updateEnvironment = useUpdateTermEnvironment(courseId, termId);

  const isOlderVersion = environment.status === "older_version";
  // On an older version nothing is selected: picking the card is the choice to update.
  const [selected, setSelected] = useState<string | null>(
    isOlderVersion ? null : (environment.preset_name ?? null),
  );

  const unchanged =
    selected === environment.preset_name && environment.status === "as_picked";

  const handleSave = () => {
    if (!selected) return;
    updateEnvironment.mutate({ preset_name: selected }, { onSuccess: onClose });
  };

  return (
    <Modal
      open
      wide
      onClose={onClose}
      title={workspaceSetupText.title}
      description={workspaceSetupText.dialogDescription}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleSave}
            disabled={!selected || unchanged || updateEnvironment.isPending}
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

      <div className="grid grid-cols-2 gap-4">
        {Object.entries(presets?.catalog ?? {}).map(([name, preset]) => {
          const isSelected = selected === name;
          const isOlder = isOlderVersion && environment.preset_name === name;
          const family = preset.image.family;
          const software =
            imageCatalog?.catalog.families[family]?.display_name ?? family;
          return (
            <button
              key={name}
              type="button"
              onClick={() => setSelected(name)}
              aria-pressed={isSelected}
              className={`text-left rounded-xl border-2 p-5 transition-colors ${
                isSelected
                  ? "border-hbrs-dark-blue bg-hbrs-light-blue/30"
                  : isOlder
                    ? "border-dashed border-sky-400 bg-white"
                    : "border-gray-200 bg-white hover:border-gray-300"
              }`}
            >
              <div className="font-semibold text-gray-900">
                {preset.display_name}
              </div>
              <div className="text-sm text-gray-500 mt-1">
                {preset.description}
              </div>
              <div className="text-sm text-gray-700 mt-3 pt-3 border-t border-gray-200">
                Software: {software}
              </div>
              {isOlder && (
                <p className="mt-3 rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-900">
                  {describeOlderVersionCard(
                    environment.preset_differences.length,
                  )}
                </p>
              )}
            </button>
          );
        })}
      </div>
    </Modal>
  );
}
