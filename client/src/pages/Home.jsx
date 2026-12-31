import {
  CodeXml,
  TrendingUp,
  Lightbulb,
  Orbit,
  ArrowUpRight,
} from "lucide-react";
import { Logo, Brand } from "../components/Brand";
const ideas = [
  [CodeXml, "What is DevOps and why is it important?"],
  [TrendingUp, "What are the latest trends in AI?"],
  [Lightbulb, "How can I improve my productivity?"],
  [Orbit, "Explain quantum computing simply"],
];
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
export function Ideas({ ask }) {
  return (
    <section className="ideas">
      <h3>Suggested questions</h3>
      <div className="grid md:grid-cols-2 gap-3">
        {ideas.map(([Icon, q]) => (
          <button key={q} onClick={() => ask(q)}>
            <i>
              <Icon size={19} />
            </i>
            {q}
            <ArrowUpRight size={17} className="ml-auto muted" />
          </button>
        ))}
      </div>
    </section>
  );
}
