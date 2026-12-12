import React from 'react';
import { Link } from 'react-router-dom';
import PageContainer from '../../components/layout/PageContainer';

export default function About() {
  return (
    <PageContainer title="About LearnSpace" className="max-w-3xl">
      <div className="space-y-5 text-base leading-8 text-brown-soft">
        <p>
          LearnSpace is a place to take structured courses and come away with something to show for it. Each course is
          built by an instructor from video lectures, quizzes and assignments, and is reviewed by our team before it is
          published.
        </p>
        <p>
          As a learner you can follow lectures at your own pace, keep notes pinned to moments in a video, ask the
          instructor questions, and track your progress across every course. When you finish, you get a certificate with
          a public link that anyone can use to check it.
        </p>
        <p>
          Instructors get tools to plan a curriculum, upload content, build quizzes, grade assignments and see how their
          learners are doing.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link to="/courses" className="btn-primary">
            Browse courses
          </Link>
          <Link to="/register?role=instructor" className="btn-secondary">
            Teach a course
          </Link>
        </div>
      </div>
    </PageContainer>
  );
}
