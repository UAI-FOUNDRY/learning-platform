import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { instructorService } from '../../services/instructorService';
import PageContainer from '../../components/layout/PageContainer';
import CourseForm from '../../components/instructor/CourseForm';
import Card from '../../components/common/Card';
import ErrorMessage from '../../components/common/ErrorMessage';

export default function CreateCourse() {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const create = async (data) => {
    setSaving(true);
    setError('');
    try {
      const course = await instructorService.createCourse(data);
      navigate(`/instructor/courses/${course.id}/curriculum`, { replace: true });
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <PageContainer
      title="New course"
      subtitle="Start with the basics. You'll add sections and lectures on the next screen, and nothing is public until it's approved."
    >
      <div className="max-w-3xl space-y-4">
        <ErrorMessage message={error} />
        <Card>
          <CourseForm onSubmit={create} submitLabel="Create course and add content" saving={saving} />
        </Card>
      </div>
    </PageContainer>
  );
}
