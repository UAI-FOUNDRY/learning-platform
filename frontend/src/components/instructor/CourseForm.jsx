import React, { useEffect, useState } from 'react';
import { getCategories } from '../../services/categoryPublic';
import Input from '../common/Input';
import Button from '../common/Button';
import ListEditor from './ListEditor';
import { COURSE_LEVELS } from '../../utils/constants';

const EMPTY = {
  title: '',
  subtitle: '',
  description: '',
  category_id: '',
  level: '',
  language: 'English',
  learning_objectives: [],
  prerequisites: [],
};

export function courseToForm(course) {
  if (!course) return EMPTY;
  return {
    title: course.title || '',
    subtitle: course.subtitle || '',
    description: course.description || '',
    category_id: course.category_id || '',
    level: course.level || '',
    language: course.language || '',
    learning_objectives: course.learning_objectives || [],
    prerequisites: course.prerequisites || [],
  };
}

/** Course details form used for creating and editing a course. */
export default function CourseForm({ initial, onSubmit, submitLabel = 'Save', disabled = false, saving = false }) {
  const [form, setForm] = useState(() => courseToForm(initial));
  const [categories, setCategories] = useState([]);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    getCategories()
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    setForm(courseToForm(initial));
  }, [initial]);

  const set = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    setErrors((errs) => ({ ...errs, [field]: undefined }));
  };

  const submit = (e) => {
    e.preventDefault();
    const next = {};
    if (!form.title.trim()) next.title = 'Give your course a title.';
    if (!form.category_id) next.category_id = 'Choose a category.';
    setErrors(next);
    if (Object.keys(next).length) return;
    onSubmit({
      ...form,
      title: form.title.trim(),
      subtitle: form.subtitle.trim() || null,
      description: form.description.trim() || null,
      level: form.level || null,
      language: form.language.trim() || null,
    });
  };

  const selectClass = (hasError) =>
    `w-full rounded-lg border bg-white px-3 py-2 text-sm text-brown-soft focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20 disabled:opacity-60 ${
      hasError ? 'border-red-400' : 'border-mocha-border'
    }`;

  return (
    <form onSubmit={submit} className="space-y-5">
      <fieldset disabled={disabled} className="space-y-5">
        <Input
          label="Title"
          value={form.title}
          onChange={set('title')}
          maxLength={255}
          error={errors.title}
          placeholder="e.g. Python for Data Analysis"
        />
        <Input
          label="Subtitle"
          value={form.subtitle}
          onChange={set('subtitle')}
          maxLength={255}
          hint="One sentence shown under the title in the catalog."
        />
        <div>
          <label htmlFor="course-description" className="text-sm font-medium text-brown-soft">
            Description
          </label>
          <textarea
            id="course-description"
            value={form.description}
            onChange={set('description')}
            rows={6}
            className="mt-1.5 w-full rounded-lg border border-mocha-border bg-white px-3 py-2 text-sm text-brown-soft focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20 disabled:opacity-60"
            placeholder="Who is this course for, and what will they be able to do afterwards?"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="course-category" className="text-sm font-medium text-brown-soft">
              Category
            </label>
            <select
              id="course-category"
              value={form.category_id}
              onChange={set('category_id')}
              className={`mt-1.5 ${selectClass(errors.category_id)}`}
            >
              <option value="">Choose…</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {errors.category_id && <p className="mt-1 text-xs text-red-700">{errors.category_id}</p>}
          </div>
          <div>
            <label htmlFor="course-level" className="text-sm font-medium text-brown-soft">
              Level
            </label>
            <select
              id="course-level"
              value={form.level}
              onChange={set('level')}
              className={`mt-1.5 ${selectClass(false)}`}
            >
              <option value="">Not set</option>
              {COURSE_LEVELS.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
          <Input label="Language" value={form.language} onChange={set('language')} maxLength={32} />
        </div>
        <ListEditor
          label="What learners will learn"
          hint="Short outcomes, one per line. Shown on the course page."
          items={form.learning_objectives}
          onChange={(learning_objectives) => setForm((f) => ({ ...f, learning_objectives }))}
          placeholder="e.g. Clean a messy dataset with pandas"
          disabled={disabled}
        />
        <ListEditor
          label="Prerequisites"
          items={form.prerequisites}
          onChange={(prerequisites) => setForm((f) => ({ ...f, prerequisites }))}
          placeholder="e.g. Basic Python syntax"
          disabled={disabled}
        />
      </fieldset>
      {!disabled && (
        <div className="flex justify-end">
          <Button type="submit" loading={saving}>
            {submitLabel}
          </Button>
        </div>
      )}
    </form>
  );
}
