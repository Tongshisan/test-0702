/**
 * ScoutRigLimitGate — wrapper around ScoutRigLimitModal
 * Extracted from NewRigWizard render tree so the modal state + callbacks
 * don't bloat the wizard component.
 */
import ScoutRigLimitModal from "./ScoutRigLimitModal";

interface ExistingRig {
  id: string;
  name: string;
  type: string;
}

interface ScoutRigLimitGateProps {
  show: boolean;
  existingRig: ExistingRig | null;
  newRigName: string;
  /** Called after the modal successfully deletes the old rig — triggers the save flow */
  onReplace: () => void;
  onClose: () => void;
}

export default function ScoutRigLimitGate({
  show,
  existingRig,
  newRigName,
  onReplace,
  onClose,
}: ScoutRigLimitGateProps) {
  if (!show || !existingRig) return null;

  return (
    <ScoutRigLimitModal
      existingRig={existingRig}
      newRigName={newRigName}
      onReplace={onReplace}
      onClose={onClose}
    />
  );
}