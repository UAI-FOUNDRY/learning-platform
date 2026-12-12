import { apiClient } from './api';
import { courseService } from './courseService';
import { listFrom } from '../utils/course';

/** Full category list. Requires a signed-in user (used by course forms). */
export const getCategories = () =>
  apiClient('/categories', { params: { limit: 100 } }).then((d) => listFrom(d, 'categories'));

/**
 * Categories that have at least one published course, for public pages.
 * Built from the public course list because /categories needs a signed-in user.
 */
export async function getCatalogCategories() {
  const courses = await courseService.getCatalogCourses({ limit: 100 });
  const byId = new Map();
  courses.forEach((c) => {
    if (c.category_id && c.categoryName && !byId.has(c.category_id)) {
      byId.set(c.category_id, { id: c.category_id, name: c.categoryName });
    }
  });
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}
