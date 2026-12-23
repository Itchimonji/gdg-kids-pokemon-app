interface TreatIconProps {
  treatId: string;
  iconKind?: string;
}

export function TreatIcon({ treatId, iconKind }: TreatIconProps) {
  if (iconKind) {
    switch (iconKind) {
      case 'berry-pink':
        return (
          <svg viewBox="0 0 48 48" className="treat-svg" aria-hidden="true">
            <path d="M24 11c3-5 8-5 10-2-2 4-7 5-10 2Z" fill="#16a34a" />
            <path d="M24 11c-3-5-8-5-10-2 2 4 7 5 10 2Z" fill="#22c55e" />
            <path d="M24 13c8 0 13 6 13 13 0 8-8 14-13 15-5-1-13-7-13-15 0-7 5-13 13-13Z" fill="#ec4899" />
            <circle cx="19" cy="22" r="3.6" fill="#fbcfe8" opacity="0.8" />
          </svg>
        );
      case 'berry-red':
        return (
          <svg viewBox="0 0 48 48" className="treat-svg" aria-hidden="true">
            <path d="M24 11c2-5 8-5 10-2-2 4-7 5-10 2Z" fill="#16a34a" />
            <circle cx="24" cy="27" r="14" fill="#ef4444" />
            <circle cx="19" cy="22" r="4" fill="#fca5a5" opacity="0.8" />
          </svg>
        );
      case 'berry-green':
        return (
          <svg viewBox="0 0 48 48" className="treat-svg" aria-hidden="true">
            <path d="M24 10c2-5 8-5 9-2-2 4-6 5-9 2Z" fill="#15803d" />
            <circle cx="19" cy="29" r="9" fill="#22c55e" />
            <circle cx="29" cy="29" r="9" fill="#16a34a" />
            <circle cx="24" cy="21" r="9" fill="#4ade80" />
            <circle cx="21" cy="18" r="2.8" fill="#dcfce7" opacity="0.85" />
          </svg>
        );
      case 'berry-yellow':
        return (
          <svg viewBox="0 0 48 48" className="treat-svg" aria-hidden="true">
            <path d="M24 11c2-5 8-5 9-2-2 4-6 5-9 2Z" fill="#16a34a" />
            <ellipse cx="24" cy="27" rx="13" ry="14" fill="#facc15" />
            <circle cx="19" cy="22" r="4" fill="#fef9c3" opacity="0.85" />
          </svg>
        );
      case 'berry-purple':
        return (
          <svg viewBox="0 0 48 48" className="treat-svg" aria-hidden="true">
            <path d="M24 11c2-5 8-5 9-2-2 4-6 5-9 2Z" fill="#16a34a" />
            <circle cx="24" cy="27" r="14" fill="#7c3aed" />
            <circle cx="19" cy="22" r="4" fill="#c4b5fd" opacity="0.8" />
          </svg>
        );
      case 'star-berry':
        return (
          <svg viewBox="0 0 48 48" className="treat-svg" aria-hidden="true">
            <circle cx="24" cy="26" r="14" fill="#94a3b8" stroke="#475569" strokeWidth="2.5" />
            <path d="M24 14l3 6.5 7 1-5 5 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5-5 7-1 3-6.5Z" fill="#f8fafc" />
          </svg>
        );
      case 'candycane':
        return (
          <svg viewBox="0 0 48 48" className="treat-svg" aria-hidden="true">
            <path d="M20 40V18a7 7 0 0 1 14 0" fill="none" stroke="#ffffff" strokeWidth="7" strokeLinecap="round" />
            <path d="M20 40V18a7 7 0 0 1 14 0" fill="none" stroke="#dc2626" strokeWidth="7" strokeLinecap="round" strokeDasharray="5 6" />
            <path d="M20 40V18a7 7 0 0 1 14 0" fill="none" stroke="#991b1b" strokeWidth="1" opacity="0.25" />
          </svg>
        );
      case 'cookie':
        return (
          <svg viewBox="0 0 48 48" className="treat-svg" aria-hidden="true">
            <circle cx="24" cy="24" r="15" fill="#d97706" stroke="#92400e" strokeWidth="2" />
            <circle cx="18" cy="19" r="2.6" fill="#78350f" />
            <circle cx="29" cy="18" r="2.2" fill="#78350f" />
            <circle cx="23" cy="27" r="2.8" fill="#78350f" />
            <circle cx="31" cy="29" r="2.2" fill="#78350f" />
            <circle cx="16" cy="30" r="2" fill="#78350f" />
          </svg>
        );
      case 'chocolate':
        return (
          <svg viewBox="0 0 48 48" className="treat-svg" aria-hidden="true">
            <rect x="11" y="9" width="26" height="30" rx="4" fill="#78350f" />
            <rect x="14" y="12" width="9" height="8" rx="1.5" fill="#92400e" />
            <rect x="25" y="12" width="9" height="8" rx="1.5" fill="#92400e" />
            <rect x="14" y="22" width="9" height="8" rx="1.5" fill="#92400e" />
            <rect x="25" y="22" width="9" height="8" rx="1.5" fill="#92400e" />
            <rect x="9" y="28" width="30" height="12" rx="3" fill="#dc2626" />
          </svg>
        );
      case 'milk':
        return (
          <svg viewBox="0 0 48 48" className="treat-svg" aria-hidden="true">
            <path d="M18 8h12l-1 6 5 7v17a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4V21l5-7-1-6Z" fill="#f8fafc" stroke="#0284c7" strokeWidth="2.5" />
            <rect x="16" y="23" width="16" height="9" rx="2" fill="#38bdf8" />
            <rect x="17" y="6" width="14" height="4" rx="2" fill="#ef4444" />
          </svg>
        );
      case 'cocoa':
        return (
          <svg viewBox="0 0 48 48" className="treat-svg" aria-hidden="true">
            <path d="M33 20h4a4 4 0 0 1 0 8h-4" fill="none" stroke="#dc2626" strokeWidth="4" />
            <rect x="10" y="16" width="24" height="22" rx="5" fill="#dc2626" />
            <ellipse cx="22" cy="17" rx="10" ry="3.5" fill="#78350f" />
            <circle cx="19" cy="16.5" r="2.3" fill="#ffffff" />
            <circle cx="25" cy="17" r="2" fill="#ffffff" />
            <path d="M18 11c0-2 2-3 2-5M25 11c0-2 2-3 2-5" stroke="#cbd5e1" strokeWidth="2" strokeLinecap="round" fill="none" />
          </svg>
        );
      case 'icecream':
        return (
          <svg viewBox="0 0 48 48" className="treat-svg" aria-hidden="true">
            <path d="M17 24h14l-7 19-7-19Z" fill="#f59e0b" />
            <circle cx="24" cy="18" r="10" fill="#e0f2fe" stroke="#38bdf8" strokeWidth="2" />
            <circle cx="24" cy="10" r="3" fill="#ef4444" />
          </svg>
        );
      case 'mochi':
        return (
          <svg viewBox="0 0 48 48" className="treat-svg" aria-hidden="true">
            <ellipse cx="24" cy="30" rx="15" ry="9" fill="#e0e7ff" stroke="#6366f1" strokeWidth="2" />
            <ellipse cx="24" cy="21" rx="11" ry="7.5" fill="#f8fafc" stroke="#818cf8" strokeWidth="2" />
            <circle cx="20" cy="20" r="1.4" fill="#1e293b" />
            <circle cx="28" cy="20" r="1.4" fill="#1e293b" />
          </svg>
        );
      case 'heart-candy':
        return (
          <svg viewBox="0 0 48 48" className="treat-svg" aria-hidden="true">
            <path d="M24 39S9 30 9 19.5A8.5 8.5 0 0 1 24 14a8.5 8.5 0 0 1 15 5.5C39 30 24 39 24 39Z" fill="#e11d48" />
            <path d="M16 18a4 4 0 0 1 4-3" stroke="#fecdd3" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          </svg>
        );
      case 'waffle':
        return (
          <svg viewBox="0 0 48 48" className="treat-svg" aria-hidden="true">
            <rect x="9" y="10" width="30" height="28" rx="6" fill="#f59e0b" stroke="#b45309" strokeWidth="2.5" />
            <path d="M19 10v28M29 10v28M9 19h30M9 29h30" stroke="#d97706" strokeWidth="2.5" />
            <rect x="19" y="19" width="10" height="10" rx="2" fill="#fef08a" />
          </svg>
        );
      case 'stollen':
        return (
          <svg viewBox="0 0 48 48" className="treat-svg" aria-hidden="true">
            <ellipse cx="24" cy="30" rx="17" ry="10" fill="#b45309" />
            <path d="M9 27c3-9 27-9 30 0-5 4-25 4-30 0Z" fill="#f8fafc" />
            <circle cx="17" cy="31" r="2" fill="#ef4444" />
            <circle cx="29" cy="32" r="2" fill="#22c55e" />
            <circle cx="23" cy="33" r="1.8" fill="#facc15" />
          </svg>
        );
      case 'cake':
        return (
          <svg viewBox="0 0 48 48" className="treat-svg" aria-hidden="true">
            <rect x="10" y="21" width="28" height="17" rx="4" fill="#fca5a5" stroke="#dc2626" strokeWidth="2" />
            <path d="M10 24c3 3 6-2 9 0s6-2 9 0 6-2 10 0v-4H10v4Z" fill="#ffffff" />
            <circle cx="18" cy="17" r="3.5" fill="#dc2626" />
            <circle cx="30" cy="17" r="3.5" fill="#dc2626" />
            <circle cx="24" cy="13" r="4" fill="#ef4444" />
          </svg>
        );
      case 'star-candy':
        return (
          <svg viewBox="0 0 48 48" className="treat-svg" aria-hidden="true">
            <path d="M24 5l5.4 11.4 12.6 1.6-9.2 8.8 2.3 12.6L24 33.4 12.9 39.4l2.3-12.6L6 18l12.6-1.6L24 5Z" fill="#facc15" stroke="#b45309" strokeWidth="2.5" strokeLinejoin="round" />
            <circle cx="24" cy="24" r="4" fill="#fef9c3" />
          </svg>
        );
      default:
        break;
    }
  }

  switch (treatId) {
    case 'oran-berry':
      return (
        <svg viewBox="0 0 48 48" className="treat-svg" aria-hidden="true">
          <path d="M24 11c2-5 8-6 10-3-2 4-7 6-10 3Z" fill="#16a34a" />
          <path d="M24 11c-2-5-8-6-10-3 2 4 7 6 10 3Z" fill="#22c55e" />
          <circle cx="24" cy="27" r="14" fill="#2563eb" />
          <circle cx="19" cy="22" r="4" fill="#60a5fa" opacity="0.7" />
        </svg>
      );
    case 'poke-puff':
      return (
        <svg viewBox="0 0 48 48" className="treat-svg" aria-hidden="true">
          <path d="M12 26h24l-3 14H15l-3-14Z" fill="#fbbf24" />
          <path d="M10 26c0-7 6-11 14-11s14 4 14 11H10Z" fill="#f472b6" />
          <path d="M16 18c0-4 3.5-7 8-7s8 3 8 7H16Z" fill="#fbcfe8" />
          <circle cx="24" cy="9" r="3.5" fill="#ef4444" />
        </svg>
      );
    case 'golden-razz':
      return (
        <svg viewBox="0 0 48 48" className="treat-svg" aria-hidden="true">
          <path d="M24 10l-4-6h8l-4 6Z" fill="#16a34a" />
          <circle cx="24" cy="20" r="6" fill="#f59e0b" />
          <circle cx="17" cy="25" r="6" fill="#fbbf24" />
          <circle cx="31" cy="25" r="6" fill="#f59e0b" />
          <circle cx="20" cy="33" r="6" fill="#fbbf24" />
          <circle cx="28" cy="33" r="6" fill="#f59e0b" />
          <circle cx="24" cy="27" r="6" fill="#fde047" />
        </svg>
      );
    case 'rare-candy':
      return (
        <svg viewBox="0 0 48 48" className="treat-svg" aria-hidden="true">
          <path d="M7 18l8 6-8 6V18Z" fill="#06b6d4" />
          <path d="M41 18l-8 6 8 6V18Z" fill="#06b6d4" />
          <rect x="14" y="13" width="20" height="22" rx="10" fill="#22d3ee" />
          <path d="M18 20c2-3 8-3 12 0" stroke="#cffafe" strokeWidth="3" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'malasada':
      return (
        <svg viewBox="0 0 48 48" className="treat-svg" aria-hidden="true">
          <circle cx="24" cy="25" r="14" fill="#ea580c" />
          <circle cx="24" cy="25" r="10.5" fill="#fb923c" />
          <circle cx="20" cy="20" r="2" fill="#ffedd5" />
          <circle cx="29" cy="22" r="1.8" fill="#ffedd5" />
          <circle cx="24" cy="30" r="2.2" fill="#ffedd5" />
          <circle cx="17" cy="28" r="1.5" fill="#ffedd5" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 48 48" className="treat-svg" aria-hidden="true">
          <ellipse cx="24" cy="31" rx="17" ry="10" fill="#e2e8f0" />
          <ellipse cx="24" cy="29" rx="14" ry="7.5" fill="#dc2626" />
          <path d="M16 26c1-6 6-10 11-9 3 1 5 4 5 8-5 2-11 2-16 1Z" fill="#f8fafc" />
          <circle cx="17" cy="30" r="2" fill="#fbbf24" />
          <circle cx="28" cy="32" r="2" fill="#f97316" />
          <circle cx="22" cy="33" r="1.6" fill="#22c55e" />
        </svg>
      );
  }
}

export function PokeballIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <circle cx="20" cy="20" r="18" fill="#ef4444" stroke="#1e293b" strokeWidth="3" />
      <path d="M2 20a18 18 0 0 0 36 0Z" fill="#ffffff" stroke="#1e293b" strokeWidth="3" />
      <line x1="2" y1="20" x2="38" y2="20" stroke="#1e293b" strokeWidth="3.5" />
      <circle cx="20" cy="20" r="6" fill="#ffffff" stroke="#1e293b" strokeWidth="3" />
      <circle cx="20" cy="20" r="2.6" fill="#38bdf8" />
    </svg>
  );
}

export function FlagEnIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
      <rect width="24" height="16" rx="2" fill="#1e3a8a" />
      <path d="M0 0l24 16M24 0L0 16" stroke="#ffffff" strokeWidth="3.2" />
      <path d="M0 0l24 16M24 0L0 16" stroke="#dc2626" strokeWidth="1.6" />
      <path d="M12 0v16M0 8h24" stroke="#ffffff" strokeWidth="5" />
      <path d="M12 0v16M0 8h24" stroke="#dc2626" strokeWidth="2.8" />
    </svg>
  );
}

export function FlagDeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
      <rect width="24" height="5.34" y="0" fill="#111827" />
      <rect width="24" height="5.34" y="5.33" fill="#dc2626" />
      <rect width="24" height="5.34" y="10.66" fill="#facc15" />
    </svg>
  );
}

export function GlobeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3c2.8 2.6 4.2 5.6 4.2 9s-1.4 6.4-4.2 9c-2.8-2.6-4.2-5.6-4.2-9s1.4-6.4 4.2-9Z" />
    </svg>
  );
}

export function SpeakerIcon({ muted = false, className }: { muted?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5L6 9H3v6h3l5 4V5Z" fill="currentColor" />
      {muted ? (
        <>
          <line x1="16" y1="9" x2="21" y2="15" />
          <line x1="21" y1="9" x2="16" y2="15" />
        </>
      ) : (
        <>
          <path d="M15.5 8.5a5 5 0 0 1 0 7" />
          <path d="M18.5 5.5a9 9 0 0 1 0 13" />
        </>
      )}
    </svg>
  );
}

export function SparkleIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12 2l2.1 6.1L20 10.2l-5.9 2.1L12 18.4l-2.1-6.1L4 10.2l5.9-2.1L12 2Z" />
      <path d="M19 15l.9 2.4L22 18.3l-2.1.9L19 21.6l-.9-2.4L16 18.3l2.1-.9L19 15Z" opacity="0.85" />
    </svg>
  );
}

export function LevelDownIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 5v12" />
      <path d="M6.5 12.5 12 18l5.5-5.5" />
    </svg>
  );
}

export function ResetLevelIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 12a8 8 0 1 0 2.3-5.6L4 8.7" />
      <path d="M4 4.5v4.2h4.2" />
    </svg>
  );
}

export function PlayToyIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12 2.5 14.8 8l6.1.9-4.4 4.3 1 6.1L12 16.4l-5.5 2.9 1-6.1-4.4-4.3 6.1-.9L12 2.5Z" />
    </svg>
  );
}

export function GridIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <rect x="3" y="3" width="8" height="8" rx="2.2" />
      <rect x="13" y="3" width="8" height="8" rx="2.2" />
      <rect x="3" y="13" width="8" height="8" rx="2.2" />
      <rect x="13" y="13" width="8" height="8" rx="2.2" />
    </svg>
  );
}

export function ChevronIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function EvoSparkIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 19V6" />
      <path d="m7 11 5-5 5 5" />
    </svg>
  );
}

export function FeedTabIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      <path d="M18 9c1.8-4.5 6.8-5.4 8.5-2.6-1.8 3.6-6.2 5.2-8.5 2.6Z" fill="#16a34a" />
      <path d="M18 9c-1.8-4.5-6.8-5.4-8.5-2.6 1.8 3.6 6.2 5.2 8.5 2.6Z" fill="#22c55e" />
      <circle cx="18" cy="21" r="11" fill="#2563eb" stroke="#1e3a8a" strokeWidth="1.6" />
      <circle cx="13.8" cy="17" r="3.3" fill="#93c5fd" opacity="0.85" />
    </svg>
  );
}

export function CameraTabIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      <path d="M12.5 10.5 14.8 7h6.4l2.3 3.5H12.5Z" fill="#475569" />
      <rect x="4" y="10" width="28" height="20" rx="5.5" fill="#334155" stroke="#0f172a" strokeWidth="1.5" />
      <circle cx="18" cy="20" r="6.8" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="2.2" />
      <circle cx="15.8" cy="17.8" r="2" fill="#ffffff" opacity="0.85" />
      <circle cx="26.5" cy="14.5" r="2" fill="#facc15" />
    </svg>
  );
}

export function PokedexTabIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      <rect x="7" y="4" width="22" height="28" rx="4.5" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.6" />
      <circle cx="13" cy="10.5" r="3.6" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.8" />
      <circle cx="20" cy="9.2" r="1.4" fill="#facc15" />
      <circle cx="24" cy="9.2" r="1.4" fill="#4ade80" />
      <rect x="10.5" y="16.5" width="15" height="9.5" rx="2" fill="#e0f2fe" stroke="#334155" strokeWidth="1.3" />
      <path d="M12.5 28.6h6" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" />
      <circle cx="24" cy="28.6" r="1.6" fill="#facc15" />
    </svg>
  );
}

export function PetHandIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M8.5 11.5V6.8a1.2 1.2 0 1 1 2.4 0V10m0-4.2a1.2 1.2 0 1 1 2.4 0V10m0-3.2a1.2 1.2 0 1 1 2.4 0V11m0-1.5a1.2 1.2 0 1 1 2.4 0v5.1c0 3.7-2.6 6.4-6.3 6.4-2.8 0-4.8-1.5-6.2-4.3l-1.5-3a1.3 1.3 0 0 1 2.1-1.5l1.6 1.5V11.5Z"
        fill="#fde68a"
        stroke="#92400e"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19.2 4.5c-.8-.9-2.2-.8-2.8.1-.6-.9-2-1-2.8-.1-.7.8-.6 2 .2 2.8L16.4 9.6l2.6-2.3c.8-.8.9-2 .2-2.8Z"
        fill="#fb7185"
      />
    </svg>
  );
}

export function MicIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
      <path d="M5 11a7 7 0 0 0 14 0" />
      <path d="M12 18v3M8.5 21h7" />
    </svg>
  );
}

export function EyeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.8" fill="currentColor" />
    </svg>
  );
}

export function HeartIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12 20.8s-7.4-4.6-9.5-9C.9 8.4 3.3 4.6 7 4.6c2 0 3.7 1.1 5 2.8 1.3-1.7 3-2.8 5-2.8 3.7 0 6.1 3.8 4.5 7.2-2.1 4.4-9.5 9-9.5 9Z" />
    </svg>
  );
}

export function StarIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12 2.3 14.9 8.2 21.4 9.1 16.7 13.7 17.8 20.2 12 17.1 6.2 20.2 7.3 13.7 2.6 9.1 9.1 8.2 12 2.3Z" />
    </svg>
  );
}

export function ShutterIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.3" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.2" fill="currentColor" />
    </svg>
  );
}

export function StopIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <rect x="6" y="6" width="12" height="12" rx="3" />
    </svg>
  );
}

export function PhotoUploadIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="3.5" />
      <circle cx="9" cy="9.5" r="1.8" fill="currentColor" stroke="none" />
      <path d="m21 15-5-5-8 8" />
    </svg>
  );
}

export function MagnifierIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      <circle cx="28" cy="28" r="17" fill="#e0f2fe" stroke="#0284c7" strokeWidth="5" />
      <circle cx="22" cy="22" r="4.5" fill="#ffffff" opacity="0.9" />
      <path d="m41 41 13 13" stroke="#334155" strokeWidth="7" strokeLinecap="round" />
    </svg>
  );
}

export function MoodIcon({ mood, className }: { mood: 'hungry' | 'happy' | 'excited'; className?: string }) {
  if (mood === 'excited') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="#fde047" stroke="#ca8a04" strokeWidth="1.8" />
        <path d="m7.2 9.2 1.2 1.2 1.2-1.2M14.4 9.2l1.2 1.2 1.2-1.2" stroke="#713f12" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        <path d="M7.5 13.5c.8 2.8 2.7 4 4.5 4s3.7-1.2 4.5-4H7.5Z" fill="#713f12" />
      </svg>
    );
  }
  if (mood === 'hungry') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="#fed7aa" stroke="#ea580c" strokeWidth="1.8" />
        <circle cx="9" cy="10" r="1.4" fill="#7c2d12" />
        <circle cx="15" cy="10" r="1.4" fill="#7c2d12" />
        <ellipse cx="12" cy="15.5" rx="2.6" ry="2" fill="#7c2d12" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#bbf7d0" stroke="#16a34a" strokeWidth="1.8" />
      <circle cx="9" cy="10" r="1.4" fill="#14532d" />
      <circle cx="15" cy="10" r="1.4" fill="#14532d" />
      <path d="M8.5 14c1 1.8 2.2 2.5 3.5 2.5s2.5-.7 3.5-2.5" stroke="#14532d" strokeWidth="1.8" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function AdventTabIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      <rect x="6" y="12" width="24" height="19" rx="3.5" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.5" />
      <rect x="15.5" y="12" width="5" height="19" fill="#facc15" />
      <rect x="5" y="9" width="26" height="5" rx="2" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.4" />
      <path d="M18 9c-2.5-5-8-5-7-1 1 2 4 2 7 1Zm0 0c2.5-5 8-5 7-1-1 2-4 2-7 1Z" fill="#facc15" stroke="#a16207" strokeWidth="1.2" />
      <text x="18" y="26.5" textAnchor="middle" fill="#7f1d1d" fontSize="9.5" fontWeight="900" fontFamily="sans-serif">24</text>
    </svg>
  );
}

export function ChristmasTreeTabIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      <rect x="15" y="27" width="6" height="6" rx="1.2" fill="#92400e" />
      <path d="M18 10 7 27h22L18 10Z" fill="#15803d" />
      <path d="M18 7 9.5 21h17L18 7Z" fill="#16a34a" />
      <path d="M18 3.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6L18 11.7l-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L18 3.5Z" fill="#facc15" />
      <circle cx="14" cy="21" r="2" fill="#ef4444" />
      <circle cx="22" cy="22" r="2" fill="#38bdf8" />
      <circle cx="18" cy="16" r="1.7" fill="#fde047" />
    </svg>
  );
}

export function LockIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2.5" fill="currentColor" opacity="0.2" />
      <rect x="5" y="11" width="14" height="10" rx="2.5" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

export function TrashBinIcon({ open = false, className }: { open?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
      <g
        style={{
          transformOrigin: '8px 11px',
          transform: open ? 'rotate(-28deg) translate(-1px, -2px)' : 'none',
          transition: 'transform 0.16s ease',
        }}
      >
        <rect x="6" y="9" width="24" height="4" rx="2" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.8" />
        <path d="M14 9V6.5a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 1 22 6.5V9" stroke="#7f1d1d" strokeWidth="2" strokeLinecap="round" />
      </g>
      <path d="M9.5 14h17l-1.4 16.5a2.5 2.5 0 0 1-2.5 2.3H13.4a2.5 2.5 0 0 1-2.5-2.3L9.5 14Z" fill="#f1f5f9" stroke="#334155" strokeWidth="2" strokeLinejoin="round" />
      <line x1="14.5" y1="18.5" x2="15" y2="28" stroke="#64748b" strokeWidth="2" strokeLinecap="round" />
      <line x1="18" y1="18.5" x2="18" y2="28" stroke="#64748b" strokeWidth="2" strokeLinecap="round" />
      <line x1="21.5" y1="18.5" x2="21" y2="28" stroke="#64748b" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function MagicWandIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
      <line x1="7" y1="29" x2="21" y2="15" stroke="#6366f1" strokeWidth="4.5" strokeLinecap="round" />
      <line x1="7" y1="29" x2="21" y2="15" stroke="#c7d2fe" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M24 5l1.9 4 4.4.6-3.2 3 .8 4.4-3.9-2.1-3.9 2.1.8-4.4-3.2-3 4.4-.6L24 5Z" fill="#facc15" stroke="#a16207" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="10" cy="11" r="2" fill="#facc15" />
      <circle cx="30" cy="23" r="1.8" fill="#38bdf8" />
    </svg>
  );
}

export function LightBulbIcon({ on, className }: { on: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
      {on && (
        <g stroke="#facc15" strokeWidth="2.4" strokeLinecap="round">
          <line x1="18" y1="3" x2="18" y2="6" />
          <line x1="7" y1="8" x2="9.3" y2="10.3" />
          <line x1="29" y1="8" x2="26.7" y2="10.3" />
          <line x1="4" y1="17" x2="7.5" y2="17" />
          <line x1="32" y1="17" x2="28.5" y2="17" />
        </g>
      )}
      <path
        d="M18 9a8.5 8.5 0 0 0-5.4 15.1c.9.8 1.4 1.9 1.4 3.1V28h8v-.8c0-1.2.5-2.3 1.4-3.1A8.5 8.5 0 0 0 18 9Z"
        fill={on ? '#fde047' : '#cbd5e1'}
        stroke={on ? '#ca8a04' : '#64748b'}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <rect x="14" y="28" width="8" height="3" rx="1.2" fill="#64748b" />
      <path d="M15.5 31h5l-.8 2h-3.4l-.8-2Z" fill="#475569" />
    </svg>
  );
}

export function ArrowRightIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="4" y1="12" x2="19" y2="12" />
      <polyline points="13 6 19 12 13 18" />
    </svg>
  );
}

export function PlainTreeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      <rect x="15" y="26" width="6" height="7" rx="1.2" fill="#92400e" />
      <path d="M18 13 6 28h24L18 13Z" fill="#14532d" />
      <path d="M18 9 8.5 22h19L18 9Z" fill="#15803d" />
      <path d="M18 4.5 11 16h14L18 4.5Z" fill="#16a34a" />
    </svg>
  );
}

export function QuizTabIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      <circle cx="18" cy="18" r="14.5" fill="#7c3aed" stroke="#4c1d95" strokeWidth="2.2" />
      <path d="M3.8 18a14.2 14.2 0 0 0 28.4 0Z" fill="#fef08a" stroke="#4c1d95" strokeWidth="2.2" />
      <line x1="3.5" y1="18" x2="32.5" y2="18" stroke="#4c1d95" strokeWidth="2.6" />
      <circle cx="18" cy="18" r="9" fill="#ffffff" stroke="#4c1d95" strokeWidth="2.2" />
      <text
        x="18"
        y="22.5"
        textAnchor="middle"
        fill="#6d28d9"
        fontSize="13.5"
        fontWeight="900"
        fontFamily="Fredoka, sans-serif"
      >
        ?
      </text>
    </svg>
  );
}

export function TrophyIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" fill="#fde047" stroke="#a16207" />
      <path d="M7 6H4v2a3 3 0 0 0 3 3" stroke="#a16207" />
      <path d="M17 6h3v2a3 3 0 0 1-3 3" stroke="#a16207" />
      <path d="M12 14v4" stroke="#a16207" />
      <path d="M8.5 20h7l-.8-2H9.3l-.8 2Z" fill="#facc15" stroke="#a16207" />
    </svg>
  );
}

export function SoundWaveIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 14h5l7-6v20l-7-6H7a1.5 1.5 0 0 1-1.5-1.5v-5A1.5 1.5 0 0 1 7 14Z" fill="currentColor" />
      <path d="M23.5 13.5a6.5 6.5 0 0 1 0 9" />
      <path d="M27.5 10a11.5 11.5 0 0 1 0 16" />
    </svg>
  );
}

export function MusicNoteIcon({ muted = false, className }: { muted?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 17.5V6.5l10-2v11" />
      <circle cx="6.5" cy="17.5" r="2.5" fill="currentColor" stroke="none" />
      <circle cx="16.5" cy="15.5" r="2.5" fill="currentColor" stroke="none" />
      {muted && <line x1="3" y1="3" x2="21" y2="21" stroke="#dc2626" strokeWidth="2.6" />}
    </svg>
  );
}

export function TreeOrnamentSvg({
  kind,
  className,
  placed = false,
}: {
  kind: string;
  className?: string;
  placed?: boolean;
}) {
  switch (kind) {
    case 'garland-gold':
      if (placed) {
        return (
          <svg viewBox="0 0 120 34" className={className} aria-hidden="true">
            <path d="M5 7 Q 60 31 115 7" fill="none" stroke="#ca8a04" strokeWidth="6.5" strokeLinecap="round" />
            <path d="M5 7 Q 60 31 115 7" fill="none" stroke="#facc15" strokeWidth="4" strokeLinecap="round" />
            <circle cx="18" cy="12.5" r="3" fill="#fef08a" stroke="#a16207" strokeWidth="1" />
            <circle cx="38" cy="18.2" r="3.4" fill="#fef08a" stroke="#a16207" strokeWidth="1" />
            <circle cx="60" cy="20" r="3.8" fill="#fef9c3" stroke="#a16207" strokeWidth="1" />
            <circle cx="82" cy="18.2" r="3.4" fill="#fef08a" stroke="#a16207" strokeWidth="1" />
            <circle cx="102" cy="12.5" r="3" fill="#fef08a" stroke="#a16207" strokeWidth="1" />
          </svg>
        );
      }
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <path d="M4 15 Q 20 31 36 15" fill="none" stroke="#ca8a04" strokeWidth="6.5" strokeLinecap="round" />
          <path d="M4 15 Q 20 31 36 15" fill="none" stroke="#facc15" strokeWidth="4" strokeLinecap="round" />
          <circle cx="11" cy="20" r="2.8" fill="#fef9c3" stroke="#a16207" strokeWidth="1" />
          <circle cx="20" cy="23.5" r="3.2" fill="#fef9c3" stroke="#a16207" strokeWidth="1" />
          <circle cx="29" cy="20" r="2.8" fill="#fef9c3" stroke="#a16207" strokeWidth="1" />
        </svg>
      );
    case 'garland-red':
      if (placed) {
        return (
          <svg viewBox="0 0 120 34" className={className} aria-hidden="true">
            <path d="M5 7 Q 60 31 115 7" fill="none" stroke="#991b1b" strokeWidth="6.5" strokeLinecap="round" />
            <path d="M5 7 Q 60 31 115 7" fill="none" stroke="#ef4444" strokeWidth="4" strokeLinecap="round" />
            <circle cx="18" cy="12.5" r="3" fill="#facc15" stroke="#991b1b" strokeWidth="1" />
            <circle cx="38" cy="18.2" r="3.4" fill="#fde047" stroke="#991b1b" strokeWidth="1" />
            <circle cx="60" cy="20" r="3.8" fill="#facc15" stroke="#991b1b" strokeWidth="1" />
            <circle cx="82" cy="18.2" r="3.4" fill="#fde047" stroke="#991b1b" strokeWidth="1" />
            <circle cx="102" cy="12.5" r="3" fill="#facc15" stroke="#991b1b" strokeWidth="1" />
          </svg>
        );
      }
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <path d="M4 15 Q 20 31 36 15" fill="none" stroke="#991b1b" strokeWidth="6.5" strokeLinecap="round" />
          <path d="M4 15 Q 20 31 36 15" fill="none" stroke="#ef4444" strokeWidth="4" strokeLinecap="round" />
          <circle cx="11" cy="20" r="2.8" fill="#facc15" stroke="#991b1b" strokeWidth="1" />
          <circle cx="20" cy="23.5" r="3.2" fill="#fde047" stroke="#991b1b" strokeWidth="1" />
          <circle cx="29" cy="20" r="2.8" fill="#facc15" stroke="#991b1b" strokeWidth="1" />
        </svg>
      );
    case 'pokeball':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="16" fill="#ef4444" stroke="#1e293b" strokeWidth="2.6" />
          <path d="M4 20a16 16 0 0 0 32 0Z" fill="#ffffff" stroke="#1e293b" strokeWidth="2.6" />
          <line x1="4" y1="20" x2="36" y2="20" stroke="#1e293b" strokeWidth="3" />
          <circle cx="20" cy="20" r="5" fill="#ffffff" stroke="#1e293b" strokeWidth="2.6" />
        </svg>
      );
    case 'greatball':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="16" fill="#2563eb" stroke="#1e293b" strokeWidth="2.6" />
          <path d="M4 20a16 16 0 0 0 32 0Z" fill="#ffffff" stroke="#1e293b" strokeWidth="2.6" />
          <path d="M9 11l5 5M31 11l-5 5" stroke="#ef4444" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="4" y1="20" x2="36" y2="20" stroke="#1e293b" strokeWidth="3" />
          <circle cx="20" cy="20" r="5" fill="#ffffff" stroke="#1e293b" strokeWidth="2.6" />
        </svg>
      );
    case 'star':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <path d="M20 3l4.7 9.9 10.9 1.4-8 7.6 2 10.9L20 27.6l-9.6 5.2 2-10.9-8-7.6 10.9-1.4L20 3Z" fill="#facc15" stroke="#a16207" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case 'candycane':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <path d="M16 34V14a6 6 0 0 1 12 0" fill="none" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" />
          <path d="M16 34V14a6 6 0 0 1 12 0" fill="none" stroke="#dc2626" strokeWidth="6" strokeLinecap="round" strokeDasharray="4 5" />
        </svg>
      );
    case 'snowflake':
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" stroke="#e0f2fe" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
          <path d="M20 4v32M6.2 12l27.6 16M33.8 12L6.2 28" />
          <circle cx="20" cy="20" r="3.5" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="2" />
        </svg>
      );
    case 'gift':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <rect x="6" y="14" width="28" height="21" rx="3" fill="#dc2626" stroke="#7f1d1d" strokeWidth="2" />
          <rect x="17" y="14" width="6" height="21" fill="#facc15" />
          <rect x="4" y="10" width="32" height="6" rx="2" fill="#ef4444" stroke="#7f1d1d" strokeWidth="2" />
          <path d="M20 10c-3-6-9-6-8-1 1 2 5 2 8 1Zm0 0c3-6 9-6 8-1-1 2-5 2-8 1Z" fill="#facc15" />
        </svg>
      );
    case 'bell':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <path d="M20 6a9 9 0 0 0-9 9v9l-3 4h24l-3-4v-9a9 9 0 0 0-9-9Z" fill="#fbbf24" stroke="#b45309" strokeWidth="2" />
          <circle cx="20" cy="31" r="3.2" fill="#d97706" />
          <path d="M16 9l8 0" stroke="#ef4444" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="9" fill="#fde047" />
          <circle cx="20" cy="20" r="14" fill="#fef08a" opacity="0.45" />
        </svg>
      );
  }
}

interface IconProps {
  className?: string;
}

export function UndoIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M9 14L4 9l5-5" />
      <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
    </svg>
  );
}

export function LightbulbIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M9 18h6" />
      <path d="M10 22h4" />
      <path d="M12 2a7 7 0 0 0-4 12.74c.58.42.99 1.07 1 1.78L9 17h6l.02-.48c.01-.71.42-1.36 1-1.78A7 7 0 0 0 12 2Z" fill="#fef08a" fillOpacity="0.45" />
    </svg>
  );
}

export function FlipCameraIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M11 19H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5l2-2h6l2 2h1a2 2 0 0 1 2 2v4" />
      <circle cx="12" cy="12" r="3" />
      <path d="M18 14v4h4" />
      <path d="M14.5 21a4.5 4.5 0 0 0 7.5-3" />
      <path d="M22 18h-3.5" />
    </svg>
  );
}

export function DiceIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" className={className} aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="4" fill="#fef9c3" fillOpacity="0.35" />
      <circle cx="8" cy="8" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="16" cy="8" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="8" cy="16" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="16" cy="16" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function SaveBackupIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z" />
      <path d="M17 21v-8H7v8" />
      <path d="M7 3v5h8" />
    </svg>
  );
}

export function DownloadIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M12 3v12" />
      <path d="M7 10l5 5 5-5" />
      <path d="M4 19h16" />
    </svg>
  );
}

export function UploadIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M12 15V3" />
      <path d="M7 8l5-5 5 5" />
      <path d="M4 19h16" />
    </svg>
  );
}

export function LabyrinthTabIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      <rect x="4" y="4" width="28" height="28" rx="6" fill="#15803d" stroke="#14532d" strokeWidth="1.8" />
      <path
        d="M10 10h16v6h-10v4h10v6H10v-6h4v-4h-4Z"
        fill="#ecfdf5"
        stroke="#bbf7d0"
        strokeWidth="0.6"
      />
      <circle cx="12" cy="12.5" r="2.2" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="0.9" />
      <path
        d="M12 12.5h11v4h-10v4h10v3"
        fill="none"
        stroke="#facc15"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="2 2.2"
      />
      <path
        d="M23.5 21.5l1.1 2.2 2.4.3-1.7 1.7.4 2.4-2.2-1.2-2.2 1.2.4-2.4-1.7-1.7 2.4-.3 1.1-2.2Z"
        fill="#facc15"
        stroke="#a16207"
        strokeWidth="0.8"
      />
    </svg>
  );
}

export function MazeExitIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <circle cx="20" cy="20" r="16" fill="#fef08a" opacity="0.45" />
      <path
        d="M20 4.5l4.4 9.2 10.1 1.4-7.3 7.1 1.7 10.1L20 27.6l-8.9 4.7 1.7-10.1-7.3-7.1 10.1-1.4L20 4.5Z"
        fill="#facc15"
        stroke="#b45309"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="20" r="4" fill="#fffbeb" />
    </svg>
  );
}

export function MazeBerryIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      <path d="M18 9c2-4 6-4.5 7.5-2-1.5 3-5.2 4-7.5 2Z" fill="#16a34a" />
      <path d="M18 9c-2-4-6-4.5-7.5-2 1.5 3 5.2 4 7.5 2Z" fill="#22c55e" />
      <circle cx="18" cy="20.5" r="9.5" fill="#ec4899" stroke="#9d174d" strokeWidth="1.6" />
      <circle cx="14.5" cy="17" r="2.6" fill="#fbcfe8" opacity="0.9" />
      <path d="M27.5 7.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2Z" fill="#facc15" />
    </svg>
  );
}

export function MazeTrapIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      {/* Ground shadow under black podium */}
      <ellipse cx="18" cy="31.5" rx="12.5" ry="2.6" fill="#09090b" opacity="0.38" />
      {/* Black stepped podium / pedestal */}
      <rect x="6.5" y="25.5" width="23" height="5.5" rx="1.8" fill="#09090b" stroke="#000000" strokeWidth="1" />
      <rect x="9.5" y="21.5" width="17" height="5" rx="1.4" fill="#18181b" stroke="#09090b" strokeWidth="1" />
      <rect x="8.5" y="20.5" width="19" height="2.4" rx="1.2" fill="#27272a" stroke="#09090b" strokeWidth="0.9" />
      <line x1="10.5" y1="21.3" x2="25.5" y2="21.3" stroke="#52525b" strokeWidth="0.9" strokeLinecap="round" />
      {/* Berry perched on top of the black podium */}
      <path d="M18 6.5c1.8-3.2 5-3.6 6.2-1.6-1.2 2.4-4.2 3.2-6.2 1.6Z" fill="#16a34a" />
      <path d="M18 6.5c-1.8-3.2-5-3.6-6.2-1.6 1.2 2.4 4.2 3.2 6.2 1.6Z" fill="#22c55e" />
      <circle cx="18" cy="14" r="7.2" fill="#ec4899" stroke="#9d174d" strokeWidth="1.4" />
      <circle cx="15.3" cy="11.5" r="2" fill="#fbcfe8" opacity="0.9" />
    </svg>
  );
}

export function SearchIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="6.8" />
      <path d="m20 20-4-4" />
    </svg>
  );
}

export function HedgeTileSvg({
  variant,
  openTop,
  openBottom,
  openLeft,
  openRight,
  bloom,
  className,
}: {
  variant: number;
  openTop: boolean;
  openBottom: boolean;
  openLeft: boolean;
  openRight: boolean;
  bloom: boolean;
  className?: string;
}) {
  const v = ((variant % 4) + 4) % 4;
  const shiftX = v === 1 ? 2 : v === 2 ? -2 : v === 3 ? 1 : 0;
  const shiftY = v === 1 ? -1 : v === 2 ? 1.5 : v === 3 ? 1 : 0;

  return (
    <svg
      viewBox="0 0 40 40"
      preserveAspectRatio="none"
      className={className}
      aria-hidden="true"
    >
      {/* Seamless deep forest base */}
      <rect width="40" height="40" fill="#15803d" />

      {/* Deep foliage canopy pockets */}
      <circle cx={10 + shiftX} cy={12 + shiftY} r="10.5" fill="#166534" />
      <circle cx={30 - shiftX} cy={15 - shiftY} r="11" fill="#166534" />
      <circle cx={18 - shiftX} cy={27 + shiftY} r="11.5" fill="#14532d" />

      {/* Mid-tone overlapping leaf clusters */}
      <circle cx={11 + shiftX} cy={10 + shiftY} r="8.5" fill="#16a34a" />
      <circle cx={29 - shiftX} cy={11 + shiftY} r="9" fill="#16a34a" />
      <circle cx={21 + shiftX} cy={20 - shiftY} r="9.5" fill="#16a34a" />
      <circle cx={10 - shiftX} cy={26 - shiftY} r="8" fill="#15803d" />
      <circle cx={31 + shiftX} cy={26 + shiftY} r="8.2" fill="#15803d" />

      {/* Sunlit leaf crowns */}
      <ellipse cx={12 + shiftX} cy={8.5 + shiftY} rx="6" ry="4.4" fill="#22c55e" />
      <ellipse cx={28 - shiftX} cy={9.5 + shiftY} rx="6.2" ry="4.6" fill="#22c55e" />
      <ellipse cx={20 + shiftX} cy={18 - shiftY} rx="6.5" ry="4.2" fill="#22c55e" opacity="0.9" />
      <path
        d={`M${9 + shiftX} ${7.5 + shiftY} Q${12.5 + shiftX} ${4.8 + shiftY} ${16 + shiftX} ${7.5 + shiftY}`}
        stroke="#4ade80"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
        opacity="0.72"
      />
      <path
        d={`M${24 - shiftX} ${8.5 + shiftY} Q${27.5 - shiftX} ${6 + shiftY} ${31 - shiftX} ${8.5 + shiftY}`}
        stroke="#4ade80"
        strokeWidth="1.9"
        strokeLinecap="round"
        fill="none"
        opacity="0.68"
      />

      {/* Tall 3D front hedge skirt when exposed on the bottom */}
      {openBottom && (
        <g>
          <rect x="0" y="29" width="40" height="11" fill="#0f5128" />
          <path
            d="M0 31 Q5 26 10 31 T20 31 T30 31 T40 31 V40 H0 Z"
            fill="#14532d"
          />
          <rect x="0" y="36" width="40" height="4" fill="#052e16" opacity="0.72" />
          <path
            d="M4 33 Q7.5 31 11 33 M17 34 Q21 31.5 25 34 M30 33 Q33.5 31 37 33"
            stroke="#166534"
            strokeWidth="1.6"
            strokeLinecap="round"
            fill="none"
          />
        </g>
      )}

      {/* Sunlit crest along exposed top edge */}
      {openTop && (
        <path
          d="M0 4.5 Q6 0.8 12 4.2 T26 4.2 T40 4.5 V0 H0 Z"
          fill="#86efac"
          opacity="0.45"
        />
      )}

      {/* Subtle side contours for exposed vertical edges */}
      {openLeft && (
        <rect x="0" y="0" width="2.4" height="40" fill="#4ade80" opacity="0.22" />
      )}
      {openRight && (
        <rect x="37.6" y="0" width="2.4" height="40" fill="#052e16" opacity="0.32" />
      )}

      {/* Tiny garden blossoms tucked into occasional hedges */}
      {bloom && (
        <g>
          <circle cx={v % 2 === 0 ? 14 : 26} cy={v % 2 === 0 ? 14 : 16} r="2.2" fill={v === 0 ? '#fef08a' : '#fbcfe8'} />
          <circle cx={v % 2 === 0 ? 14 : 26} cy={v % 2 === 0 ? 14 : 16} r="0.9" fill="#f59e0b" />
          {v >= 2 && (
            <>
              <circle cx="11" cy="21" r="1.8" fill="#fef9c3" />
              <circle cx="11" cy="21" r="0.7" fill="#eab308" />
            </>
          )}
        </g>
      )}
    </svg>
  );
}

export function PlayHubTabIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      <rect x="4" y="8" width="28" height="20" rx="8" fill="#8b5cf6" stroke="#4c1d95" strokeWidth="1.8" />
      <path d="M11 14v8M7 18h8" stroke="#fef08a" strokeWidth="2.8" strokeLinecap="round" />
      <circle cx="24" cy="16" r="2.2" fill="#f472b6" />
      <circle cx="27" cy="20" r="2.2" fill="#38bdf8" />
    </svg>
  );
}

export function MemoryIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <rect x="5" y="7" width="17" height="22" rx="4" fill="#3b82f6" stroke="#1e3a8a" strokeWidth="2" />
      <rect x="18" y="11" width="17" height="22" rx="4" fill="#facc15" stroke="#a16207" strokeWidth="2" />
      <circle cx="26.5" cy="22" r="4.5" fill="#ffffff" stroke="#a16207" strokeWidth="1.6" />
      <path d="M22 22h9" stroke="#a16207" strokeWidth="1.6" />
    </svg>
  );
}

export function BadgeMedalIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <path d="M12 5h16l-3 12H15L12 5Z" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx="20" cy="24" r="11" fill="#facc15" stroke="#a16207" strokeWidth="2.2" />
      <path d="M20 17l2.1 4.3 4.7.7-3.4 3.3.8 4.7-4.2-2.2-4.2 2.2.8-4.7-3.4-3.3 4.7-.7L20 17Z" fill="#fef9c3" stroke="#b45309" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}

export function BattleSwordIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <path d="M9 31l16-16M25 15l5-8-8 5M14 22l4 4" stroke="#ef4444" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M31 31L15 15M15 15l-5-8 8 5M26 22l-4 4" stroke="#3b82f6" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

export function StoryBookIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <path d="M6 10c6-2 11 0 14 3 3-3 8-5 14-3v20c-6-2-11 0-14 3-3-3-8-5-14-3V10Z" fill="#fef3c7" stroke="#b45309" strokeWidth="2" strokeLinejoin="round" />
      <line x1="20" y1="13" x2="20" y2="33" stroke="#b45309" strokeWidth="2" />
      <path d="M27 16l1.3 2.7 3 .4-2.1 2 .5 3-2.7-1.4-2.7 1.4.5-3-2.1-2 3-.4L27 16Z" fill="#f59e0b" />
    </svg>
  );
}

export function PaintBrushIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <path d="M28 7l5 5-14 14-5-5L28 7Z" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="2" strokeLinejoin="round" />
      <path d="M14 21c-4 1-6 4-6 9 5 0 8-2 9-6l-3-3Z" fill="#ec4899" stroke="#9d174d" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="9" cy="12" r="2.2" fill="#facc15" />
      <circle cx="31" cy="29" r="2.4" fill="#22c55e" />
    </svg>
  );
}

export function GiftBoxIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <rect x="7" y="16" width="26" height="17" rx="3" fill="#ef4444" stroke="#7f1d1d" strokeWidth="2" />
      <rect x="17" y="16" width="6" height="17" fill="#facc15" />
      <rect x="5" y="11" width="30" height="6" rx="2" fill="#dc2626" stroke="#7f1d1d" strokeWidth="2" />
      <path d="M20 11c-3-6-9-6-8-1 1 2 5 2 8 1Zm0 0c3-6 9-6 8-1-1 2-5 2-8 1Z" fill="#facc15" stroke="#a16207" strokeWidth="1.5" />
    </svg>
  );
}

export function BackArrowIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 12H5" />
      <path d="m11 18-6-6 6-6" />
    </svg>
  );
}

export function DirectionArrowIcon({
  dir,
  className,
}: {
  dir: 'up' | 'down' | 'left' | 'right';
  className?: string;
}) {
  const rotation =
    dir === 'up' ? '0' : dir === 'right' ? '90' : dir === 'down' ? '180' : '270';
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <g transform={`rotate(${rotation} 12 12)`}>
        <path d="M12 19V5" />
        <path d="M5.5 11.5L12 5l6.5 6.5" />
      </g>
    </svg>
  );
}
