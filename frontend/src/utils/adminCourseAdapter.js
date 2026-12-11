
const STATUS_LABELS = {
  draft: "Draft",
  pending: "Pending Review",
  pending_review: "Pending Review",
  published: "Published",
  active: "Active",
  changes_requested: "Changes Requested",
  rejected: "Rejected",
  archived: "Archived",
};

function getDisplayName(value, fields) {
  if (typeof value === "string") return value;

  if (!value || typeof value !== "object") return "";

  for (const field of fields) {
    if (typeof value[field] === "string" && value[field].trim()) {
      return value[field];
    }
  }

  return "";
}

export function normalizeAdminCourse(course) {
  if (!course || typeof course !== "object") return null;

  const rawStatus = String(course.status || "draft")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

  return {
    ...course,

    id: course.id,

    title: course.title || "Untitled Course",

    category: getDisplayName(course.category, [
      "name",
      "title",
    ]),

    instructor: getDisplayName(course.instructor, [
      "full_name",
      "name",
      "username",
    ]),

    status: STATUS_LABELS[rawStatus] || rawStatus,

    createdAt: course.createdAt || course.created_at || null,

    enrolledCount:
      course.enrolledCount ??
      course.enrolled_count ??
      0,

    modulesCount:
      course.modulesCount ??
      course.modules_count ??
      0,
  };
}

export function normalizeAdminCourses(courses) {
  if (!Array.isArray(courses)) return [];

  return courses
    .map(normalizeAdminCourse)
    .filter(Boolean);
}