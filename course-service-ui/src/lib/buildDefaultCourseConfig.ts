import type { CourseConfig, ImageCatalog, ResourceCatalog } from "@api/types";

interface BuildDefaultCourseConfigParams {
  courseId: string;
  courseName: string;
  description: string;
  imageCatalog?: ImageCatalog;
  resourceCatalog?: ResourceCatalog;
}

export function buildDefaultCourseConfig({
  courseId,
  courseName,
  description,
  imageCatalog,
  resourceCatalog,
}: BuildDefaultCourseConfigParams): CourseConfig | null {
  if (!imageCatalog || !resourceCatalog) {
    return null;
  }

  const fallbackImageFamily = Object.keys(imageCatalog.families)[0];
  const selectedImageFamily =
    imageCatalog.default_family || fallbackImageFamily;
  if (!imageCatalog.families[selectedImageFamily]) return null;

  return {
    metadata: {
      course_id: courseId,
      course_name: courseName,
      description: description || undefined,
    },
    image_family: selectedImageFamily,
    spawn_role_selections: {
      student: { resource_tier_name: resourceCatalog.student.default_tier },
      grader: { resource_tier_name: resourceCatalog.grader.default_tier },
    },
    terms: {},
  };
}
