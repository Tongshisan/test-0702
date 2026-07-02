import { Link } from "react-router-dom";
import { getBucketForRoute, getBucket } from "@/lib/bucketRegistry";

interface BucketBreadcrumbProps {
  currentRoute: string;
  currentPageLabel?: string;
}

export default function BucketBreadcrumb({ currentRoute, currentPageLabel }: BucketBreadcrumbProps) {
  const bucketId = getBucketForRoute(currentRoute);
  if (!bucketId) return null;

  const bucket = getBucket(bucketId);

  return (
    <nav className="flex items-center gap-2 text-xs mb-4" aria-label="Breadcrumb">
      <Link
        to="/"
        className="flex items-center gap-1 transition-colors cursor-pointer"
        style={{ color: "var(--color-ink-faint)" }}
      >
        <i className="ri-home-4-line text-[10px]" />
        <span>Home</span>
      </Link>
      <i className="ri-arrow-right-s-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
      <Link
        to="/"
        className="flex items-center gap-1 transition-colors cursor-pointer font-medium"
        style={{ color: bucket.accentColor }}
      >
        <i className={`${bucket.icon} text-[10px]`} />
        <span>{bucket.shortTitle}</span>
      </Link>
      <i className="ri-arrow-right-s-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
      <span className="font-semibold" style={{ color: "var(--color-ink)" }}>
        {currentPageLabel || document.title}
      </span>
    </nav>
  );
}