import { useState } from "react";
import { Modal } from "@components/ui/Modal";
import { Button } from "@components/ui/Button";
import { spawnRoleLabels } from "@domain/roles";
import type { ResourceCategory, SpawnRole } from "@api/types";

interface Props {
  open: boolean;
  onClose: () => void;
  role: SpawnRole;
  /** The category whose options are offered. */
  category: ResourceCategory;
  initialOption: string;
  onConfirm: (option: string) => void;
}

export function ResourceSelectionDialog({
  open,
  onClose,
  role,
  category,
  initialOption,
  onConfirm,
}: Props) {
  const [selectedOption, setSelectedOption] = useState<string>(initialOption);

  const handleConfirm = () => {
    if (selectedOption) {
      onConfirm(selectedOption);
      onClose();
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Select ${spawnRoleLabels[role]} ${category.display_name}`}
      description={category.description}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleConfirm}
            disabled={!selectedOption}
          >
            Save Changes
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {Object.entries(category.options).map(([optionKey, option]) => {
          const isSelected = selectedOption === optionKey;
          const metadata = Object.entries(option.metadata ?? {});
          return (
            <div
              key={optionKey}
              onClick={() => setSelectedOption(optionKey)}
              className={`cursor-pointer rounded-xl border-2 p-4 transition-colors ${
                isSelected
                  ? "border-hbrs-dark-blue bg-hbrs-light-blue/30"
                  : "border-gray-200 bg-white hover:border-gray-300"
              }`}
            >
              <div className="font-semibold text-gray-900">
                {option.display_name}
              </div>
              <div className="text-sm text-gray-500 mt-0.5">
                {option.description}
              </div>
              {metadata.length > 0 && (
                <div className="mt-2 text-xs text-gray-500 flex gap-4">
                  {metadata.map(([key, value]) => (
                    <span key={key}>
                      {key}: {value}
                    </span>
                  ))}
                </div>
              )}
              {option.warning && (
                <p className="mt-2 text-xs text-amber-600">
                  ⚠ {option.warning}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </Modal>
  );
}
