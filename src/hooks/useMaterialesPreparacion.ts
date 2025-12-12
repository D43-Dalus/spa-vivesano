import { useState, useEffect } from "react";
import { useAuth } from "./useAuth";

export interface MaterialPreparacion {
  id: string;
  nombre: string;
  tipo: "refrigerante" | "bolsa_frio" | "bolsa_calor";
  stock: number;
  stock_minimo?: number;
  created_at?: string;
  updated_at?: string;
}

export function useMaterialesPreparacion() {
  const { supabase } = useAuth();
  const [materiales, setMateriales] = useState<MaterialPreparacion[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMateriales = async () => {
    try {
      setIsLoading(true);
      console.log("[useMaterialesPreparacion] Fetching materiales...");
      const { data, error } = await supabase
        .from("materiales_preparacion")
        .select("*")
        .order("nombre", { ascending: true });

      if (error) {
        console.error("[useMaterialesPreparacion] Error fetching:", error);
        throw error;
      }
      console.log(
        "[useMaterialesPreparacion] Materiales fetched:",
        data?.length || 0
      );
      setMateriales(data || []);
    } catch (err: any) {
      console.error("[useMaterialesPreparacion] Exception:", err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const crearMaterial = async (
    material: Omit<MaterialPreparacion, "id" | "created_at" | "updated_at">
  ) => {
    try {
      console.log("[useMaterialesPreparacion] Creating material:", material);
      const { data, error } = await supabase
        .from("materiales_preparacion")
        .insert([material])
        .select()
        .single();

      if (error) {
        console.error("[useMaterialesPreparacion] Create error:", error);
        throw error;
      }
      console.log("[useMaterialesPreparacion] Material created:", data);
      await fetchMateriales();
      return data;
    } catch (err: any) {
      console.error("[useMaterialesPreparacion] Exception:", err);
      setError(err.message);
      throw err;
    }
  };

  const actualizarStock = async (materialId: string, nuevoStock: number) => {
    try {
      console.log(
        "[useMaterialesPreparacion] Updating stock:",
        materialId,
        nuevoStock
      );
      const { data, error } = await supabase
        .from("materiales_preparacion")
        .update({ stock: nuevoStock })
        .eq("id", materialId)
        .select()
        .single();

      if (error) {
        console.error("[useMaterialesPreparacion] Update error:", error);
        throw error;
      }
      console.log("[useMaterialesPreparacion] Stock updated:", data);
      await fetchMateriales();
      return data;
    } catch (err: any) {
      console.error("[useMaterialesPreparacion] Exception:", err);
      setError(err.message);
      throw err;
    }
  };

  useEffect(() => {
    if (supabase) {
      fetchMateriales();
    }
  }, [supabase]);

  return {
    materiales,
    isLoading,
    error,
    fetchMateriales,
    crearMaterial,
    actualizarStock,
  };
}
