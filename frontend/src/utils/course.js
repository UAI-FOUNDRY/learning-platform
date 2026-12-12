/**
 * Turns a backend CourseResponse into the shape the UI uses everywhere.
 * Keeps the original fields too, so callers can still read e.g. `status` or `category_id`.
 */
export function normalizeCourse(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return {
    ...raw,
    id: raw.id,
    title: raw.title || 'Untitled course',
    subtitle: raw.subtitle || '',
    description: raw.description || '',
    thumbnail: raw.thumbnail_url || null,
    instructorName: raw.instructor?.full_name || '',
    instructorAvatar: raw.instructor?.avatar_url || null,
    categoryName: raw.category?.name || '',
    categorySlug: raw.category?.slug || '',
    level: raw.level || '',
    language: raw.language || '',
    status: (raw.status || 'draft').toLowerCase(),
    objectives: Array.isArray(raw.learning_objectives) ? raw.learning_objectives : [],
    prerequisites: Array.isArray(raw.prerequisites) ? raw.prerequisites : [],
  };
}

export function listFrom(data, ...keys) {
  if (Array.isArray(data)) return data;
  for (const key of [...keys, 'items', 'results', 'data']) {
    if (Array.isArray(data?.[key])) return data[key];
  }
  return [];
}

export function initials(name = '') {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || '?'
  );
}
