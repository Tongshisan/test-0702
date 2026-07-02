import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

export interface UserProduct {
  id: string;
  product_id: string | null;
  brand: string;
  model: string;
  category: string;
  voltage_v: number | null;
  chemistry: string | null;
  fault_code_prefix: string | null;
}

interface UseUserProductsResult {
  products: UserProduct[];
  loading: boolean;
  brands: string[];
  categories: string[];
}

export function useUserProducts(): UseUserProductsResult {
  const { user, authReady } = useAuth();
  const [products, setProducts] = useState<UserProduct[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || !authReady) {
      setProducts([]);
      setLoading(false);
      return;
    }

    supabase
      .from("user_products")
      .select(`
        id,
        product_id,
        products:product_id (
          brand,
          model_name,
          category,
          voltage_v,
          chemistry,
          brands:brand_id (
            fault_code_prefix
          )
        )
      `)
      .eq("user_id", user.id)
      .then(({ data }) => {
        if (!data) { setLoading(false); return; }
        const mapped: UserProduct[] = data
          .filter(d => d.products)
          .map(d => {
            const p = d.products as {
              brand: string;
              model_name: string;
              category: string;
              voltage_v: number | null;
              chemistry: string | null;
              brands?: { fault_code_prefix: string | null } | null;
            };
            return {
              id: d.id,
              product_id: d.product_id,
              brand: p.brand,
              model: p.model_name,
              category: p.category,
              voltage_v: p.voltage_v,
              chemistry: p.chemistry,
              fault_code_prefix: p.brands?.fault_code_prefix ?? null,
            };
          });
        setProducts(mapped);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [user]);

  const brands = Array.from(new Set(products.map(p => p.brand))).filter(Boolean);
  const categories = Array.from(new Set(products.map(p => p.category))).filter(Boolean);

  return { products, loading, brands, categories };
}
