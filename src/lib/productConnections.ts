export type ConnectionDirection = "a_to_b" | "b_to_a" | "bidirectional";

export type ConnectionSource = "manufacturer" | "community_verified" | "inferred" | "admin";

export interface ConnectionProperties {
  protocol?: string;
  cable_gauge_mm2?: number;
  max_current_a?: number;
  port_type?: string;
  voltage_v?: number;
  notes?: string;
}

export interface ProductConnectionEnriched {
  id: string;
  product_a_id: string;
  product_b_id: string;
  connection_type: string;
  direction: ConnectionDirection;
  properties: ConnectionProperties;
  source: ConnectionSource;
  confidence_score: number;
  notes: string | null;
  verified_by: string | null;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
}