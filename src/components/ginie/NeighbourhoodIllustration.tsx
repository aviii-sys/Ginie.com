/**
 * Quiet line drawing of a street: two homes joined by a dashed line and a
 * small heart. Decorative only; no text, so it never reads as real content.
 */
export default function NeighbourhoodIllustration({ className }: { className?: string }) {
  const stroke = "#D5C8E5";
  return (
    <svg viewBox="0 0 520 440" fill="none" role="img" aria-label="Illustration of neighbouring homes connected by a line" className={className}>
      <rect x="16" y="32" width="488" height="376" rx="44" fill="#EAE3F3" />
      <circle cx="414" cy="104" r="30" fill="#FFFFFF" opacity="0.8" />
      <path d="M58 118c18-10 40-10 58 0M86 92c14-8 32-8 46 0" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" opacity="0.9" />

      {/* Trees, in lilac rather than green */}
      <g>
        <path d="M206 330v-34" stroke="#8B78A8" strokeWidth="3" strokeLinecap="round" />
        <circle cx="206" cy="284" r="20" fill="#D5C8E5" />
        <path d="M458 330v-28" stroke="#8B78A8" strokeWidth="3" strokeLinecap="round" />
        <circle cx="458" cy="292" r="16" fill="#D5C8E5" />
      </g>

      {/* Home on the left (highlighted) */}
      <g>
        <path d="M66 248 128 194l62 54" stroke="#493568" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="80" y="240" width="96" height="90" rx="6" fill="#FFFFFF" stroke={stroke} strokeWidth="2" />
        <rect x="117" y="286" width="22" height="44" rx="4" fill="#493568" />
        <rect x="92" y="258" width="18" height="18" rx="3" fill="#EAE3F3" />
        <rect x="146" y="258" width="18" height="18" rx="3" fill="#EAE3F3" />
      </g>

      {/* Small home in the middle */}
      <g>
        <path d="M232 268 270 236l38 32" stroke="#8B78A8" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="242" y="262" width="56" height="68" rx="5" fill="#FFFFFF" stroke={stroke} strokeWidth="2" />
        <rect x="262" y="298" width="16" height="32" rx="3" fill="#D5C8E5" />
      </g>

      {/* Home on the right (highlighted) */}
      <g>
        <path d="M326 236 384 186l58 50" stroke="#493568" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="338" y="228" width="92" height="102" rx="6" fill="#FFFFFF" stroke={stroke} strokeWidth="2" />
        <rect x="374" y="284" width="22" height="46" rx="4" fill="#493568" />
        <rect x="350" y="246" width="18" height="18" rx="3" fill="#EAE3F3" />
        <rect x="402" y="246" width="18" height="18" rx="3" fill="#D5C8E5" />
      </g>

      {/* The connection */}
      <path d="M134 182C176 96 330 82 380 170" stroke="#8B78A8" strokeWidth="2.5" strokeDasharray="2 9" strokeLinecap="round" />
      <circle cx="134" cy="182" r="5" fill="#493568" />
      <circle cx="380" cy="170" r="5" fill="#493568" />
      <path
        d="M256 104c-6-9-22-7-22 6 0 10 14 18 22 24 8-6 22-14 22-24 0-13-16-15-22-6Z"
        fill="#493568"
      />

      <path d="M44 330h432" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M96 356h112M296 356h140" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="1 10" />
    </svg>
  );
}
