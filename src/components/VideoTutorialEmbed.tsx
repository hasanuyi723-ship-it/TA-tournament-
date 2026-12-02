import React from 'react';
import { ExternalLink, Video } from 'lucide-react';

interface VideoTutorialEmbedProps {
  url?: string;
  title?: string;
}

function extractYouTubeEmbedUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    if (parsed.hostname.includes('youtu.be')) {
      const id = parsed.pathname.replace('/', '');
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (parsed.hostname.includes('youtube.com')) {
      if (parsed.pathname.startsWith('/embed/')) return raw;
      const v = parsed.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v}`;
      if (parsed.pathname.startsWith('/shorts/')) {
        const id = parsed.pathname.replace('/shorts/', '').split('/')[0];
        return id ? `https://www.youtube.com/embed/${id}` : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export const VideoTutorialEmbed: React.FC<VideoTutorialEmbedProps> = ({ url, title = 'Tutorial Video' }) => {
  const cleanUrl = (url || '').trim();
  if (!cleanUrl) return null;

  const ytUrl = extractYouTubeEmbedUrl(cleanUrl);
  const isDirectVideo =
    cleanUrl.startsWith('/api/media/') ||
    /\.(mp4|webm|mov)(\?.*)?$/i.test(cleanUrl);

  if (ytUrl) {
    return (
      <div className="rounded-xl overflow-hidden border border-zinc-800 bg-black aspect-video w-full">
        <iframe
          src={ytUrl}
          title={title}
          className="w-full h-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
    );
  }

  if (isDirectVideo) {
    return (
      <div className="rounded-xl overflow-hidden border border-zinc-800 bg-black w-full">
        <video src={cleanUrl} controls playsInline className="w-full max-h-60 bg-black" />
      </div>
    );
  }

  return (
    <a
      href={cleanUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="w-full rounded-xl border border-red-800/60 bg-red-950/25 hover:bg-red-950/45 px-4 py-2.5 text-xs font-bold text-red-200 inline-flex items-center justify-between gap-2"
    >
      <span className="inline-flex items-center gap-2">
        <Video className="w-4 h-4 text-red-400" />
        <span>Watch {title}</span>
      </span>
      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
    </a>
  );
};
