import { Alert } from "@components/ui/Alert";
import { Button } from "@components/ui/Button";
import { Modal } from "@components/ui/Modal";
import { WorkspaceChanges } from "@components/workspace/WorkspaceDetails";
import { useImageCatalog, useResourceCatalog } from "@hooks/catalog";
import { useUpdateTermEnvironment } from "@hooks/course";
import { getErrorMessage } from "@/lib/errorMessage";
import { workspaceName, workspaceSetupText } from "@domain/workspaceSetup";
import type { Environment } from "@api/types";

interface Props {
  courseId: string;
  termId: string;
  /** A semester whose standard workspace has a newer version. */
  environment: Environment;
  onClose: () => void;
}

/**
 * What updating the semester's standard workspace changes (old → new). Updating picks
 * the same workspace again, which applies its current version.
 */
export function WorkspaceUpdateDialog({
  courseId,
  termId,
  environment,
  onClose,
}: Props) {
  const { data: imageCatalog } = useImageCatalog();
  const { data: resourceCatalog } = useResourceCatalog();
  const updateEnvironment = useUpdateTermEnvironment(courseId, termId);
  const presetName = environment.preset_name;

  const handleUpdate = () => {
    if (!presetName) return;
    updateEnvironment.mutate(
      { preset_name: presetName },
      { onSuccess: onClose },
    );
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={workspaceSetupText.updateTitle(workspaceName(environment))}
      description={workspaceSetupText.updateDescription}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleUpdate}
            disabled={!presetName || updateEnvironment.isPending}
          >
            {workspaceSetupText.updateNow}
          </Button>
        </>
      }
    >
      {updateEnvironment.error && (
        <Alert className="mb-4" title={workspaceSetupText.updateError}>
          {getErrorMessage(updateEnvironment.error)}
        </Alert>
      )}
      {imageCatalog && resourceCatalog && (
        <WorkspaceChanges
          differences={environment.preset_differences}
          imageCatalog={imageCatalog.catalog}
          resourceCatalog={resourceCatalog.catalog}
        />
      )}
    </Modal>
  );
}
