import type { UnavailableSelection } from "@api/types";
import { spawnRoleLabels } from "@domain/roles";

/** A sentence saying which selection is no longer in the catalog. */
export function describeUnavailable({
  kind,
  name,
  spawn_role,
  category,
}: UnavailableSelection): string {
  const role = spawn_role ? spawnRoleLabels[spawn_role] : "";
  switch (kind) {
    case "image_family":
      return `Notebook image '${name}' is no longer available.`;
    case "image_tag":
      return `Notebook image version '${name}' is no longer available.`;
    case "resource_option":
      return `${role} ${category} option '${name}' is no longer available.`;
  }
}
