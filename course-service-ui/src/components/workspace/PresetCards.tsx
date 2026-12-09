import { describeOlderVersionCard } from "@domain/workspaceSetup";
import type { ImageCatalog, WorkspacePreset } from "@api/types";

interface Props {
  presets: Record<string, WorkspacePreset>;
  imageCatalog: ImageCatalog | undefined;
  selected: string | null;
  /** The preset the semester uses an older version of, if any. */
  olderVersionOf?: string | null;
  differenceCount?: number;
  onSelect: (name: string) => void;
}

/** The provider's workspace presets as cards: name, purpose and software, no hardware. */
export function PresetCards({
  presets,
  imageCatalog,
  selected,
  olderVersionOf = null,
  differenceCount = 0,
  onSelect,
}: Props) {
  return (
    <div className="grid grid-cols-2 gap-4">
      {Object.entries(presets).map(([name, preset]) => {
        const isSelected = selected === name;
        const isOlder = olderVersionOf === name;
        const family = preset.image.family;
        const software = imageCatalog?.families[family]?.display_name ?? family;
        return (
          <button
            key={name}
            type="button"
            onClick={() => onSelect(name)}
            aria-pressed={isSelected}
            className={`text-left rounded-xl border-2 p-5 transition-colors ${
              isSelected
                ? "border-hbrs-dark-blue bg-hbrs-light-blue/30"
                : isOlder
                  ? "border-dashed border-sky-400 bg-white"
                  : "border-gray-200 bg-white hover:border-gray-300"
            }`}
          >
            <div className="font-semibold text-gray-900">
              {preset.display_name}
            </div>
            <div className="text-sm text-gray-500 mt-1">
              {preset.description}
            </div>
            <div className="text-sm text-gray-700 mt-3 pt-3 border-t border-gray-200">
              Software: {software}
            </div>
            {isOlder && (
              <p className="mt-3 rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-900">
                {describeOlderVersionCard(differenceCount)}
              </p>
            )}
          </button>
        );
      })}
    </div>
  );
}
