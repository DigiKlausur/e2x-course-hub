import { workspaceSetupText } from "@domain/workspaceSetup";
import type { WorkspacePreset } from "@api/types";

interface Props {
  presets: Record<string, WorkspacePreset>;
  selected: string | null;
  onSelect: (name: string) => void;
  /** Shows a Details button on each card, which calls this. */
  onShowDetails?: (name: string) => void;
  /** Shows the Custom workspace card, which calls this when picked. */
  onSelectCustom?: () => void;
  /** Marks the Custom card as selected. */
  customSelected?: boolean;
  /** The Custom card's text, if not the default one. */
  customDescription?: string;
}

/** The standard workspaces as cards (name and purpose), plus Custom. */
export function PresetCards({
  presets,
  selected,
  onSelect,
  onShowDetails,
  onSelectCustom,
  customSelected = false,
  customDescription = workspaceSetupText.customCardDescription,
}: Props) {
  return (
    <div className="grid grid-cols-2 gap-4">
      {Object.entries(presets).map(([name, preset]) => {
        const isSelected = selected === name;
        return (
          <div
            key={name}
            className={`flex flex-col rounded-xl border-2 transition-colors ${
              isSelected
                ? "border-hbrs-dark-blue bg-hbrs-light-blue/30"
                : "border-gray-200 bg-white hover:border-gray-300"
            }`}
          >
            <button
              type="button"
              onClick={() => onSelect(name)}
              aria-pressed={isSelected}
              className="flex-1 w-full text-left px-5 pt-5 pb-3"
            >
              <div className="font-semibold text-gray-900">
                {preset.display_name}
              </div>
              <div className="text-sm text-gray-500 mt-1">
                {preset.description}
              </div>
            </button>
            {onShowDetails && (
              <div className="px-5 pb-4">
                <button
                  type="button"
                  onClick={() => onShowDetails(name)}
                  className="text-sm font-semibold text-hbrs-dark-blue underline"
                >
                  {workspaceSetupText.details}
                </button>
              </div>
            )}
          </div>
        );
      })}
      {onSelectCustom && (
        <button
          type="button"
          onClick={onSelectCustom}
          aria-pressed={customSelected}
          className={`text-left rounded-xl border-2 border-dashed p-5 transition-colors ${
            customSelected
              ? "border-hbrs-dark-blue bg-hbrs-light-blue/30"
              : "border-gray-300 bg-white hover:border-gray-400"
          }`}
        >
          <div className="font-semibold text-gray-900">
            {workspaceSetupText.customName}
          </div>
          <div className="text-sm text-gray-500 mt-1">{customDescription}</div>
        </button>
      )}
    </div>
  );
}
