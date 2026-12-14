import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Card, CardTitle } from "@components/ui/Card";
import { Row } from "@components/ui/Row";
import { Button } from "@components/ui/Button";
import { Badge } from "@components/ui/Badge";
import { DataTable } from "@components/ui/DataTable";
import type { DataTableColumn } from "@components/ui/DataTable";
import { createdAtColumn } from "@components/ui/createdAtColumn";
import { CreateTermDialog } from "@components/dialogs/CreateTermDialog";
import { UnavailableSemestersAlert } from "@components/course/UnavailableSemestersAlert";
import { useCourseMetadata, useCourse, useCreateTerm } from "@hooks/course";
import { courseActionText } from "@domain/actions";
import type { StudentAccessPeriod, TermSummaryResponse } from "@api/types";

interface Props {
  courseId: string;
}

function buildSemesterColumns(
  courseId: string,
): DataTableColumn<TermSummaryResponse>[] {
  return [
    {
      id: "term_id",
      header: "Semester",
      cell: (term) => (
        <span className="flex items-center gap-2">
          {term.actions.view ? (
            <Link
              to={`/course/${courseId}/term/${term.term_id}`}
              className="font-semibold text-hbrs-dark-blue hover:text-hbrs-medium-blue hover:underline"
            >
              {term.term_id}
            </Link>
          ) : (
            // Opening a term requires TERM_VIEW; without it the page would only
            // 403, so show the id as plain text instead of a dead link.
            <span className="font-semibold text-gray-400">{term.term_id}</span>
          )}
          {term.unavailable.length > 0 && (
            <Badge variant="warning">Runtime unavailable</Badge>
          )}
        </span>
      ),
      sortAccessor: (term) => term.term_id.toLowerCase(),
    },
    createdAtColumn((term) => term.created_at),
  ];
}

function matchesTermQuery(term: TermSummaryResponse, query: string): boolean {
  return term.term_id.toLowerCase().includes(query);
}

export function CourseOverviewTab({ courseId }: Props) {
  const navigate = useNavigate();
  const { data: course, isLoading } = useCourse(courseId);
  const { data: courseMetadata } = useCourseMetadata(courseId);
  const createTerm = useCreateTerm(courseId);
  const [dialogOpen, setDialogOpen] = useState(false);

  if (isLoading) return <p className="text-gray-500">Loading…</p>;
  if (!course) return null;

  const terms = course.terms;
  const canAddTerm = course.actions.terms.add;
  const semesterColumns = buildSemesterColumns(courseId);

  const handleCreate = async (
    termId: string,
    accessPeriod: StudentAccessPeriod | null,
    presetName: string | null,
  ) => {
    await createTerm.mutateAsync({
      termId,
      termConfig: {
        ...(accessPeriod ? { access_period: accessPeriod } : {}),
        ...(presetName
          ? { workspace: { kind: "preset", preset_name: presetName } }
          : {}),
      },
    });
    navigate(`/course/${courseId}/term/${termId}`);
  };

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[2fr_1fr]">
      <div>
        <UnavailableSemestersAlert courseId={courseId} terms={terms} />

        <Card>
          <CreateTermDialog
            open={dialogOpen}
            onClose={() => {
              setDialogOpen(false);
              createTerm.reset();
            }}
            terms={terms}
            onCreate={handleCreate}
            isSubmitting={createTerm.isPending}
            error={createTerm.error}
          />

          <CardTitle>Semesters</CardTitle>

          <DataTable
            rows={terms}
            getRowId={(term) => term.term_id}
            columns={semesterColumns}
            pageSizeStorageKey="course-semesters-table-page-size"
            defaultSort={{ columnId: "term_id", direction: "asc" }}
            emptyMessage="No semesters yet."
            noMatchMessage="No matching semesters."
            filter={{
              placeholder: "Filter semesters...",
              predicate: matchesTermQuery,
            }}
            toolbarEnd={
              canAddTerm && (
                <Button
                  variant="primary"
                  onClick={() => setDialogOpen(true)}
                  title={courseActionText.terms.add.description}
                >
                  + {courseActionText.terms.add.label}
                </Button>
              )
            }
          />
        </Card>
      </div>

      <div>
        <Card>
          <CardTitle>Course Information</CardTitle>
          <Row label="Course ID">{courseId}</Row>
          <Row label="Course Name">{courseMetadata?.course_name}</Row>
          <Row label="Description">{courseMetadata?.description}</Row>
        </Card>
      </div>
    </div>
  );
}
