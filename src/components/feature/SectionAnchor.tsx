import { useState } from "react";

interface Props {
  id: string;
  children: React.ReactNode;
  as?: "h2" | "h3" | "h4";
  className?: string;
}

/**
 * A section heading that shows a "Copy link" button on hover.
 * Copies the URL with the section hash to the clipboard.
 */
export default function SectionAnchor({ id, children, as: Tag = "h2", className = "" }: Props) {
  const [copied, setCopied] = useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.preventDefault();
    const url = `${window.location.origin}${window.location.pathname}#${id}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {
      // fallback
      const el = document.createElement("textarea");
      el.value = url;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <Tag id={id} className={`group flex items-center gap-2 scroll-mt-24 ${className}`}>
      {children}
      <a
        href={`#${id}`}
        onClick={handleCopy}
        className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 cursor-pointer flex-shrink-0"
        title="Copy link to this section"
        aria-label="Copy link to this section"
      >
        <span
          className="text-[10px] font-semibold px-2 py-0.5 rounded-full border transition-all"
          style={copied
            ? { background: "rgba(34,197,94,0.1)", borderColor: "rgba(34,197,94,0.3)", color: "#16a34a" }
            : { background: "color-mix(in srgb, #000 4%, transparent)", borderColor: "#e5e7eb", color: "#9ca3af" }
          }
        >
          {copied ? "Copied!" : "#"}
        </span>
      </a>
    </Tag>
  );
}
