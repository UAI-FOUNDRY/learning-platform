import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { learnerService } from '../../services/learnerService';
import Loader from '../../components/common/Loader';
import Icon from '../../components/common/Icon';
import { formatDate } from '../../utils/formatDate';

/** Public page anyone can open to check a certificate's verification code. */
export default function VerifyCertificate() {
  const { code } = useParams();
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    learnerService
      .verifyCertificate(code)
      .then(setResult)
      .catch((err) => setError(err.status === 404 ? 'No certificate exists with this ID.' : err.message));
  }, [code]);

  return (
    <div className="px-4 py-16">
      <div className="mx-auto max-w-lg rounded-2xl border border-mocha-border bg-mocha-card p-8 text-center shadow-warm-md">
        {!result && !error && <Loader />}
        {error && (
          <>
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-700">
              <Icon name="alert" />
            </span>
            <h1 className="mt-4 font-serif text-2xl font-semibold text-brown-soft">Certificate not found</h1>
            <p className="mt-2 text-sm text-brown-muted">{error}</p>
          </>
        )}
        {result && (
          <>
            <span
              className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${
                result.valid ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
              }`}
            >
              <Icon name={result.valid ? 'checkCircle' : 'alert'} />
            </span>
            <h1 className="mt-4 font-serif text-2xl font-semibold text-brown-soft">
              {result.valid ? 'Valid certificate' : 'This certificate was revoked'}
            </h1>
            <dl className="mt-6 space-y-3 text-left text-sm">
              <div className="flex justify-between gap-4 border-b border-mocha-border pb-3">
                <dt className="text-brown-muted">Awarded to</dt>
                <dd className="font-medium text-brown-soft">{result.learner_name}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-mocha-border pb-3">
                <dt className="text-brown-muted">Course</dt>
                <dd className="text-right font-medium text-brown-soft">{result.course_title}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-mocha-border pb-3">
                <dt className="text-brown-muted">Issued</dt>
                <dd className="text-brown-soft">
                  {formatDate(result.issued_at, { year: 'numeric', month: 'long', day: 'numeric' })}
                </dd>
              </div>
              {result.revoked_at && (
                <div className="flex justify-between gap-4 border-b border-mocha-border pb-3">
                  <dt className="text-brown-muted">Revoked</dt>
                  <dd className="text-brown-soft">{formatDate(result.revoked_at)}</dd>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <dt className="text-brown-muted">Certificate ID</dt>
                <dd className="font-mono text-xs text-brown-soft">{result.verification_code}</dd>
              </div>
            </dl>
          </>
        )}
        <Link to="/" className="mt-8 inline-block text-sm font-medium text-burgundy hover:underline">
          Go to LearnSpace
        </Link>
      </div>
    </div>
  );
}
