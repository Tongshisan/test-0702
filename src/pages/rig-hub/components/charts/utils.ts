export function niceMax(value: number, tickCount = 4): number {
  if (value <= 0) return 1;
  const exponent = Math.floor(Math.log10(value));
  const fraction = value / Math.pow(10, exponent);
  let niceFraction;
  if (fraction <= 1) niceFraction = 1;
  else if (fraction <= 2) niceFraction = 2;
  else if (fraction <= 5) niceFraction = 5;
  else niceFraction = 10;
  return niceFraction * Math.pow(10, exponent);
}

export function niceMin(value: number, tickCount = 4): number {
  if (value >= 0) return 0;
  const abs = Math.abs(value);
  const niceAbs = niceMax(abs, tickCount);
  return -niceAbs;
}

// v2: Ensures a minimum scale so tiny values don't collapse the axis to "0"
export function niceMaxWithFloor(value: number, minScale = 1, tickCount = 4): number {
  const nice = niceMax(value, tickCount);
  return Math.max(nice, minScale);
}

export function computeTicks(max: number, count = 4): { max: number; ticks: number[] } {
  if (max <= 0) return { max: 100, ticks: [100, 75, 50, 25, 0] };
  const step = max / count;
  const magnitude = Math.pow(10, Math.floor(Math.log10(step)));
  const normalized = step / magnitude;
  let roundedStep: number;
  if (normalized <= 1) roundedStep = 1 * magnitude;
  else if (normalized <= 2) roundedStep = 2 * magnitude;
  else if (normalized <= 5) roundedStep = 5 * magnitude;
  else roundedStep = 10 * magnitude;

  const newMax = Math.ceil(max / roundedStep) * roundedStep;
  const ticks = Array.from({ length: count + 1 }, (_, i) =>
    Math.round((newMax - roundedStep * i) * 100) / 100
  );
  return { max: newMax, ticks };
}

// v3: Tight max with minimal headroom — use for bar charts instead of niceMax
export function tightMax(value: number, count = 4): number {
  if (value <= 0) return 100;
  const padded = value * 1.05;
  const step = padded / count;
  const magnitude = Math.pow(10, Math.floor(Math.log10(step)));
  const normalized = step / magnitude;
  let roundedStep: number;
  if (normalized <= 1) roundedStep = 1 * magnitude;
  else if (normalized <= 2) roundedStep = 2 * magnitude;
  else if (normalized <= 5) roundedStep = 5 * magnitude;
  else roundedStep = 10 * magnitude;
  return Math.ceil(padded / roundedStep) * roundedStep;
}

export function formatWhLabel(v: number): string {
  const abs = Math.abs(v);
  if (abs >= 1000) return `${(v / 1000).toFixed(1)}kWh`;
  if (abs >= 100) return `${Math.round(v)}Wh`;
  if (abs >= 10) return `${Math.round(v)}Wh`;
  if (abs >= 1) return `${v.toFixed(1)}Wh`;
  if (abs >= 0.01) return `${(v * 1000).toFixed(0)}mWh`;
  return `${v.toFixed(2)}Wh`;
}

export function formatCurrentTick(v: number): string {
  if (v === 0) return "0A";
  const abs = Math.abs(v);
  const sign = v > 0 ? "+" : "";
  if (abs >= 100) return `${sign}${Math.round(abs)}A`;
  if (abs >= 10) return `${sign}${Math.round(abs)}A`;
  if (abs >= 1) {
    const rounded = Math.round(abs * 10) / 10;
    return `${sign}${rounded}A`;
  }
  return `${sign}${abs.toFixed(2)}A`;
}

export function generateSymmetricTicks(rawMaxAbs: number): number[] {
  if (rawMaxAbs <= 0) return [1, 0.5, 0, -0.5, -1];
  const nice = niceMax(rawMaxAbs);
  const half = nice / 2;
  if (Number.isInteger(nice) && Number.isInteger(half)) {
    return [nice, half, 0, -half, -nice];
  }
  if (Number.isInteger(nice * 10) && Number.isInteger(half * 10)) {
    return [nice, half, 0, -half, -nice];
  }
  const bumped = Math.ceil(nice / 2) * 2;
  return [bumped, bumped / 2, 0, -(bumped / 2), -bumped];
}

export function getDisplayName(name: string): string {
  return (name ?? "").trim() || "Unknown Device";
}

export function getBucketStart(ts: Date, intervalMinutes: number): number {
  const b = new Date(ts);
  if (intervalMinutes >= 60 * 24) {
    b.setHours(0, 0, 0, 0);
  } else if (intervalMinutes >= 4 * 60) {
    b.setMinutes(0, 0, 0);
    b.setHours(Math.floor(b.getHours() / 4) * 4);
  } else if (intervalMinutes >= 60) {
    b.setMinutes(0, 0, 0);
  } else {
    b.setMinutes(Math.floor(b.getMinutes() / intervalMinutes) * intervalMinutes, 0, 0);
  }
  return b.getTime();
}

export function getBucketLabel(ts: Date, intervalMinutes: number): string {
  if (intervalMinutes >= 60 * 24) {
    const m = String(ts.getMonth() + 1).padStart(2, "0");
    const d = String(ts.getDate()).padStart(2, "0");
    return `${m}-${d}`;
  }
  if (intervalMinutes >= 4 * 60) {
    return `${String(ts.getHours()).padStart(2, "0")}:00`;
  }
  if (intervalMinutes >= 60) {
    return `${String(ts.getHours()).padStart(2, "0")}:00`;
  }
  return `${String(ts.getHours()).padStart(2, "0")}:${String(Math.floor(ts.getMinutes() / intervalMinutes) * intervalMinutes).padStart(2, "0")}`;
}

// v2: Pre-fill all expected time buckets so gaps render as empty slots
export function getRangeBounds(timeRange: "24h" | "7d" | "30d" | "90d"): { start: Date; end: Date; intervalMinutes: number; bucketCount: number } {
  const now = new Date();
  const end = new Date(now);

  let hours: number;
  let intervalMinutes: number;

  switch (timeRange) {
    case "24h":
      hours = 24;
      intervalMinutes = 60;
      break;
    case "7d":
      hours = 24 * 7;
      intervalMinutes = 60 * 24;
      break;
    case "30d":
      hours = 24 * 30;
      intervalMinutes = 60 * 24;
      break;
    case "90d":
      hours = 24 * 90;
      intervalMinutes = 60 * 24;
      break;
  }

  const start = new Date(now.getTime() - hours * 60 * 60 * 1000);

  // Align start to bucket boundary
  const alignedStartMs = getBucketStart(start, intervalMinutes);
  const alignedEndMs = getBucketStart(end, intervalMinutes);

  // Count expected buckets
  const bucketCount = Math.floor((alignedEndMs - alignedStartMs) / (intervalMinutes * 60 * 1000)) + 1;

  return { start: new Date(alignedStartMs), end: new Date(alignedEndMs), intervalMinutes, bucketCount };
}

// v2: Generate empty bucket shells for the full time range
export function preFillBuckets<T extends { label: string }>(
  timeRange: "24h" | "7d" | "30d" | "90d",
  makeEmpty: (label: string, timestamp: number) => T
): Map<number, T> {
  const { start, end, intervalMinutes } = getRangeBounds(timeRange);
  const buckets = new Map<number, T>();

  let t = start.getTime();
  const endMs = end.getTime();
  const msPerBucket = intervalMinutes * 60 * 1000;

  while (t <= endMs) {
    const label = getBucketLabel(new Date(t), intervalMinutes);
    buckets.set(t, makeEmpty(label, t));
    t += msPerBucket;
  }

  return buckets;
}

// v2: Smart label skip based on bucket count and density
export function getLabelSkip(bucketCount: number, maxLabels = 10): number {
  if (bucketCount <= maxLabels) return 1;
  return Math.ceil(bucketCount / maxLabels);
}