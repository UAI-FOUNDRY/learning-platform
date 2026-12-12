import React, { useCallback, useEffect, useState } from 'react';
import { learnerService } from '../../services/learnerService';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import Icon from '../../components/common/Icon';
import { formatDate } from '../../utils/formatDate';

function CertificateCard({ certificate }) {
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const verifyUrl = `${window.location.origin}/verify/${certificate.verification_code}`;
  const revoked = certificate.status === 'revoked';

  const download = async () => {
    setDownloading(true);
    setError('');
    try {
      const blob = await learnerService.downloadCertificatePdf(certificate.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `certificate-${(certificate.course_title || 'course').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(err.message);
    } finally {
      setDownloading(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(verifyUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Could not copy. The link is: ' + verifyUrl);
    }
  };

  return (
    <Card className="flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-amber-800">
          <Icon name="award" />
        </span>
        {revoked ? <Badge tone="danger">Revoked</Badge> : <Badge tone="success">Valid</Badge>}
      </div>
      <h2 className="mt-4 font-semibold leading-snug text-brown-soft">{certificate.course_title}</h2>
      <p className="mt-1 text-sm text-brown-muted">
        Issued {formatDate(certificate.issued_at, { year: 'numeric', month: 'long', day: 'numeric' })}
      </p>
      <p className="mt-3 font-mono text-xs text-brown-muted">ID {certificate.verification_code}</p>
      {revoked && certificate.revoked_reason && (
        <p className="mt-2 text-xs text-red-700">{certificate.revoked_reason}</p>
      )}
      {error && <p className="mt-2 text-xs text-red-700">{error}</p>}
      <div className="mt-auto flex flex-wrap gap-2 pt-5">
        <Button size="sm" onClick={download} loading={downloading} disabled={revoked}>
          <Icon name="download" className="h-4 w-4" /> PDF
        </Button>
        <Button size="sm" variant="secondary" onClick={copy} disabled={revoked}>
          <Icon name="link" className="h-4 w-4" /> {copied ? 'Copied' : 'Copy verify link'}
        </Button>
      </div>
    </Card>
  );
}

export default function Certificates() {
  const [certificates, setCertificates] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setCertificates(await learnerService.getCertificates());
    } catch (err) {
      setError(err.message);
      setCertificates([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (certificates === null) return <Loader fullPage />;

  return (
    <PageContainer title="Certificates" subtitle="Certificates are issued automatically when you finish a course.">
      <ErrorMessage message={error} onRetry={load} />
      {certificates.length === 0 && !error ? (
        <Card>
          <EmptyState
            icon={<Icon name="award" />}
            title="No certificates yet"
            description="Finish every lecture in a course to earn its certificate."
            action={
              <Button to="/learner/my-learning" variant="secondary">
                Go to my learning
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {certificates.map((c) => (
            <CertificateCard key={c.id} certificate={c} />
          ))}
        </div>
      )}
    </PageContainer>
  );
}
