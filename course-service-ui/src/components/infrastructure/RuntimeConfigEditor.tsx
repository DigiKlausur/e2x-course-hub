import { useState } from "react";
import { Alert } from "@components/ui/Alert";
import { Card, CardTitle } from "@components/ui/Card";
import { SelectionBox } from "@components/ui/SelectionBox";
import { ImageSelectionDialog } from "@components/dialogs/ImageSelectionDialog";
import { ResourceSelectionDialog } from "@components/dialogs/ResourceSelectionDialog";
import { spawnRoleLabels } from "@domain/roles";
import { describeUnavailable } from "@domain/unavailable";
import type {
  ImageCatalog,
  ImageSelection,
  ResourceCatalog,
  ResourceOption,
  ResourceSelections,
  SpawnRole,
  UnavailableSelection,
} from "@api/types";

type Dialog = "image" | { role: SpawnRole; category: string } | null;

const SPAWN_ROLES = Object.keys(spawnRoleLabels) as SpawnRole[];

interface Props {
  title: string;
  description?: string;
  imageSelection: ImageSelection | null | undefined;
  /** Every category of the catalog per role, as the backend resolves it. */
  resourceSelections: ResourceSelections | null | undefined;
  imageCatalog: ImageCatalog | undefined;
  resourceCatalog: ResourceCatalog | undefined;
  /** When false the configuration is shown read-only, with no way to open a dialog. */
  canEdit?: boolean;
  errorMessage?: string;
  /** Selections no longer in the catalog, listed in a warning under `unavailableTitle`. */
  unavailable?: UnavailableSelection[];
  unavailableTitle?: string;
  onImageConfirm: (selection: ImageSelection) => void;
  onResourceConfirm: (
    role: SpawnRole,
    category: string,
    option: string,
  ) => void;
}

export function RuntimeConfigEditor({
  title,
  description,
  imageSelection,
  resourceSelections,
  imageCatalog,
  resourceCatalog,
  canEdit = true,
  errorMessage,
  unavailable = [],
  unavailableTitle,
  onImageConfirm,
  onResourceConfirm,
}: Props) {
  const [openDialog, setOpenDialog] = useState<Dialog>(null);

  const imageFamily = imageSelection?.family
    ? imageCatalog?.families[imageSelection.family]
    : undefined;
  let imageName = imageFamily?.display_name ?? imageSelection?.family ?? "—";
  const tag = imageSelection?.tag ?? imageFamily?.default_tag;
  if (tag) {
    imageName += ` (${tag})`;
  }

  const resourceDescription = (option: ResourceOption | undefined) =>
    option?.metadata
      ? Object.entries(option.metadata)
          .map(([key, value]) => `${key}: ${value}`)
          .join(" · ")
      : undefined;

  const resourceRows = SPAWN_ROLES.flatMap((role) =>
    Object.entries(resourceSelections?.[role] ?? {}).map(
      ([categoryName, optionName]) => {
        const category = resourceCatalog?.[role][categoryName];
        return {
          role,
          categoryName,
          optionName,
          category,
          option: category?.options[optionName],
        };
      },
    ),
  );
  const openCategory =
    openDialog && openDialog !== "image"
      ? resourceRows.find(
          (row) =>
            row.role === openDialog.role &&
            row.categoryName === openDialog.category,
        )
      : undefined;

  return (
    <div>
      <Card>
        <CardTitle>{title}</CardTitle>
        {description && (
          <p className="text-sm text-gray-500 mb-6">{description}</p>
        )}

        {errorMessage && (
          <Alert className="mb-5" title="Could not save the change">
            {errorMessage}
          </Alert>
        )}

        {unavailable.length > 0 && (
          <Alert variant="warning" className="mb-5" title={unavailableTitle}>
            <ul className="list-disc pl-5">
              {unavailable.map((item) => (
                <li key={`${item.kind}-${item.spawn_role}-${item.category}`}>
                  {describeUnavailable(item)}
                </li>
              ))}
            </ul>
            {canEdit && <p className="mt-1">Choose a new one below.</p>}
          </Alert>
        )}

        {!canEdit && (
          <Alert variant="info" className="mb-5">
            You do not have permission to change this configuration.
          </Alert>
        )}

        <SelectionBox
          label="Notebook Image"
          title={imageName}
          description={imageFamily?.description}
          onChangeClick={() => setOpenDialog("image")}
          canChange={canEdit}
        />

        {resourceRows.map(
          ({ role, categoryName, optionName, category, option }) => (
            <SelectionBox
              key={`${role}-${categoryName}`}
              label={`${spawnRoleLabels[role]} ${category?.display_name ?? categoryName}`}
              title={option?.display_name ?? optionName}
              description={resourceDescription(option)}
              onChangeClick={() =>
                setOpenDialog({ role, category: categoryName })
              }
              infoContent={option?.warning}
              canChange={canEdit}
            />
          ),
        )}
      </Card>

      {imageCatalog && (
        <ImageSelectionDialog
          open={openDialog === "image"}
          onClose={() => setOpenDialog(null)}
          imageSelection={imageSelection ?? null}
          imageCatalog={imageCatalog}
          onConfirm={(sel) => {
            onImageConfirm(sel);
            setOpenDialog(null);
          }}
        />
      )}

      {openCategory?.category && (
        <ResourceSelectionDialog
          open={true}
          onClose={() => setOpenDialog(null)}
          role={openCategory.role}
          category={openCategory.category}
          initialOption={openCategory.optionName}
          onConfirm={(option) => {
            onResourceConfirm(
              openCategory.role,
              openCategory.categoryName,
              option,
            );
            setOpenDialog(null);
          }}
        />
      )}
    </div>
  );
}
