import { Logo, Brand } from "../components/Brand";
export function Hero() {
  return (
    <header className="relative text-center">
      <svg
        className="waves"
        viewBox="0 0 1100 200"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {Array.from({ length: 26 }, (_, i) => (
          <path
            key={i}
            d={`M0 ${65 + i * 3} C240 ${-110 + i * 10} 330 ${240 - i * 6} 550 100 S890 ${-65 + i * 10} 1100 ${100 - i * 2}`}
            fill="none"
            stroke="currentColor"
            strokeWidth=".8"
            strokeDasharray="1.4 4"
          />
        ))}
      </svg>
      <div className="mark">
        <Logo size={64} />
      </div>
      <h1>
        <Brand />
      </h1>
      <p>Ask anything, get answers with sources.</p>
    </header>
  );
}
