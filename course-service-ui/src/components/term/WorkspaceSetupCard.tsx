import { Alert } from "@components/ui/Alert";
import { Badge } from "@components/ui/Badge";
import { Button } from "@components/ui/Button";
import { Card, CardTitle } from "@components/ui/Card";
import { describeUnavailable } from "@domain/unavailable";
import {
  describeOlderVersion,
  workspaceName,
  workspacePurpose,
  workspaceSetupBadges,
  workspaceSetupText,
} from "@domain/workspaceSetup";
import type { Environment } from "@api/types";

interface Props {
  environment: Environment;
  /** Shows the Change button and the update and change links when true. */
  canChange: boolean;
  onChange: () => void;
  onShowDetails: () => void;
  onReviewUpdate: () => void;
}

/** The semester's workspace by purpose: its name, status, and details on request. */
export function WorkspaceSetupCard({
  environment,
  canChange,
  onChange,
  onShowDetails,
  onReviewUpdate,
}: Props) {
  const { status, preset_differences, unavailable = [] } = environment;
  const badge = workspaceSetupBadges[status];
  // Details and changes need the catalog.
  const catalogReadable = status !== "catalog_unavailable";

  return (
    <Card>
      <CardTitle>{workspaceSetupText.title}</CardTitle>
      <p className="text-sm text-gray-500 mb-6">
        {workspaceSetupText.description}
      </p>

      <div className="rounded-xl border border-gray-200 p-5">
        <div className="flex items-center gap-3">
          <span className="text-lg font-semibold text-gray-900">
            {workspaceName(environment)}
          </span>
          {badge && <Badge variant={badge.variant}>{badge.label}</Badge>}
          {canChange && catalogReadable && (
            <Button variant="secondary" className="ml-auto" onClick={onChange}>
              Change
            </Button>
          )}
        </div>
        <p className="text-sm text-gray-500 mt-2">
          {workspacePurpose(environment)}
        </p>
        {catalogReadable ? (
          <button
            type="button"
            onClick={onShowDetails}
            className="mt-2 text-sm font-semibold text-hbrs-dark-blue underline"
          >
            {workspaceSetupText.details}
          </button>
        ) : (
          <Alert variant="info" className="mt-4">
            {workspaceSetupText.catalogUnavailable}
          </Alert>
        )}

        {status === "older_version" && (
          <Alert variant="info" className="mt-4">
            {describeOlderVersion(preset_differences.length)}
            {canChange && (
              <button
                type="button"
                onClick={onReviewUpdate}
                className="ml-1 font-semibold underline"
              >
                {workspaceSetupText.reviewUpdate}
              </button>
            )}
          </Alert>
        )}

        {status === "no_longer_offered" && (
          <Alert variant="warning" className="mt-4">
            {workspaceSetupText.noLongerOffered}
            {canChange && (
              <button
                type="button"
                onClick={onChange}
                className="ml-1 font-semibold underline"
              >
                {workspaceSetupText.chooseAnother}
              </button>
            )}
          </Alert>
        )}

        {status === "needs_attention" && (
          <Alert className="mt-4">
            <ul className="list-disc pl-5">
              {unavailable.map((item) => (
                <li key={`${item.kind}-${item.spawn_role}-${item.category}`}>
                  {describeUnavailable(item)}
                </li>
              ))}
            </ul>
            <p className="mt-1">{workspaceSetupText.needsAttention}</p>
            {canChange && (
              <button
                type="button"
                onClick={onChange}
                className="mt-2 font-semibold underline"
              >
                {workspaceSetupText.chooseAnother}
              </button>
            )}
          </Alert>
        )}
      </div>
    </Card>
  );
}
