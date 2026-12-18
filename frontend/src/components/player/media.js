/** Works out how to show a lecture's content_url. */
export function mediaKind(url) {
  if (!url) return { kind: 'none' };
  const clean = url.split('?')[0].toLowerCase();

  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/i);
  if (yt) return { kind: 'embed', src: `https://www.youtube-nocookie.com/embed/${yt[1]}` };

  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vimeo) return { kind: 'embed', src: `https://player.vimeo.com/video/${vimeo[1]}` };

  if (/\.(mp4|webm|ogg|ogv|mov|m4v)$/.test(clean)) return { kind: 'video', src: url };
  if (/\.pdf$/.test(clean)) return { kind: 'pdf', src: url };
  if (/\.(mp3|wav|m4a|aac)$/.test(clean)) return { kind: 'audio', src: url };
  // Uploaded lecture videos are served through the API's /files route without a clear extension.
  if (url.includes('/files/') || url.includes('lecture_video')) return { kind: 'video', src: url };
  return { kind: 'link', src: url };
}
