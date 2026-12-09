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
import {
  describeOlderVersionCard,
  draftChanges,
  draftFromEnvironment,
  draftFromPreset,
  workspaceSetupBadges,
  workspaceSetupText,
  type SetupDraft,
} from "@domain/workspaceSetup";
import type {
  Environment,
  EnvironmentUpdate,
  ImageCatalog,
  WorkspacePreset,
} from "@api/types";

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

interface PresetCardsProps {
  presets: Record<string, WorkspacePreset>;
  imageCatalog: ImageCatalog | undefined;
  selected: string | null;
  /** The preset the semester uses an older version of, if any. */
  olderVersionOf: string | null | undefined;
  differenceCount: number;
  onSelect: (name: string) => void;
}

function PresetCards({
  presets,
  imageCatalog,
  selected,
  olderVersionOf,
  differenceCount,
  onSelect,
}: PresetCardsProps) {
  return (
    <div className="grid grid-cols-2 gap-4">
      {Object.entries(presets).map(([name, preset]) => {
        const isSelected = selected === name;
        const isOlder = olderVersionOf === name;
        const family = preset.image.family;
        const software = imageCatalog?.families[family]?.display_name ?? family;
        return (
          <button
            key={name}
            type="button"
            onClick={() => onSelect(name)}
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
                {describeOlderVersionCard(differenceCount)}
              </p>
            )}
          </button>
        );
      })}
    </div>
  );
}
