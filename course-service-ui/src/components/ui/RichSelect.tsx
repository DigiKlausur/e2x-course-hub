import * as Select from "@radix-ui/react-select";
import { Check, ChevronDown, TriangleAlert } from "lucide-react";

export interface RichSelectOption {
  value: string;
  label: string;
  /** Short text after the label, e.g. "default". */
  hint?: string;
  description?: string;
  warning?: string | null;
}

interface RichSelectProps {
  value: string;
  options: RichSelectOption[];
  onChange: (value: string) => void;
  /** Accessible name of the field. */
  label: string;
  /** Shown in the field for a value that is not among the options. */
  unknownSuffix: string;
  /** Highlights the field, e.g. as changed. */
  highlighted?: boolean;
}

/**
 * A dropdown whose options show a description and a warning, so the choice is made
 * with all information in view. The field keeps its height: a chosen option's warning
 * shows as an icon there. The list opens over the content, never cut off by it.
 */
export function RichSelect({
  value,
  options,
  onChange,
  label,
  unknownSuffix,
  highlighted = false,
}: RichSelectProps) {
  const current = options.find((option) => option.value === value);
  return (
    <Select.Root value={value} onValueChange={onChange}>
      <Select.Trigger
        aria-label={label}
        className={`flex w-full items-center gap-2 rounded-lg border bg-white px-3 py-2 text-left text-sm focus:outline-none focus:ring-2 focus:ring-hbrs-dark-blue ${
          highlighted ? "border-amber-400" : "border-gray-200"
        }`}
      >
        <Select.Value>
          <CurrentValue
            current={current}
            value={value}
            unknownSuffix={unknownSuffix}
          />
        </Select.Value>
        {current?.warning && <WarningIcon text={current.warning} />}
        <Select.Icon className="ml-auto shrink-0 text-gray-400">
          <ChevronDown className="size-4" />
        </Select.Icon>
      </Select.Trigger>

      <Select.Portal>
        <Select.Content
          position="popper"
          sideOffset={4}
          className="z-[60] max-h-[var(--radix-select-content-available-height)] w-[max(var(--radix-select-trigger-width),22rem)] overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg"
        >
          <Select.Viewport className="p-1">
            {options.map((option) => (
              <Select.Item
                key={option.value}
                value={option.value}
                className="relative flex cursor-pointer gap-2 rounded-lg py-2 pl-8 pr-3 text-sm outline-none data-[highlighted]:bg-gray-100"
              >
                <Select.ItemIndicator className="absolute left-2 top-2.5">
                  <Check className="size-4 text-hbrs-dark-blue" />
                </Select.ItemIndicator>
                <div>
                  <Select.ItemText>
                    <span className="font-semibold text-gray-900">
                      {option.label}
                    </span>
                  </Select.ItemText>
                  {option.hint && (
                    <span className="ml-1 text-gray-500">({option.hint})</span>
                  )}
                  {option.description && (
                    <span className="block text-gray-500">
                      {option.description}
                    </span>
                  )}
                  {option.warning && (
                    <span className="block text-amber-700">
                      ⚠ {option.warning}
                    </span>
                  )}
                </div>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

type RichSelectReadOnlyProps = Omit<
  RichSelectProps,
  "onChange" | "highlighted"
>;

/**
 * The chosen option of a RichSelect, read-only: the same field without the list,
 * with the option's description and warning below it.
 */
export function RichSelectReadOnly({
  value,
  options,
  label,
  unknownSuffix,
}: RichSelectReadOnlyProps) {
  const current = options.find((option) => option.value === value);
  return (
    <div>
      <div
        aria-label={label}
        className="flex w-full items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm"
      >
        <span>
          <CurrentValue
            current={current}
            value={value}
            unknownSuffix={unknownSuffix}
          />
        </span>
        {current?.warning && <WarningIcon text={current.warning} />}
      </div>
      {current?.description && (
        <span className="mt-1 block text-xs text-gray-500">
          {current.description}
        </span>
      )}
      {current?.warning && (
        <span className="mt-1 block text-xs text-amber-700">
          ⚠ {current.warning}
        </span>
      )}
    </div>
  );
}

function CurrentValue({
  current,
  value,
  unknownSuffix,
}: {
  current: RichSelectOption | undefined;
  value: string;
  unknownSuffix: string;
}) {
  if (!current) return <>{`${value} (${unknownSuffix})`}</>;
  return (
    <>
      {current.label}
      {current.hint && (
        <span className="ml-1 text-gray-500">({current.hint})</span>
      )}
    </>
  );
}

function WarningIcon({ text }: { text: string }) {
  return (
    <TriangleAlert
      className="size-4 shrink-0 text-amber-600"
      aria-label={text}
    />
  );
}
