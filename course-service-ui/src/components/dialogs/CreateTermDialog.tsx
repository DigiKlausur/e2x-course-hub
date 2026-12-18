import { useMemo, useState } from "react";
import { Modal } from "@components/ui/Modal";
import { Button } from "@components/ui/Button";
import { Alert } from "@components/ui/Alert";
import { FooterLink } from "@components/ui/FooterLink";
import { StudentAccessPeriodFields } from "@components/term/StudentAccessPeriodFields";
import { PresetCards } from "@components/workspace/PresetCards";
import { PresetDetails } from "@components/workspace/PresetDetails";
import { useWorkspacePresets } from "@hooks/catalog";
import { getErrorMessage } from "@/lib/errorMessage";
import {
  accessPeriodDraftError,
  fromAccessPeriodDraft,
  undecidedAccessPeriodDraft,
} from "@domain/accessPeriod";
import { describeUnavailable } from "@domain/unavailable";
import {
  createSemesterText,
  presetRequirement,
  workspaceSetupText,
} from "@domain/workspaceSetup";
import type {
  StudentAccessPeriod,
  TermSummaryResponse,
  WorkspaceChoice,
} from "@api/types";

interface Props {
  open: boolean;
  onClose: () => void;
  /** The course's semesters: their IDs must not repeat, and the latest is copied. */
  terms: TermSummaryResponse[];
  /**
   * `accessPeriod` is `null` when student access is not restricted; `workspace` is
   * `null` to copy the latest semester's workspace.
   */
  onCreate: (
    termId: string,
    accessPeriod: StudentAccessPeriod | null,
    workspace: WorkspaceChoice | null,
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
  const [workspace, setWorkspace] = useState<WorkspaceChoice | null>(null);
  /** The standard workspace whose details are shown instead of the form. */
  const [detailsOf, setDetailsOf] = useState<string | null>(null);

  // Creating a semester needs the catalog, also when it copies the latest one.
  const { data: presets, isError: catalogUnavailable } = useWorkspacePresets();
  const presetCatalog = presets?.catalog ?? {};
  const { required: presetRequired, latest } = presetRequirement(
    terms,
    Object.keys(presetCatalog).length > 0,
  );
  const detailsPreset = detailsOf ? presetCatalog[detailsOf] : undefined;

  const normalizedExisting = useMemo(
    () => new Set(terms.map((term) => term.term_id.trim().toLowerCase())),
    [terms],
  );

  const isDuplicate =
    termId.trim().length > 0 &&
    normalizedExisting.has(termId.trim().toLowerCase());
  const isValidId = /^[A-Za-z0-9][A-Za-z0-9-_]+$/.test(termId.trim());
  const isValid =
    !catalogUnavailable &&
    isValidId &&
    !isDuplicate &&
    accessPeriodDraftError(accessPeriod) === null &&
    (!presetRequired || workspace !== null);

  const selectPreset = (name: string) =>
    setWorkspace({ kind: "preset", preset_name: name });

  const handleClose = () => {
    if (isSubmitting) return;
    setTermId("");
    setAccessPeriod(undecidedAccessPeriodDraft);
    setWorkspace(null);
    setDetailsOf(null);
    onClose();
  };

  const handleSubmit = async () => {
    if (!isValid) return;
    try {
      await onCreate(
        termId.trim(),
        accessPeriod.restricted ? fromAccessPeriodDraft(accessPeriod) : null,
        presetRequired ? workspace : null,
      );
    } catch {
      return; // Stay open; the error is shown through the `error` prop.
    }
    handleClose();
  };

  const footer = detailsOf ? (
    <>
      <div className="mr-auto">
        <FooterLink onClick={() => setDetailsOf(null)}>
          {workspaceSetupText.back}
        </FooterLink>
      </div>
      <Button variant="secondary" onClick={handleClose}>
        Cancel
      </Button>
      <Button
        variant="primary"
        onClick={() => {
          selectPreset(detailsOf);
          setDetailsOf(null);
        }}
      >
        {workspaceSetupText.useThis}
      </Button>
    </>
  ) : (
    <>
      <Button variant="secondary" onClick={handleClose} disabled={isSubmitting}>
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
  );

  return (
    <Modal
      open={open}
      onClose={handleClose}
      wide={presetRequired}
      title="Create Semester"
      footer={footer}
    >
      {detailsPreset ? (
        <PresetDetails preset={detailsPreset} />
      ) : (
        <>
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
                Use at least 2 characters: letters, numbers, dashes, or
                underscores.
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
            <p className="block text-sm font-semibold mb-1.5">
              {workspaceSetupText.title}
            </p>
            {catalogUnavailable ? (
              <Alert variant="warning">
                {createSemesterText.catalogUnavailable}
              </Alert>
            ) : presetRequired ? (
              <>
                {latest === null ? (
                  <p className="text-sm text-gray-600 mb-3">
                    {createSemesterText.firstSemester}
                  </p>
                ) : (
                  <Alert variant="warning" className="mb-3">
                    {latest.unavailable.length > 0 ? (
                      <>
                        {createSemesterText.latestUnavailable(latest.term_id)}{" "}
                        {latest.unavailable.map(describeUnavailable).join(" ")}
                      </>
                    ) : (
                      createSemesterText.latestNoLongerOffered(latest.term_id)
                    )}{" "}
                    {createSemesterText.pickPreset}
                  </Alert>
                )}
                <PresetCards
                  presets={presetCatalog}
                  selected={
                    workspace?.kind === "preset" ? workspace.preset_name : null
                  }
                  onSelect={selectPreset}
                  onShowDetails={setDetailsOf}
                  onSelectCustom={() => setWorkspace({ kind: "custom" })}
                  customSelected={workspace?.kind === "custom"}
                  customDescription={createSemesterText.customCard}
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
        </>
      )}
    </Modal>
  );
}
