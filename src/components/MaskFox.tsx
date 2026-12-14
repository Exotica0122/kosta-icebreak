export function MaskFox({ size = 120 }: { size?: number }) {
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} aria-hidden="true">
      <g stroke="#161616" strokeWidth="3" strokeLinejoin="round">
        <path d="M30 112 Q32 74 60 72 Q88 74 90 112Z" fill="#ffe14d" />
        <path d="M36 28 L30 4 L52 20Z" fill="#ffb37a" />
        <path d="M84 28 L90 4 L68 20Z" fill="#ffb37a" />
        <circle cx="60" cy="48" r="30" fill="#ffd3a8" />
        <path d="M30 44 Q60 30 90 44 Q88 60 72 58 Q66 52 60 54 Q54 52 48 58 Q32 60 30 44Z" fill="#ff5a3c" />
      </g>
      <circle cx="46" cy="48" r="5" fill="#161616" />
      <circle cx="74" cy="48" r="5" fill="#161616" />
      <circle cx="47.5" cy="46.5" r="1.6" fill="#fff" />
      <circle cx="75.5" cy="46.5" r="1.6" fill="#fff" />
      <path d="M52 66 Q60 72 68 66" stroke="#161616" strokeWidth="3" fill="none" strokeLinecap="round" />
      <circle cx="38" cy="62" r="4" fill="#ff9db0" />
      <circle cx="82" cy="62" r="4" fill="#ff9db0" />
    </svg>
  );
}
