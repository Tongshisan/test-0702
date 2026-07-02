/**
 * EditableSpec — editable prebuilt factory spec for the confirmSpec step.
 */

export interface EditableSpec {
  batteryAh: number;
  batteryQty: number;
  batteryChemistry: string;
  panelWatts: number;
  panelQty: number;
  hasMppt: boolean;
  mpptMaxChargeA: number;
  hasDcdc: boolean;
  dcdcOutputA: number;
  hasInverter: boolean;
  inverterWatts: number;
  hasShorepower: boolean;
}