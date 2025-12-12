import { useState, useEffect, useRef } from "react";
import { useAuth } from "./useAuth";

export interface Pedido {
  id: string;
  numero_pedido: string;
  cliente_id: string;
  usuario_asignado_id?: string;
  tipo_entrega: "retiro" | "entrega";
  direccion_entrega: string;
  fecha_compromiso: string;
  estado:
    | "recepcionado"
    | "asignado"
    | "en_preparacion"
    | "espera_decision_cliente"
    | "listo_entrega"
    | "listo_retiro"
    | "completado"
    | "cancelado";
  notas?: string;
  motivo_cancelacion?: string;
  total: number;
  created_at?: string;
  updated_at?: string;
  completado_at?: string;
  cancelado_at?: string;
}

export interface PedidoItem {
  id?: string;
  pedido_id: string;
  producto_id: string;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
  created_at?: string;
}

export interface CrearPedidoCompleto {
  pedido: Omit<Pedido, "id" | "created_at" | "updated_at">;
  items: Array<{
    producto_id: string;
    cantidad: number;
    precio_unitario: number;
  }>;
}

export function usePedidos() {
  const { supabase, userRole, user } = useAuth();
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Dedupe concurrent fetches and cache pedido items to avoid duplicate loads
  const itemsCacheRef = useRef<Map<string, any[]>>(new Map());
  const itemsInflightRef = useRef<Map<string, Promise<any[]>>>(new Map());

  const fetchPedidos = async () => {
    try {
        setIsLoading(true);
        console.debug("[usePedidos] Fetching pedidos from Supabase...");
      // Si es bodeguero, traer sólo pedidos asignados a este usuario
      if (userRole === "bodeguero") {
        console.debug("[usePedidos] Usuario bodeguero: obteniendo asignaciones activas...");
        const { data: asigns, error: asignError } = await supabase
          .from("pedido_asignaciones")
          .select("pedido_id")
          .eq("usuario_id", user?.id)
          .eq("estado_asignacion", "activa");

        if (asignError) {
          console.error("[usePedidos] Error fetching assignments:", asignError);
          throw asignError;
        }

        const allowedIds = (asigns || []).map((a: any) => a.pedido_id);
        if (allowedIds.length === 0) {
          console.debug("[usePedidos] No hay pedidos asignados para este bodeguero");
          setPedidos([]);
          setIsLoading(false);
          return;
        }

        const { data, error } = await supabase
          .from("pedidos")
          .select("*")
          .in("id", allowedIds)
          .order("created_at", { ascending: false });

        if (error) {
          console.error("[usePedidos] Error fetching pedidos by ids:", error);
          throw error;
        }

        console.debug("[usePedidos] Pedidos fetched for bodeguero:", data?.length || 0);
        setPedidos(data || []);
        setIsLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from("pedidos")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("[usePedidos] Error fetching pedidos:", error);
        throw error;
      }
      console.debug(
        "[usePedidos] Pedidos fetched:",
        data?.length || 0,
        "records"
      );
      setPedidos(data || []);
      } catch (err: any) {
        console.error("[usePedidos] Exception:", err);
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
  };

  const fetchPedidosPorCliente = async (clienteId: string) => {
    try {
      console.log("[usePedidos] Fetching pedidos for cliente:", clienteId);
      const { data, error } = await supabase
        .from("pedidos")
        .select("*")
        .eq("cliente_id", clienteId)
        .order("created_at", { ascending: false });

      if (error) {
        console.error("[usePedidos] Error fetching pedidos by cliente:", error);
        throw error;
      }
      console.log(
        "[usePedidos] Pedidos by cliente:",
        data?.length || 0,
        "records"
      );
      return data || [];
    } catch (err: any) {
      console.error("[usePedidos] Exception:", err);
      setError(err.message);
      return [];
    }
  };

  const fetchPedidoItems = async (pedidoId: string) => {
    // Simple in-memory cache to avoid fetching the same pedido items multiple times
    if (itemsCacheRef.current.has(pedidoId)) {
      return itemsCacheRef.current.get(pedidoId) || [];
    }

    if (itemsInflightRef.current.has(pedidoId)) {
      return itemsInflightRef.current.get(pedidoId)!;
    }

    const p = (async () => {
      try {
        console.log("[usePedidos] Fetching items for pedido:", pedidoId);
        const { data, error } = await supabase
          .from("pedido_items")
          .select("*, productos(nombre, precio, stock, tipo_alergia)")
          .eq("pedido_id", pedidoId);

        if (error) {
          console.error("[usePedidos] Error fetching pedido items:", error);
          throw error;
        }
        console.log("[usePedidos] Items fetched:", data?.length || 0);
        itemsCacheRef.current.set(pedidoId, data || []);
        return data || [];
      } catch (err: any) {
        console.error("[usePedidos] Exception:", err);
        itemsCacheRef.current.set(pedidoId, []);
        return [];
      } finally {
        itemsInflightRef.current.delete(pedidoId);
      }
    })();

    itemsInflightRef.current.set(pedidoId, p);
    return p;
  };

  const fetchPedidoItemsBatch = async (pedidoIds: string[]) => {
    // Filter out IDs we already have in cache
    const toFetch = (pedidoIds || []).filter((id) => !itemsCacheRef.current.has(id));
    if (toFetch.length === 0) {
      // build a map of cached arrays
      const result: Record<string, any[]> = {};
      for (const id of pedidoIds) result[id] = itemsCacheRef.current.get(id) || [];
      return result;
    }

    try {
      console.debug("[usePedidos] Batch fetching items for pedidos:", toFetch.length);
      const { data, error } = await supabase
        .from("pedido_items")
        .select("*, productos(nombre, precio, stock, tipo_alergia)")
        .in("pedido_id", toFetch);

      if (error) {
        console.error("[usePedidos] Error batch fetching pedido items:", error);
        throw error;
      }

      // group by pedido_id
      const map: Record<string, any[]> = {};
      (data || []).forEach((row: any) => {
        const pid = row.pedido_id;
        if (!map[pid]) map[pid] = [];
        map[pid].push(row);
      });

      // populate cache for fetched ids
      for (const id of toFetch) {
        itemsCacheRef.current.set(id, map[id] || []);
      }

      // return full map for requested ids
      const result: Record<string, any[]> = {};
      for (const id of pedidoIds) result[id] = itemsCacheRef.current.get(id) || [];
      return result;
    } catch (err: any) {
      console.error("[usePedidos] Exception in fetchPedidoItemsBatch:", err);
      // Return cached entries where possible
      const result: Record<string, any[]> = {};
      for (const id of pedidoIds) result[id] = itemsCacheRef.current.get(id) || [];
      return result;
    }
  };

  const crearPedidoCompleto = async ({
    pedido,
    items,
  }: CrearPedidoCompleto) => {
    try {
      console.log("[usePedidos] Creating pedido completo:", { pedido, items });

      // 1. Verificar stock disponible para todos los productos
      for (const item of items) {
        const { data: producto, error: productoError } = await supabase
          .from("productos")
          .select("stock, nombre")
          .eq("id", item.producto_id)
          .single();

        if (productoError) {
          console.error("[usePedidos] Error checking stock:", productoError);
          throw new Error(`Error al verificar stock del producto`);
        }

        if (producto.stock < item.cantidad) {
          throw new Error(
            `Stock insuficiente para ${producto.nombre}. Disponible: ${producto.stock}, Requerido: ${item.cantidad}`
          );
        }
      }

      // 2. Crear el pedido
      const { data: pedidoCreado, error: pedidoError } = await supabase
        .from("pedidos")
        .insert([pedido])
        .select()
        .single();

      if (pedidoError) {
        console.error("[usePedidos] Error creating pedido:", pedidoError);
        throw pedidoError;
      }

      console.log("[usePedidos] Pedido created:", pedidoCreado);

      // 3. Crear los items del pedido Y descontar stock
      const pedidoItems = items.map((item) => ({
        pedido_id: pedidoCreado.id,
        producto_id: item.producto_id,
        cantidad: item.cantidad,
        precio_unitario: item.precio_unitario,
        subtotal: item.cantidad * item.precio_unitario,
      }));

      const { data: itemsCreados, error: itemsError } = await supabase
        .from("pedido_items")
        .insert(pedidoItems)
        .select();

      if (itemsError) {
        console.error("[usePedidos] Error creating items:", itemsError);
        throw itemsError;
      }

      console.log("[usePedidos] Items created:", itemsCreados?.length || 0);

      // 4. NOTA: los triggers en la base de datos ya se encargan de descontar
      // el stock cuando se insertan registros en `pedido_items`. Para evitar
      // descuentos dobles eliminamos la actualización manual de `productos`.
      // Se asume que los triggers de Supabase registran movimientos en
      // `movimientos_inventario` y gestionan la trazabilidad.

      // Refrescar la lista de pedidos
      await fetchPedidos();

      return { pedido: pedidoCreado, items: itemsCreados };
    } catch (err: any) {
      console.error("[usePedidos] Exception:", err);
      setError(err.message);
      throw err;
    }
  };

  const crearPedido = async (
    pedido: Omit<Pedido, "id" | "created_at" | "updated_at">
  ) => {
    try {
      console.log("[usePedidos] Creating pedido:", pedido);
      const { data, error } = await supabase
        .from("pedidos")
        .insert([pedido])
        .select()
        .single();

      if (error) {
        console.error("[usePedidos] Error creating pedido:", error);
        throw error;
      }
      await fetchPedidos();
      return data;
    } catch (err: any) {
      console.error("[usePedidos] Exception:", err);
      setError(err.message);
      throw err;
    }
  };

  const actualizarEstadoPedido = async (
    pedidoId: string,
    nuevoEstado: Pedido["estado"]
  ) => {
    try {
      console.log(
        "[usePedidos] Updating pedido estado:",
        pedidoId,
        nuevoEstado
      );
      const { data, error } = await supabase
        .from("pedidos")
        .update({ estado: nuevoEstado })
        .eq("id", pedidoId)
        .select()
        .single();

      if (error) {
        console.error("[usePedidos] Error updating estado:", error);
        throw error;
      }
      await fetchPedidos();
      return data;
    } catch (err: any) {
      console.error("[usePedidos] Exception:", err);
      setError(err.message);
      throw err;
    }
  };

  const validateEstadoTransition = (
    current: Pedido["estado"],
    next: Pedido["estado"],
    role: "logistica" | "sac" | "bodeguero" | null
  ): { ok: boolean; reason?: string } => {
    // No permitir volver a 'recepcionado'
    if (next === "recepcionado") {
      return { ok: false, reason: "No se permite volver a 'recepcionado'" };
    }

    // Estados terminales: una vez completado o cancelado no hay más transiciones
    if (current === "completado" || current === "cancelado") {
      return { ok: false, reason: "El pedido ya está en estado final" };
    }

    // Definir transiciones permitidas y roles requeridos
    const rules: Record<Pedido["estado"], Array<{ to: Pedido["estado"]; roles: ("logistica" | "sac" | "bodeguero" | null)[] }>> = {
      recepcionado: [
        { to: "asignado", roles: ["logistica"] },
        { to: "cancelado", roles: ["logistica", "sac"] },
      ],
      asignado: [
        // Ahora tanto logística como bodeguero pueden comenzar preparación
        { to: "en_preparacion", roles: ["logistica", "bodeguero"] },
        { to: "cancelado", roles: ["logistica", "sac"] },
      ],
      en_preparacion: [
        // logística y bodeguero pueden marcar como listo
        { to: "listo_entrega", roles: ["logistica", "bodeguero"] },
        { to: "listo_retiro", roles: ["logistica", "bodeguero"] },
        { to: "espera_decision_cliente", roles: ["sac"] },
        { to: "cancelado", roles: ["logistica", "sac"] },
      ],
      espera_decision_cliente: [
        { to: "en_preparacion", roles: ["sac"] },
        { to: "cancelado", roles: ["sac"] },
      ],
      listo_entrega: [{ to: "completado", roles: ["logistica"] }],
      listo_retiro: [{ to: "completado", roles: ["logistica"] }],
      completado: [],
      cancelado: [],
    };

    const allowed = rules[current]?.some((r) => {
      if (r.to !== next) return false;
      return r.roles.includes(role);
    });

    if (allowed) return { ok: true };

    return { ok: false, reason: `Transición no permitida desde '${current}' a '${next}' para el rol '${role}'` };
  };

  const attemptActualizarEstadoPedido = async (
    pedidoId: string,
    nuevoEstado: Pedido["estado"]
  ) => {
    try {
      // Obtener el estado actual desde la BD para validar
      const { data: pedidoDB, error: pedidoError } = await supabase
        .from("pedidos")
        .select("estado")
        .eq("id", pedidoId)
        .maybeSingle();

      if (pedidoError) {
        console.error("[usePedidos] Error fetching pedido for transition:", pedidoError);
        throw pedidoError;
      }

      if (!pedidoDB) {
        throw new Error("Pedido no encontrado");
      }

      const currentEstado = pedidoDB.estado as Pedido["estado"];

      // Si el usuario es bodeguero, verificar que exista una asignación activa para este pedido
      if (userRole === "bodeguero") {
        try {
          const { data: asignacion, error: asignError } = await supabase
            .from("pedido_asignaciones")
            .select("*")
            .eq("pedido_id", pedidoId)
            .eq("usuario_id", user?.id)
            .eq("estado_asignacion", "activa")
            .maybeSingle();

          if (asignError) {
            console.error("[usePedidos] Error checking assignment:", asignError);
            throw asignError;
          }

          if (!asignacion) {
            throw new Error("No autorizado: este pedido no está asignado a usted");
          }
        } catch (e) {
          throw e;
        }
      }

      const validation = validateEstadoTransition(currentEstado, nuevoEstado, userRole ?? null);

      if (!validation.ok) {
        throw new Error(validation.reason || "Transición no permitida");
      }

      // Delegar al actualizador de bajo nivel
      return await actualizarEstadoPedido(pedidoId, nuevoEstado);
    } catch (err: any) {
      console.error("[usePedidos] attemptActualizarEstadoPedido exception:", err);
      setError(err.message || String(err));
      throw err;
    }
  };

  useEffect(() => {
    if (supabase) {
        fetchPedidos();
    }
    // Re-ejecutar cuando cambie el role o el usuario para evitar exponer datos de otro usuario
  }, [supabase, userRole, user?.id]);

  return {
    pedidos,
    isLoading,
    error,
    fetchPedidos,
    fetchPedidosPorCliente,
    fetchPedidoItems,
    fetchPedidoItemsBatch,
    crearPedido,
    crearPedidoCompleto,
    actualizarEstadoPedido,
    attemptActualizarEstadoPedido,
  };
}
