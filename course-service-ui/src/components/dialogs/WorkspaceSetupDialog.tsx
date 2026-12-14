import { useState, type ReactNode } from "react";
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
  const [view, setView] = useState<"cards" | "details" | "editor">(
    isCustom ? "editor" : "cards",
  );
  /** The standard workspace whose details are shown. */
  const [detailsOf, setDetailsOf] = useState<string | null>(null);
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
  const detailsPreset =
    view === "details" && detailsOf ? presetCatalog[detailsOf] : undefined;
  const detailsDraft =
    detailsPreset && imageCatalog && resourceCatalog
      ? draftFromPreset(
          detailsPreset,
          imageCatalog.catalog,
          resourceCatalog.catalog,
        )
      : undefined;

  const showDetails = (name: string) => {
    setDetailsOf(name);
    setView("details");
  };
  const customize = (from: SetupDraft) => {
    setDraft(from);
    setView("editor");
  };

  // In the details view, the workspace shown is the one to use.
  const chosen = detailsPreset ? detailsOf : selected;
  let update: EnvironmentUpdate = {};
  if (showEditor) {
    update = draftChanges(draft, baseline);
  } else if (chosen && chosen !== environment.preset_name) {
    update = { preset_name: chosen };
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
          <div className="mr-auto flex gap-4">
            {detailsPreset && (
              <>
                <FooterLink onClick={() => setView("cards")}>
                  {workspaceSetupText.back}
                </FooterLink>
                {detailsDraft && (
                  <FooterLink onClick={() => customize(detailsDraft)}>
                    {workspaceSetupText.customize}
                  </FooterLink>
                )}
              </>
            )}
            {showEditor && hasPresets && (
              <FooterLink onClick={() => setView("cards")}>
                {workspaceSetupText.useStandard}
              </FooterLink>
            )}
          </div>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleSave}
            disabled={!hasChanges || updateEnvironment.isPending}
          >
            {detailsPreset ? workspaceSetupText.useThis : "Save Changes"}
          </Button>
        </>
      }
    >
      {updateEnvironment.error && (
        <Alert className="mb-4" title={workspaceSetupText.saveError}>
          {getErrorMessage(updateEnvironment.error)}
        </Alert>
      )}

      {detailsPreset ? (
        detailsDraft &&
        imageCatalog &&
        resourceCatalog && (
          <>
            <p className="text-sm font-semibold text-gray-900">
              {detailsPreset.display_name}
            </p>
            <p className="text-sm text-gray-500 mb-4">
              {detailsPreset.description}
            </p>
            <WorkspaceEditor
              draft={detailsDraft}
              imageCatalog={imageCatalog.catalog}
              resourceCatalog={resourceCatalog.catalog}
            />
          </>
        )
      ) : showEditor ? (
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
            selected={selected}
            onSelect={setSelected}
            onShowDetails={showDetails}
            onSelectCustom={() => customize(baseline)}
          />
        </>
      )}
    </Modal>
  );
}

/** A small text button on the left of the footer, for moving between views. */
function FooterLink({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-sm font-semibold text-hbrs-dark-blue underline"
    >
      {children}
    </button>
  );
}
