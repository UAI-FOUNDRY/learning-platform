import React, { useEffect, useState } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import ErrorMessage from '../common/ErrorMessage';
import Icon from '../common/Icon';
import { learnerService } from '../../services/learnerService';

/** Create or edit the learner's own review of a course. */
export default function ReviewDialog({ isOpen, onClose, courseId, courseTitle }) {
  const [existing, setExisting] = useState(null);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSaved(false);
    setError('');
    learnerService
      .getMyReviews()
      .then((reviews) => {
        const mine = reviews.find((r) => r.course_id === courseId);
        setExisting(mine || null);
        setRating(mine?.rating || 0);
        setText(mine?.review_text || '');
      })
      .catch(() => {});
  }, [isOpen, courseId]);

  const submit = async () => {
    if (!rating) {
      setError('Pick a star rating.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (existing) await learnerService.updateReview(existing.id, rating, text.trim());
      else await learnerService.createReview(courseId, rating, text.trim());
      setSaved(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={existing ? 'Edit your review' : 'Rate this course'}
      footer={
        saved ? (
          <Button onClick={onClose}>Done</Button>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={submit} loading={saving}>
              {existing ? 'Update review' : 'Submit review'}
            </Button>
          </>
        )
      }
    >
      {saved ? (
        <p className="text-sm text-brown-soft">Thanks — your review of {courseTitle} has been saved.</p>
      ) : (
        <div className="space-y-4">
          <div className="flex gap-1" role="radiogroup" aria-label="Rating" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={rating === value}
                aria-label={`${value} star${value > 1 ? 's' : ''}`}
                onMouseEnter={() => setHover(value)}
                onClick={() => setRating(value)}
                className="p-0.5"
              >
                <Icon
                  name="star"
                  className={`h-7 w-7 ${(hover || rating) >= value ? 'fill-amber-400 text-amber-500' : 'text-cosmic'}`}
                />
              </button>
            ))}
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            placeholder="What did you think? (optional)"
            aria-label="Review"
            className="w-full rounded-lg border border-mocha-border bg-white px-3 py-2 text-sm focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20"
          />
          <ErrorMessage message={error} />
        </div>
      )}
    </Modal>
  );
}
