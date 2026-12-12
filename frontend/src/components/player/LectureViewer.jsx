import React, { forwardRef, useEffect, useRef } from 'react';
import { mediaKind } from './media';
import Icon from '../common/Icon';

/**
 * Shows a lecture's content. For native video it reports the position (for notes and resume)
 * and calls onEnded so the lecture can be marked complete automatically.
 */
const LectureViewer = forwardRef(function LectureViewer({ lecture, locked, onEnded, onPosition }, videoRef) {
  const media = mediaKind(lecture?.content_url);
  const lastSaved = useRef(0);

  useEffect(() => {
    lastSaved.current = 0;
  }, [lecture?.id]);

  const frame = 'aspect-video w-full overflow-hidden rounded-xl bg-[#1f1a17]';

  if (locked) {
    return (
      <div className={`${frame} flex flex-col items-center justify-center gap-2 p-6 text-center text-white/80`}>
        <Icon name="shield" className="h-8 w-8" />
        <p className="text-sm">Enroll in this course to watch this lecture.</p>
      </div>
    );
  }

  if (media.kind === 'none') {
    return (
      <div className={`${frame} flex flex-col items-center justify-center gap-2 p-6 text-center text-white/80`}>
        <Icon name="video" className="h-8 w-8" />
        <p className="text-sm">The instructor hasn't added content to this lecture yet.</p>
      </div>
    );
  }

  if (media.kind === 'video') {
    return (
      <video
        key={lecture.id}
        ref={videoRef}
        src={media.src}
        controls
        playsInline
        preload="metadata"
        className={frame}
        onEnded={onEnded}
        onPause={(e) => onPosition?.(e.currentTarget.currentTime)}
        onTimeUpdate={(e) => {
          const t = e.currentTarget.currentTime;
          if (Math.abs(t - lastSaved.current) >= 15) {
            lastSaved.current = t;
            onPosition?.(t);
          }
        }}
      >
        Your browser cannot play this video. <a href={media.src}>Download it</a> instead.
      </video>
    );
  }

  if (media.kind === 'embed') {
    return (
      <iframe
        key={lecture.id}
        src={media.src}
        title={lecture.title}
        className={frame}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture"
        allowFullScreen
      />
    );
  }

  if (media.kind === 'pdf') {
    return (
      <iframe
        key={lecture.id}
        src={media.src}
        title={lecture.title}
        className="h-[70vh] w-full rounded-xl border border-mocha-border bg-white"
      />
    );
  }

  if (media.kind === 'audio') {
    return (
      <div className="rounded-xl border border-mocha-border bg-white p-6">
        <audio key={lecture.id} src={media.src} controls className="w-full" onEnded={onEnded} />
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-mocha-border bg-white p-10 text-center">
      <Icon name="external" className="h-7 w-7 text-brown-muted" />
      <p className="text-sm text-brown-muted">This lecture opens on another site.</p>
      <a href={media.src} target="_blank" rel="noopener noreferrer" className="btn-primary">
        Open lecture
      </a>
    </div>
  );
});

export default LectureViewer;
