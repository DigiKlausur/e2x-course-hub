import { useState } from "react";
import { WorkspaceDetails } from "@components/workspace/WorkspaceDetails";
import { draftFromPreset, workspaceSetupText } from "@domain/workspaceSetup";
import type {
  ImageCatalog,
  ResourceCatalog,
  WorkspacePreset,
} from "@api/types";

interface Props {
  presets: Record<string, WorkspacePreset>;
  imageCatalog: ImageCatalog | undefined;
  resourceCatalog: ResourceCatalog | undefined;
  selected: string | null;
  onSelect: (name: string) => void;
  /** Shows the Custom workspace card, which calls this when picked. */
  onSelectCustom?: () => void;
}

/** The standard workspaces as cards (name, purpose, details on request), plus Custom. */
export function PresetCards({
  presets,
  imageCatalog,
  resourceCatalog,
  selected,
  onSelect,
  onSelectCustom,
}: Props) {
  const [expanded, setExpanded] = useState<string | null>(null);

  return (
    <div className="grid grid-cols-2 gap-4">
      {Object.entries(presets).map(([name, preset]) => {
        const isSelected = selected === name;
        const isExpanded = expanded === name;
        return (
          <div
            key={name}
            className={`rounded-xl border-2 transition-colors ${
              isSelected
                ? "border-hbrs-dark-blue bg-hbrs-light-blue/30"
                : "border-gray-200 bg-white hover:border-gray-300"
            } ${isExpanded ? "col-span-2" : ""}`}
          >
            <button
              type="button"
              onClick={() => onSelect(name)}
              aria-pressed={isSelected}
              className="w-full text-left px-5 pt-5 pb-3"
            >
              <div className="font-semibold text-gray-900">
                {preset.display_name}
              </div>
              <div className="text-sm text-gray-500 mt-1">
                {preset.description}
              </div>
            </button>
            <div className="px-5 pb-4">
              <button
                type="button"
                onClick={() => setExpanded(isExpanded ? null : name)}
                aria-expanded={isExpanded}
                className="text-sm font-semibold text-hbrs-dark-blue underline"
              >
                {isExpanded
                  ? workspaceSetupText.hideDetails
                  : workspaceSetupText.showDetails}
              </button>
              {isExpanded && imageCatalog && resourceCatalog && (
                <div className="mt-3 pt-3 border-t border-gray-200">
                  <WorkspaceDetails
                    values={draftFromPreset(
                      preset,
                      imageCatalog,
                      resourceCatalog,
                    )}
                    imageCatalog={imageCatalog}
                    resourceCatalog={resourceCatalog}
                    tagIsCurrentDefault={!preset.image.tag}
                  />
                </div>
              )}
            </div>
          </div>
        );
      })}
      {onSelectCustom && (
        <button
          type="button"
          onClick={onSelectCustom}
          className="text-left rounded-xl border-2 border-dashed border-gray-300 bg-white p-5 hover:border-gray-400 transition-colors"
        >
          <div className="font-semibold text-gray-900">
            {workspaceSetupText.customName}
          </div>
          <div className="text-sm text-gray-500 mt-1">
            {workspaceSetupText.customCardDescription}
          </div>
        </button>
      )}
    </div>
  );
}
