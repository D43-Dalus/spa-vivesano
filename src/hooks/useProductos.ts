import { useState, useEffect } from "react";
import { useAuth } from "./useAuth";

export interface Producto {
  id: string;
  nombre: string;
  precio: number;
  stock: number;
  tipo_producto?: string;
  condicion_almacenamiento?: string;
  tipo_alergia?: string[];
  stock_minimo?: number;
  activo?: boolean;
  created_at?: string;
}

export function useProductos() {
  const { supabase } = useAuth();
  const [productos, setProductos] = useState<Producto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProductos = async () => {
    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from("productos")
        .select("*")
        .order("nombre", { ascending: true });

      if (error) throw error;
      const normalized = (data || []).map((p: any) => ({
        ...p,
        tipo_alergia: p.tipo_alergia || [],
      }));
      setProductos(normalized);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const buscarProductos = async (searchTerm: string) => {
    try {
      console.log("[useProductos] Searching productos:", searchTerm);
      const { data, error } = await supabase
        .from("productos")
        .select("*")
        .ilike("nombre", `%${searchTerm}%`)
        .order("nombre", { ascending: true });

      if (error) {
        console.error("[useProductos] Search error:", error);
        throw error;
      }
      console.log(
        "[useProductos] Search results:",
        data?.length || 0,
        "records"
      );
      const normalized = (data || []).map((p: any) => ({
        ...p,
        tipo_alergia: p.tipo_alergia || [],
      }));
      return normalized;
    } catch (err: any) {
      console.error("[useProductos] Search exception:", err);
      setError(err.message);
      return [];
    }
  };

  const crearProducto = async (
    producto: Omit<Producto, "id" | "created_at">
  ) => {
    try {
      console.log("[useProductos] Creating producto:", producto);
      const { data, error } = await supabase
        .from("productos")
        .insert([producto])
        .select()
        .single();

      if (error) throw error;
      console.log("[useProductos] Producto created:", data);
      await fetchProductos();
      return data;
    } catch (err: any) {
      console.error("[useProductos] Create error:", err);
      setError(err.message);
      throw err;
    }
  };

  const actualizarProducto = async (
    productoId: string,
    producto: Partial<Producto>
  ) => {
    try {
      console.log("[useProductos] Updating producto:", productoId, producto);
      const { data, error } = await supabase
        .from("productos")
        .update(producto)
        .eq("id", productoId)
        .select()
        .single();

      if (error) throw error;
      console.log("[useProductos] Producto updated:", data);
      await fetchProductos();
      return data;
    } catch (err: any) {
      console.error("[useProductos] Update error:", err);
      setError(err.message);
      throw err;
    }
  };

  const actualizarStock = async (productoId: string, nuevaCantidad: number) => {
    try {
      const { data, error } = await supabase
        .from("productos")
        .update({ stock: nuevaCantidad })
        .eq("id", productoId)
        .select()
        .single();

      if (error) throw error;
      await fetchProductos();
      return data;
    } catch (err: any) {
      setError(err.message);
      throw err;
    }
  };

  useEffect(() => {
    if (supabase) {
      fetchProductos();
    }
  }, [supabase]);

  return {
    productos,
    isLoading,
    error,
    fetchProductos,
    buscarProductos,
    crearProducto,
    actualizarProducto,
    actualizarStock,
  };
}
