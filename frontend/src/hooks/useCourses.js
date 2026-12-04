import { useState, useEffect, useCallback, useRef } from 'react';
import { courseService } from '../services/courseService';

export function useCourses(params = {}) {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const isMountedRef = useRef(true);
  const serializedParams = JSON.stringify(params || {});

  const fetchCourses = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const parsedParams = JSON.parse(serializedParams);
      const data = await courseService.getCourses(parsedParams);
      const list = Array.isArray(data) ? data : (data?.courses || data?.items || []);
      if (isMountedRef.current) {
        setCourses(list);
      }
    } catch (err) {
      if (isMountedRef.current) {
        setError(err.message || 'Failed to load courses from the server');
        setCourses([]);
      }
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }, [serializedParams]);

  useEffect(() => {
    isMountedRef.current = true;
    fetchCourses();

    return () => {
      isMountedRef.current = false;
    };
  }, [fetchCourses]);

  return { courses, loading, error, refetch: fetchCourses };
}
