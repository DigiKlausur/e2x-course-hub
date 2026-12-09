import { Alert } from "@components/ui/Alert";
import { Badge } from "@components/ui/Badge";
import { Button } from "@components/ui/Button";
import { Card, CardTitle } from "@components/ui/Card";
import { describeUnavailable } from "@domain/unavailable";
import {
  describeOlderVersion,
  workspaceSetupBadges,
  workspaceSetupText,
} from "@domain/workspaceSetup";
import type { Environment, ImageCatalog } from "@api/types";

interface Props {
  environment: Environment;
  imageCatalog: ImageCatalog | undefined;
  /** Shows the Change button and link when the user may change the setup. */
  canChange: boolean;
  onChange: () => void;
}

/** The semester's workspace setup by purpose: the preset, its status and the software. */
export function WorkspaceSetupCard({
  environment,
  imageCatalog,
  canChange,
  onChange,
}: Props) {
  const { preset, status, preset_differences, unavailable = [] } = environment;
  const name = preset?.display_name ?? workspaceSetupText.customName;
  const purpose = preset?.description ?? workspaceSetupText.customDescription;
  const family = environment.image.family;
  const software = imageCatalog?.families[family]?.display_name ?? family;
  const badge = workspaceSetupBadges[status];

  return (
    <Card>
      <CardTitle>{workspaceSetupText.title}</CardTitle>
      <p className="text-sm text-gray-500 mb-6">
        {workspaceSetupText.description}
      </p>

      <div className="rounded-xl border border-gray-200 p-5">
        <div className="flex items-center gap-3">
          <span className="text-lg font-semibold text-gray-900">{name}</span>
          {badge && <Badge variant={badge.variant}>{badge.label}</Badge>}
          {canChange && (
            <Button variant="secondary" className="ml-auto" onClick={onChange}>
              Change
            </Button>
          )}
        </div>
        <p className="text-sm text-gray-500 mt-2">{purpose}</p>
        <p className="text-sm text-gray-900 mt-1">Software: {software}</p>

        {status === "older_version" && (
          <Alert variant="info" className="mt-4">
            {describeOlderVersion(name, preset_differences.length)}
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
