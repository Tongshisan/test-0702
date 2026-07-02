interface NameSuggesterProps {
  suggestions: string[];
  onSelect: (name: string) => void;
  label?: string;
}

export default function NameSuggester({ suggestions, onSelect, label = "Suggested names" }: NameSuggesterProps) {
  if (suggestions.length === 0) return null;
  return (
    <div className="mt-2">
      <p className="text-[10px] text-white/30 mb-1.5 uppercase tracking-wider font-semibold">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onSelect(s)}
            className="px-2.5 py-1 rounded-full text-xs font-medium border border-white/12 bg-white/5 text-white/50 hover:text-white hover:border-white/25 hover:bg-white/10 transition-all cursor-pointer whitespace-nowrap"
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
