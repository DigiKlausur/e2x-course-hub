import { useMemo, useState } from "react";
import { Modal } from "@components/ui/Modal";
import { Button } from "@components/ui/Button";
import { Alert } from "@components/ui/Alert";
import { StudentAccessPeriodFields } from "@components/term/StudentAccessPeriodFields";
import { PresetCards } from "@components/workspace/PresetCards";
import {
  useImageCatalog,
  useResourceCatalog,
  useWorkspacePresets,
} from "@hooks/catalog";
import { getErrorMessage } from "@/lib/errorMessage";
import {
  accessPeriodDraftError,
  fromAccessPeriodDraft,
  undecidedAccessPeriodDraft,
} from "@domain/accessPeriod";
import { describeUnavailable } from "@domain/unavailable";
import { createSemesterText, presetRequirement } from "@domain/workspaceSetup";
import type { StudentAccessPeriod, TermSummaryResponse } from "@api/types";

interface Props {
  open: boolean;
  onClose: () => void;
  /** The course's semesters: their IDs must not repeat, and the latest is copied. */
  terms: TermSummaryResponse[];
  /**
   * `accessPeriod` is `null` when student access is not restricted; `presetName` is
   * `null` to copy the latest semester's setup.
   */
  onCreate: (
    termId: string,
    accessPeriod: StudentAccessPeriod | null,
    presetName: string | null,
  ) => Promise<void>;
  isSubmitting: boolean;
  /** The error of the last failed create, shown at the top of the dialog. */
  error?: unknown;
}

export function CreateTermDialog({
  open,
  onClose,
  terms,
  onCreate,
  isSubmitting,
  error,
}: Props) {
  const [termId, setTermId] = useState("");
  const [accessPeriod, setAccessPeriod] = useState(undecidedAccessPeriodDraft);
  const [presetName, setPresetName] = useState<string | null>(null);

  const { data: presets } = useWorkspacePresets();
  const { data: imageCatalog } = useImageCatalog();
  const { data: resourceCatalog } = useResourceCatalog();
  const presetCatalog = presets?.catalog ?? {};
  const { required: presetRequired, latest } = presetRequirement(
    terms,
    Object.keys(presetCatalog).length > 0,
  );

  const normalizedExisting = useMemo(
    () => new Set(terms.map((term) => term.term_id.trim().toLowerCase())),
    [terms],
  );

  const isDuplicate =
    termId.trim().length > 0 &&
    normalizedExisting.has(termId.trim().toLowerCase());
  const isValidId = /^[A-Za-z0-9][A-Za-z0-9-_]+$/.test(termId.trim());
  const isValid =
    isValidId &&
    !isDuplicate &&
    accessPeriodDraftError(accessPeriod) === null &&
    (!presetRequired || presetName !== null);

  const handleClose = () => {
    if (isSubmitting) return;
    setTermId("");
    setAccessPeriod(undecidedAccessPeriodDraft);
    setPresetName(null);
    onClose();
  };

  const handleSubmit = async () => {
    if (!isValid) return;
    try {
      await onCreate(
        termId.trim(),
        accessPeriod.restricted ? fromAccessPeriodDraft(accessPeriod) : null,
        presetRequired ? presetName : null,
      );
    } catch {
      return; // Stay open; the error is shown through the `error` prop.
    }
    handleClose();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      wide={presetRequired}
      title="Create Semester"
      footer={
        <>
          <Button
            variant="secondary"
            onClick={handleClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit}
            disabled={!isValid || isSubmitting}
          >
            {isSubmitting ? "Creating…" : "Create Semester"}
          </Button>
        </>
      }
    >
      {error ? (
        <Alert className="mb-4" title="Could not create the semester">
          {getErrorMessage(error)}
        </Alert>
      ) : null}

      <div>
        <label className="block text-sm font-semibold mb-1.5">
          Semester ID
        </label>
        <input
          value={termId}
          onChange={(e) => setTermId(e.target.value)}
          placeholder="e.g. fall-2026"
          autoFocus
          className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-hbrs-dark-blue"
          onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
        />
        {termId.trim().length > 0 && !isValidId && (
          <p className="text-xs text-red-600 mt-1">
            Use at least 2 characters: letters, numbers, dashes, or underscores.
          </p>
        )}
        {isDuplicate && (
          <p className="text-xs text-red-600 mt-1">
            A semester with this ID already exists.
          </p>
        )}
      </div>

      <div className="mt-5">
        <StudentAccessPeriodFields
          value={accessPeriod}
          onChange={setAccessPeriod}
          disabled={isSubmitting}
        />
      </div>

      <div className="mt-5">
        <p className="block text-sm font-semibold mb-1.5">Workspace setup</p>
        {presetRequired ? (
          <>
            {latest === null ? (
              <p className="text-sm text-gray-600 mb-3">
                {createSemesterText.firstSemester}
              </p>
            ) : (
              <Alert variant="warning" className="mb-3">
                {createSemesterText.latestUnavailable(latest.term_id)}{" "}
                {latest.unavailable.map(describeUnavailable).join(" ")}{" "}
                {createSemesterText.pickPreset}
              </Alert>
            )}
            <PresetCards
              presets={presetCatalog}
              imageCatalog={imageCatalog?.catalog}
              resourceCatalog={resourceCatalog?.catalog}
              selected={presetName}
              onSelect={setPresetName}
            />
          </>
        ) : (
          latest && (
            <p className="text-sm text-gray-600">
              {createSemesterText.copiesLatest(latest.term_id)}
            </p>
          )
        )}
      </div>
    </Modal>
  );
}
