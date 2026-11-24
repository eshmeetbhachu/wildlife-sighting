import { useState } from 'react';
import type { Sighting } from '../../types';

// the phone's share sheet where there is one (whatsapp, x...), otherwise copies the link.
// /s/<id> links show a photo preview when pasted into x or whatsapp
export function ShareButton({
  sighting,
  className = '',
}: {
  sighting: Sighting;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const name = sighting.species?.commonName ?? 'a sighting that needs an ID';
  const url = `${window.location.origin}/s/${sighting.id}`;

  async function share() {
    if (navigator.share) {
      // closing the share sheet throws, which is fine
      await navigator.share({ title: `Spotted: ${name}`, url }).catch(() => {});
      return;
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this link', url);
    }
  }

  return (
    <button
      onClick={share}
      className={`inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm font-medium hover:bg-accent-soft ${className}`}
    >
      <svg
        viewBox="0 0 20 20"
        className="size-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        aria-hidden
      >
        <path d="M10 3v10M6 7l4-4 4 4M4 12v4h12v-4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {copied ? 'Link copied' : 'Share'}
    </button>
  );
}
