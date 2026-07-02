/**
 * RigHubPhotos — Rig photo gallery for the Rig Hub
 * Moved from Project Hub
 */

import RigPhotoGallery from "@/components/feature/RigPhotoGallery";

interface Props {
  systemId: string;
  systemName?: string;
  accentColor?: string;
}

export default function RigHubPhotos({ systemId, systemName, accentColor = "#f97316" }: Props) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${accentColor}12` }}>
          <i className="ri-image-line text-lg" style={{ color: accentColor }} />
        </div>
        <div>
          <p className="text-sm font-extrabold" style={{ color: "#1c1c1c" }}>Rig Photos</p>
          <p className="text-xs" style={{ color: "#a0b0a4" }}>
            {systemName ? `Document your ${systemName} rig` : "Document your rig"} — before, during, after
          </p>
        </div>
      </div>
      <RigPhotoGallery systemId={systemId} />
    </div>
  );
}
