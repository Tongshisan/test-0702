interface MapsDeepLinksProps {
  lat: number;
  lng: number;
  name: string;
}

export default function MapsDeepLinks({ lat, lng, name }: MapsDeepLinksProps) {
  const encodedName = encodeURIComponent(name);
  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&destination_place_id=${encodedName}`;
  const appleMapsUrl = `https://maps.apple.com/?daddr=${lat},${lng}&q=${encodedName}`;
  const wazeUrl = `https://waze.com/ul?ll=${lat},${lng}&navigate=yes&q=${encodedName}`;

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <a
        href={googleMapsUrl}
        target="_blank"
        rel="nofollow noopener"
        className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap transition-all"
        style={{ background: "#fff", borderColor: "#e8e3da", color: "#7a8a7c" }}
      >
        <i className="ri-google-fill" style={{ color: "#4285F4" }} />Google Maps
      </a>
      <a
        href={appleMapsUrl}
        target="_blank"
        rel="nofollow noopener"
        className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap transition-all"
        style={{ background: "#fff", borderColor: "#e8e3da", color: "#7a8a7c" }}
      >
        <i className="ri-apple-fill" style={{ color: "#1c2b1e" }} />Apple Maps
      </a>
      <a
        href={wazeUrl}
        target="_blank"
        rel="nofollow noopener"
        className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap transition-all"
        style={{ background: "#fff", borderColor: "#e8e3da", color: "#7a8a7c" }}
      >
        <i className="ri-navigation-fill" style={{ color: "#33ccff" }} />Waze
      </a>
    </div>
  );
}