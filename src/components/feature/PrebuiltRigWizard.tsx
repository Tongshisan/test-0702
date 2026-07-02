// PrebuiltRigWizard has been deprecated in favor of NewRigWizard.
// Kept as minimal shim to prevent any accidental imports from breaking.
import { useNavigate } from "react-router-dom";

interface Props {
  open?: boolean;
  onClose: () => void;
  inline?: boolean;
  embedded?: boolean;
  startAtStep?: string;
}

export default function PrebuiltRigWizard({ inline, onClose }: Props) {
  const navigate = useNavigate();
  if (!inline) { onClose(); return null; }
  navigate("/new-rig");
  return null;
}