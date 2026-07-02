import { useState } from "react";
import type { OffGridSystem } from "@/lib/systemData";
import { getDisplayName } from "@/lib/systemData";
import RigHubPhotos from "./RigHubPhotos";
import RigPhotoGallery from "@/components/feature/RigPhotoGallery";
import AskWattTabSection from "./AskWattTabSection";
import RigTabShell from "./RigTabShell";
import PageHelpDrawer, { HelpButton } from "@/components/feature/PageHelpDrawer";
import { RIG_HUB_TAB_HELP } from "./RigHubHelpTab";

interface Props {
  systemId: string;
  system: OffGridSystem;
  accentColor?: string;
}

export default function RigPhotosTab({ systemId, system, accentColor = "var(--color-build)" }: Props) {
  const displayName = getDisplayName(system);
  const [helpOpen, setHelpOpen] = useState(false);
  const helpContent = RIG_HUB_TAB_HELP.photos;

  return (
    <>
      <RigTabShell
        icon="ri-image-line"
        title="Document your build"
        description="Before, during, after — photos that tell the story of your rig."
        color={accentColor}
        headerAction={<HelpButton onClick={() => setHelpOpen(true)} color={accentColor} />}
      >
        <RigPhotoGallery systemId={systemId} />
        <div className="mt-5">
          <AskWattTabSection
            system={system}
            prompts={[
              { icon: "ri-camera-line", label: "What to photograph?", question: "What should I photograph on my {name} for insurance and documentation purposes?" },
              { icon: "ri-share-line", label: "Share my build?", question: "How do I share my {name} build with the DIY Off-Grid community?" },
              { icon: "ri-sun-line", label: "Best angles for solar?", question: "What angles best show my {name}'s solar setup for build documentation?" },
              { icon: "ri-node-tree", label: "Document wiring?", question: "Can you help me document my {name}'s wiring diagram for future reference and troubleshooting?" },
            ]}
          />
        </div>
      </RigTabShell>

      <PageHelpDrawer open={helpOpen} onClose={() => setHelpOpen(false)} content={helpContent} />
    </>
  );
}