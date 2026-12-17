import { Button } from "@components/ui/Button";
import { Modal } from "@components/ui/Modal";
import { WorkspaceEditor } from "@components/workspace/WorkspaceEditor";
import { useImageCatalog, useResourceCatalog } from "@hooks/catalog";
import {
  draftFromEnvironment,
  workspaceName,
  workspacePurpose,
  workspaceSetupText,
} from "@domain/workspaceSetup";
import type { Environment } from "@api/types";

interface Props {
  environment: Environment;
  onClose: () => void;
}

/** The semester's workspace values, read-only, in the editor's layout. */
export function WorkspaceDetailsDialog({ environment, onClose }: Props) {
  const { data: imageCatalog } = useImageCatalog();
  const { data: resourceCatalog } = useResourceCatalog();

  return (
    <Modal
      open
      wide
      onClose={onClose}
      title={workspaceName(environment)}
      description={workspacePurpose(environment)}
      footer={
        <Button variant="secondary" onClick={onClose}>
          {workspaceSetupText.close}
        </Button>
      }
    >
      {imageCatalog && resourceCatalog && (
        <WorkspaceEditor
          draft={draftFromEnvironment(environment)}
          imageCatalog={imageCatalog.catalog}
          resourceCatalog={resourceCatalog.catalog}
        />
      )}
    </Modal>
  );
}
