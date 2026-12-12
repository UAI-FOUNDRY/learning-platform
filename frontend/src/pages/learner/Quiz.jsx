import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { learnerService } from '../../services/learnerService';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Loader from '../../components/common/Loader';
import ErrorMessage from '../../components/common/ErrorMessage';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { formatDateTime } from '../../utils/formatDate';

/** Options can be a list of strings or a { key: label } map. */
function optionEntries(options) {
  if (Array.isArray(options)) return options.map((o) => [String(o), String(o)]);
  if (options && typeof options === 'object') return Object.entries(options).map(([k, v]) => [k, String(v)]);
  return [];
}

export default function Quiz() {
  const { quizId } = useParams();
  const [searchParams] = useSearchParams();
  const courseId = searchParams.get('course');

  const [quiz, setQuiz] = useState(null);
  const [attempts, setAttempts] = useState([]);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const [q, history] = await Promise.all([
        learnerService.getQuiz(quizId),
        learnerService.getQuizAttempts(quizId).catch(() => []),
      ]);
      setQuiz(q);
      setAttempts(history);
    } catch (err) {
      setError(err.message);
    }
  }, [quizId]);

  useEffect(() => {
    load();
  }, [load]);

  const questions = quiz?.questions || [];
  const answeredCount = questions.filter((q) => answers[q.id] !== undefined).length;
  const backTo = courseId ? `/learner/player/${courseId}?quiz=${quizId}` : '/learner/my-learning';

  const submit = async () => {
    setConfirmOpen(false);
    setSubmitting(true);
    setError('');
    try {
      const attempt = await learnerService.submitQuiz(quizId, answers);
      setResult(attempt);
      setAttempts((list) => [attempt, ...list]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const retake = () => {
    setResult(null);
    setAnswers({});
    window.scrollTo({ top: 0 });
  };

  if (error && !quiz) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <ErrorMessage message={error} onRetry={load} />
        <Link to={backTo} className="text-sm font-medium text-burgundy hover:underline">
          ← Back to course
        </Link>
      </div>
    );
  }
  if (!quiz) return <Loader fullPage />;

  const best = attempts.reduce((max, a) => Math.max(max, a.score ?? 0), 0);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link to={backTo} className="text-sm text-brown-muted hover:text-burgundy">
          ← Back to course
        </Link>
        <h1 className="mt-1 text-2xl font-semibold text-brown-soft">{quiz.title}</h1>
        <p className="mt-1 text-sm text-brown-muted">
          {questions.length} questions · Pass mark {quiz.passing_score}%
          {attempts.length > 0 && ` · Best score ${best}%`}
        </p>
      </div>

      {result ? (
        <Card className="text-center">
          <Badge tone={result.passed ? 'success' : 'warning'}>{result.passed ? 'Passed' : 'Not passed yet'}</Badge>
          <p className="mt-3 text-4xl font-semibold text-brown-soft">{result.score}%</p>
          <p className="mt-1 text-sm text-brown-muted">
            {result.correct_count ?? '–'} of {result.total_questions ?? questions.length} correct
          </p>
          <p className="mx-auto mt-3 max-w-md text-sm text-brown-soft">
            {result.passed
              ? 'Good work. You can move on to the next part of the course.'
              : `You need ${quiz.passing_score}% to pass. Review the lectures and try again.`}
          </p>
          <div className="mt-6 flex justify-center gap-2">
            <Button variant="secondary" onClick={retake}>
              Try again
            </Button>
            <Button to={backTo}>Back to course</Button>
          </div>
        </Card>
      ) : questions.length === 0 ? (
        <Card className="text-center text-sm text-brown-muted">This quiz doesn't have any questions yet.</Card>
      ) : (
        <>
          <ol className="space-y-4">
            {questions.map((question, index) => (
              <li key={question.id}>
                <Card>
                  <fieldset>
                    <legend className="text-sm font-medium text-brown-soft">
                      <span className="mr-2 text-brown-muted">{index + 1}.</span>
                      {question.prompt}
                    </legend>
                    <div className="mt-3 space-y-2">
                      {optionEntries(question.options).map(([value, label]) => {
                        const checked = answers[question.id] === value;
                        return (
                          <label
                            key={value}
                            className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors ${
                              checked ? 'border-burgundy bg-burgundy/5' : 'border-mocha-border hover:bg-mocha-surface'
                            }`}
                          >
                            <input
                              type="radio"
                              name={question.id}
                              value={value}
                              checked={checked}
                              onChange={() => setAnswers((a) => ({ ...a, [question.id]: value }))}
                              className="h-4 w-4 border-mocha-border text-burgundy focus:ring-burgundy/30"
                            />
                            <span className="text-brown-soft">{label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                </Card>
              </li>
            ))}
          </ol>

          <ErrorMessage message={error} />

          <div className="sticky bottom-4 flex items-center justify-between gap-3 rounded-xl border border-mocha-border bg-white px-4 py-3 shadow-warm-md">
            <span className="text-sm text-brown-muted">
              {answeredCount} of {questions.length} answered
            </span>
            <Button
              onClick={() => (answeredCount < questions.length ? setConfirmOpen(true) : submit())}
              loading={submitting}
              disabled={answeredCount === 0}
            >
              Submit answers
            </Button>
          </div>
        </>
      )}

      {attempts.length > 0 && (
        <Card>
          <h2 className="text-sm font-semibold text-brown-soft">Your attempts</h2>
          <ul className="mt-3 divide-y divide-mocha-border text-sm">
            {attempts.map((attempt, i) => (
              <li key={attempt.id || i} className="flex items-center justify-between py-2">
                <span className="text-brown-muted">{formatDateTime(attempt.attempted_at)}</span>
                <span className="flex items-center gap-2">
                  <span className="font-medium text-brown-soft">{attempt.score}%</span>
                  <Badge tone={attempt.passed ? 'success' : 'neutral'}>
                    {attempt.passed ? 'Passed' : 'Not passed'}
                  </Badge>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <ConfirmDialog
        isOpen={confirmOpen}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={submit}
        title="Submit with unanswered questions?"
        message={`You've answered ${answeredCount} of ${questions.length} questions. Unanswered questions count as wrong.`}
        confirmLabel="Submit anyway"
        variant="primary"
      />
    </div>
  );
}
