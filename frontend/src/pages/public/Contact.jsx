import React from 'react';
import { Link } from 'react-router-dom';
import PageContainer from '../../components/layout/PageContainer';
import { usePublicSettings } from '../../hooks/usePublicSettings';

export default function Contact() {
  const settings = usePublicSettings();
  const email = settings['general.support_email'];

  return (
    <PageContainer title="Contact us" className="max-w-3xl">
      <div className="space-y-8 text-brown-soft">
        <section className="rounded-xl border border-mocha-border bg-white p-6">
          <h2 className="font-semibold">Support</h2>
          {email ? (
            <p className="mt-2 text-sm leading-6 text-brown-muted">
              Email us at{' '}
              <a href={`mailto:${email}`} className="font-medium text-burgundy hover:underline">
                {email}
              </a>
              .
            </p>
          ) : (
            <p className="mt-2 text-sm leading-6 text-brown-muted">
              A support address hasn't been published yet. Administrators can add one under Settings → General.
            </p>
          )}
        </section>
        <section className="rounded-xl border border-mocha-border bg-white p-6">
          <h2 className="font-semibold">Questions about a course?</h2>
          <p className="mt-2 text-sm leading-6 text-brown-muted">
            Use the Q&amp;A tab inside the course player. Your question goes straight to the instructor and other
            learners can answer too.
          </p>
        </section>
        <section className="rounded-xl border border-mocha-border bg-white p-6">
          <h2 className="font-semibold">Want to teach?</h2>
          <p className="mt-2 text-sm leading-6 text-brown-muted">
            <Link to="/register?role=instructor" className="font-medium text-burgundy hover:underline">
              Create an instructor account
            </Link>{' '}
            and start building your first course. It'll be reviewed before it goes live.
          </p>
        </section>
      </div>
    </PageContainer>
  );
}
