import { useState } from "react";
import { useAuth } from "./useAuth";
import { usePedidos } from "./usePedidos";
import { toast } from "sonner";

export interface FaltanteRecord {
  id: string;
  pedido_id: string;
  producto_id: string;
  cantidad_solicitada: number;
  cantidad_faltante: number;
  causa: string;
  estado: string;
  decision_cliente?: string | null;
  created_at?: string;
  numero_pedido?: string;
  producto_nombre?: string;
}

export function useFaltantes() {
  const { supabase } = useAuth();
  const { attemptActualizarEstadoPedido } = usePedidos();
  const [faltantes, setFaltantes] = useState<FaltanteRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchFaltantes = async () => {
    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from("faltantes")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;

      const rows = data || [];

      // pedidos y productos
      const pedidoIds = Array.from(new Set(rows.map((r: any) => r.pedido_id)));
      const productoIds = Array.from(new Set(rows.map((r: any) => r.producto_id)));

      const pedidosMap: Record<string, any> = {};
      if (pedidoIds.length > 0) {
        const { data: pedidos } = await supabase
          .from("pedidos")
          .select("id, numero_pedido, cliente_id")
          .in("id", pedidoIds as any[]);
        (pedidos || []).forEach((p: any) => (pedidosMap[p.id] = p));
      }

      // clientes para su info de contacto
      const clienteIds = Array.from(new Set(Object.values(pedidosMap).map((p: any) => p.cliente_id).filter(Boolean)));
      const clientesMap: Record<string, any> = {};
      if (clienteIds.length > 0) {
        const { data: clientes } = await supabase
          .from("clientes")
          .select("id, nombre, apellido, telefono, email, alergias")
          .in("id", clienteIds as any[]);
        (clientes || []).forEach((c: any) => (clientesMap[c.id] = c));
      }

      const productosMap: Record<string, any> = {};
      if (productoIds.length > 0) {
        const { data: productos } = await supabase
          .from("productos")
          .select("id, nombre")
          .in("id", productoIds as any[]);
        (productos || []).forEach((p: any) => (productosMap[p.id] = p));
      }

      const enriched = (rows as any[]).map((r) => {
        const pedido = pedidosMap[r.pedido_id];
        const cliente = pedido ? clientesMap[pedido.cliente_id] : null;
        return {
          ...r,
          numero_pedido: pedido?.numero_pedido,
          producto_nombre: productosMap[r.producto_id]?.nombre,
          cliente_nombre: cliente ? `${cliente.nombre} ${cliente.apellido}` : undefined,
          cliente_telefono: cliente?.telefono,
          cliente_email: cliente?.email,
          cliente_alergias: cliente?.alergias || [],
        };
      });

      setFaltantes(enriched);
      return enriched;
    } catch (err: any) {
      console.error("[useFaltantes] fetch error:", err);
      toast.error(err.message || "Error al obtener faltantes");
      return [];
    } finally {
      setIsLoading(false);
    }
  };

  const crearFaltante = async (data: {
    pedido_id: string;
    producto_id: string;
    cantidad_solicitada: number;
    cantidad_faltante: number;
    causa: string;
  }) => {
    try {
      const { data: inserted, error } = await supabase
        .from("faltantes")
        .insert([data])
        .select()
        .single();
      if (error) throw error;

      // marcar pedido en espera de decisión (validar mediante el wrapper de usePedidos)
      try {
        await attemptActualizarEstadoPedido(
          data.pedido_id,
          "espera_decision_cliente"
        );
      } catch (err: any) {
        console.warn("[useFaltantes] No se pudo actualizar estado del pedido:", err?.message || err);
      }
      toast.success("Faltante registrado y notificado a SAC");
      // Emitir evento para que otras partes de la app puedan reaccionar (p. ej., mostrar indicador)
      try {
        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent("faltante:created", { detail: { pedido_id: data.pedido_id } })
          );
        }
      } catch (e) {
        // ignore
      }
      await fetchFaltantes();
      return inserted;
    } catch (err: any) {
      console.error("[useFaltantes] crear error:", err);
      toast.error(err.message || "Error al crear faltante");
      throw err;
    }
  };

  const resolverFaltante = async (
    id: string,
    decision_texto: string,
    opciones?: { cambiarPedidoEstado?: "en_preparacion" | "cancelado" }
  ) => {
    try {
      const { data, error } = await supabase
        .from("faltantes")
        .update({ estado: "resuelto", decision_cliente: decision_texto })
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;

      // actualizar estado del pedido si se solicitó (validar mediante el wrapper de usePedidos)
      if (opciones?.cambiarPedidoEstado && data) {
        try {
          await attemptActualizarEstadoPedido(data.pedido_id, opciones.cambiarPedidoEstado);
        } catch (err: any) {
          console.warn("[useFaltantes] No se pudo actualizar estado del pedido tras resolver faltante:", err?.message || err);
        }
      }

      toast.success("Faltante resuelto y decisión registrada");
      await fetchFaltantes();
      return data;
    } catch (err: any) {
      console.error("[useFaltantes] resolver error:", err);
      toast.error(err.message || "Error al resolver faltante");
      throw err;
    }
  };

  const fetchFaltanteById = async (id: string) => {
    try {
      const { data, error } = await supabase
        .from("faltantes")
        .select("*")
        .eq("id", id)
        .single();
      if (error) throw error;

      const r = data as any;

      // obtener pedido y producto relacionados
      const { data: pedido } = await supabase
        .from("pedidos")
        .select("id, numero_pedido")
        .eq("id", r.pedido_id)
        .single();
      const { data: producto } = await supabase
        .from("productos")
        .select("id, nombre")
        .eq("id", r.producto_id)
        .single();

      const enriched = {
        ...r,
        numero_pedido: pedido?.numero_pedido,
        producto_nombre: producto?.nombre,
      };
      return enriched;
    } catch (err: any) {
      console.error("[useFaltantes] fetchById error:", err);
      toast.error(err.message || "Error al obtener faltante");
      return null;
    }
  };

  return {
    faltantes,
    isLoading,
    fetchFaltantes,
    crearFaltante,
    resolverFaltante,
    fetchFaltanteById,
  };
}
