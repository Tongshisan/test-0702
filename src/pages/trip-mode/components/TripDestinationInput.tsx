import UnifiedLocationPicker from "@/components/feature/UnifiedLocationPicker";
import type { LocationResult } from "@/components/feature/UnifiedLocationPicker";

export type { LocationResult };

interface TripDestinationInputProps {
  value: LocationResult | null;
  onChange: (result: LocationResult | null) => void;
  placeholder?: string;
  accentColor?: string;
}

export default function TripDestinationInput({
  value,
  onChange,
  placeholder = "Search city, region, or country...",
  accentColor = "#f97316",
}: TripDestinationInputProps) {
  return (
    <UnifiedLocationPicker
      mode="inline"
      value={value}
      onSelect={onChange}
      onClear={() => onChange(null)}
      placeholder={placeholder}
      accentColor={accentColor}
      showTypeLabels={true}
      showGPS={true}
    />
  );
}
