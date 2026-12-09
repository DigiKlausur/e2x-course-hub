import { useState } from "react";
import { Alert } from "@components/ui/Alert";
import { Badge } from "@components/ui/Badge";
import { Button } from "@components/ui/Button";
import { Modal } from "@components/ui/Modal";
import { WorkspaceAdvancedSettings } from "@components/dialogs/WorkspaceAdvancedSettings";
import {
  useImageCatalog,
  useResourceCatalog,
  useWorkspacePresets,
} from "@hooks/catalog";
import { useUpdateTermEnvironment } from "@hooks/course";
import { getErrorMessage } from "@/lib/errorMessage";
import { PresetCards } from "@components/workspace/PresetCards";
import {
  draftChanges,
  draftFromEnvironment,
  draftFromPreset,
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
 * Change the semester's workspace setup: pick a preset, or change single values in
 * the advanced view. Without presets in the catalog, only the advanced view is shown.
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

  const isOlderVersion = environment.status === "older_version";
  // On an older version nothing is selected: picking the card is the choice to update.
  const initialSelection = isOlderVersion
    ? null
    : (environment.preset_name ?? null);
  const [selected, setSelected] = useState<string | null>(initialSelection);
  const [advanced, setAdvanced] = useState(false);
  // The preset the advanced view starts from; empty when it starts from the saved setup.
  const [basedOn, setBasedOn] = useState<string | null>(null);
  const [baseline, setBaseline] = useState<SetupDraft>(() =>
    draftFromEnvironment(environment),
  );
  const [draft, setDraft] = useState<SetupDraft>(baseline);

  const presetCatalog = presets?.catalog ?? {};
  const hasPresets = Object.keys(presetCatalog).length > 0;
  const showAdvanced = advanced || (presets !== undefined && !hasPresets);

  const openAdvanced = () => {
    const picked = selected !== initialSelection ? selected : null;
    const start =
      picked && imageCatalog && resourceCatalog
        ? draftFromPreset(
            presetCatalog[picked],
            imageCatalog.catalog,
            resourceCatalog.catalog,
          )
        : draftFromEnvironment(environment);
    setBasedOn(picked);
    setBaseline(start);
    setDraft(start);
    setAdvanced(true);
  };

  // Picking the preset an as-picked semester already uses changes nothing.
  const alreadyAsPicked =
    selected === environment.preset_name && environment.status === "as_picked";
  let update: EnvironmentUpdate = {};
  if (showAdvanced) {
    update = {
      ...(basedOn ? { preset_name: basedOn } : {}),
      ...draftChanges(draft, baseline),
    };
  } else if (selected && !alreadyAsPicked) {
    update = { preset_name: selected };
  }
  const hasChanges = Object.keys(update).length > 0;

  const handleSave = () => {
    updateEnvironment.mutate(update, { onSuccess: onClose });
  };

  const basedOnName = basedOn
    ? presetCatalog[basedOn]?.display_name
    : (environment.preset?.display_name ?? workspaceSetupText.customName);
  const badge = basedOn ? undefined : workspaceSetupBadges[environment.status];

  return (
    <Modal
      open
      wide
      onClose={onClose}
      title={workspaceSetupText.title}
      description={
        showAdvanced ? undefined : workspaceSetupText.dialogDescription
      }
      footer={
        <>
          {hasPresets && (
            <button
              type="button"
              onClick={showAdvanced ? () => setAdvanced(false) : openAdvanced}
              className="mr-auto text-sm font-semibold text-hbrs-dark-blue underline"
            >
              {showAdvanced
                ? workspaceSetupText.backToPresets
                : workspaceSetupText.advanced}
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

      {showAdvanced ? (
        imageCatalog &&
        resourceCatalog && (
          <>
            <p className="flex items-center gap-2 text-sm text-gray-600 mb-4">
              {workspaceSetupText.basedOn}
              <span className="font-semibold text-gray-900">{basedOnName}</span>
              {badge && <Badge variant={badge.variant}>{badge.label}</Badge>}
            </p>
            <WorkspaceAdvancedSettings
              draft={draft}
              baseline={baseline}
              imageCatalog={imageCatalog.catalog}
              resourceCatalog={resourceCatalog.catalog}
              currentPreset={
                !basedOn && environment.preset_name
                  ? {
                      name: basedOnName ?? environment.preset_name,
                      differences: environment.preset_differences,
                    }
                  : undefined
              }
              onChange={setDraft}
            />
          </>
        )
      ) : (
        <PresetCards
          presets={presetCatalog}
          imageCatalog={imageCatalog?.catalog}
          selected={selected}
          olderVersionOf={isOlderVersion ? environment.preset_name : null}
          differenceCount={environment.preset_differences.length}
          onSelect={setSelected}
        />
      )}
    </Modal>
  );
}
