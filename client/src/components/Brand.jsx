import { useId } from "react";
export function Logo({ size = 42 }) {
  const id = useId();
  const paint = "url(#" + id + ")";
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id={id} x2=".85" y2="1">
          <stop stopColor="#3531ff" />
          <stop offset=".6" stopColor="#795bff" />
          <stop offset="1" stopColor="#4032f4" />
        </linearGradient>
      </defs>
      <path
        d="M42 42L57 57"
        stroke={paint}
        strokeWidth="10"
        strokeLinecap="round"
      />
      <circle
        cx="27"
        cy="27"
        r="21"
        fill="white"
        stroke={paint}
        strokeWidth="8"
      />
      <path
        d="M27 13Q28 26 41 27Q28 28 27 41Q26 28 13 27Q26 26 27 13"
        fill={paint}
      />
    </svg>
  );
}
export function Brand() {
  return (
    <>
      SearchMind <span className="accent">AI</span>
    </>
  );
}
