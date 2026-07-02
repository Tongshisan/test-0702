/**
 * Shared types for picker photo components
 */
export interface PhotoMatchCandidate {
  product_id: string;
  brand: string;
  model_name: string;
  category: string;
  confidence: number;
  match_reason: string;
}

export interface PhotoAnalysisResult {
  action: "confirm_match" | "disambiguate" | "regional_alias" | "new_product";
  confidence: number;
  top_candidate: PhotoMatchCandidate | null;
  candidates: PhotoMatchCandidate[];
  questions: string[];
  needs_photo_analysis: boolean;
  message: string;
}