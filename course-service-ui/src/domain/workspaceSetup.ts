import type { WorkspaceSetupStatus } from "@api/types";

/** The badge next to the setup's name; statuses without one show none. */
export const workspaceSetupBadges: Partial<
  Record<
    WorkspaceSetupStatus,
    { label: string; variant: "warning" | "default" | "error" }
  >
> = {
  customized: { label: "Customized", variant: "warning" },
  older_version: { label: "Older version", variant: "default" },
  needs_attention: { label: "Needs attention", variant: "error" },
};

export const workspaceSetupText = {
  title: "Workspace setup",
  description:
    "What students and graders get when they start their server in this semester.",
  customName: "Custom setup",
  customDescription: "Not based on a standard setup.",
  needsAttention:
    "Students and graders can't start their servers until another setup is chosen.",
};

/** The note for a semester whose preset has changed since it was picked. */
export function describeOlderVersion(
  presetName: string,
  differenceCount: number,
): string {
  const differences =
    differenceCount === 1 ? "1 difference" : `${differenceCount} differences`;
  return (
    `The “${presetName}” setup has changed since this semester picked it ` +
    `(${differences}). Nothing changes for this semester unless you change it.`
  );
}
