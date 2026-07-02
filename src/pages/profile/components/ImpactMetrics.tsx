import { useNavigate } from "react-router-dom";

interface Props {
  questions: number;
  answers: number;
  bestAnswers: number;
  upvotes: number;
  buildsCreated: number;
  tripsPlanned: number;
  journalEntries: number;
  buildersHelped?: number;
  buildViews?: number;
}

interface MetricCardProps {
  value: number;
  label: string;
  icon: string;
  color: string;
  onClick?: () => void;
}

function MetricCard({ value, label, icon, color, onClick }: MetricCardProps) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center gap-2 p-4 rounded-2xl border text-center transition-all cursor-pointer hover:scale-[1.02]"
      style={{
        background: `${color}06`,
        borderColor: `${color}20`,
      }}
    >
      <div
        className="w-10 h-10 flex items-center justify-center rounded-xl"
        style={{ background: `${color}12` }}
      >
        <i className={`${icon} text-lg`} style={{ color }} />
      </div>
      <p className="text-2xl font-black" style={{ color: "var(--color-ink)" }}>
        {value.toLocaleString()}
      </p>
      <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
        {label}
      </p>
    </button>
  );
}

export default function ImpactMetrics({
  questions,
  answers,
  bestAnswers,
  upvotes,
  buildsCreated,
  tripsPlanned,
  journalEntries,
  buildersHelped = 0,
  buildViews = 0,
}: Props) {
  const navigate = useNavigate();

  const metrics = [
    {
      value: buildersHelped,
      label: "Members Helped",
      icon: "ri-group-line",
      color: "#e8a020",
      onClick: () => navigate("/community"),
    },
    {
      value: buildViews,
      label: "Build Views",
      icon: "ri-eye-line",
      color: "#38bdf8",
      onClick: () => navigate("/community-rigs"),
    },
    {
      value: upvotes,
      label: "Upvotes Received",
      icon: "ri-arrow-up-line",
      color: "#f97316",
      onClick: () => navigate("/profile?tab=reputation"),
    },
    {
      value: questions + answers + bestAnswers,
      label: "Community Posts",
      icon: "ri-question-answer-line",
      color: "var(--color-learn)",
      onClick: () => navigate("/community"),
    },
    {
      value: buildsCreated,
      label: "Builds Created",
      icon: "ri-tools-line",
      color: "#22c55e",
      onClick: () => navigate("/rigs"),
    },
    {
      value: tripsPlanned,
      label: "Trips Planned",
      icon: "ri-route-line",
      color: "#f97316",
      onClick: () => navigate("/trip-planner"),
    },
  ];

  return (
    <div className="rounded-2xl border p-5" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <i className="ri-bar-chart-grouped-line text-sm" style={{ color: "var(--color-learn)" }} />
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
            Your Impact
          </p>
        </div>
        <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
          Click any metric to explore
        </p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {metrics.map((m) => (
          <MetricCard key={m.label} {...m} />
        ))}
      </div>
    </div>
  );
}