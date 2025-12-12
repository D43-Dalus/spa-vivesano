import { useEffect, useState } from "react";
import { User, CheckCircle, Clock, Package } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "./ui/dialog";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { RadioGroup, RadioGroupItem } from "./ui/radio-group";
import { Label } from "./ui/label";
import { toast } from "sonner";
import { useAuth } from "../hooks/useAuth";
import { usePedidos } from "../hooks/usePedidos";

interface Colaborador {
  id: string;
  nombre: string;
  disponibilidad?: "Disponible" | "Ocupado" | "Parcial";
  pedidosActivos?: number;
  pedidosCompletados?: number;
}

interface AsignarPedidoModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pedido: any;
  onConfirmar: (colaboradorId: string) => void;
}

export function AsignarPedidoModal({
  open,
  onOpenChange,
  pedido,
  onConfirmar,
}: AsignarPedidoModalProps) {
  const [colaboradorSeleccionado, setColaboradorSeleccionado] =
    useState<string>("");
  const [colaboradores, setColaboradores] = useState<Colaborador[]>([]);
  const { supabase } = useAuth();
  const { attemptActualizarEstadoPedido } = usePedidos();

  useEffect(() => {
    if (!open) return;
    (async () => {
      // Cargar colaboradores desde la vista agregada v_colaboradores_bodega
      try {
        const { data, error } = await supabase
          .from("v_colaboradores_bodega")
          .select("id, nombre_completo, pedidos_activos, pedidos_completados, disponibilidad")
          .eq("activo", true);

        // La vista ya filtra por rol = 'bodeguero' en su definición; si la vista no existe,
        // caemos al fallback de la consulta anterior.
        if (error) throw error;
        setColaboradores(
          (data || []).map((u: any) => ({
            id: u.id,
            nombre: u.nombre_completo,
            pedidosActivos: u.pedidos_activos ?? 0,
            pedidosCompletados: u.pedidos_completados ?? 0,
            disponibilidad: u.disponibilidad ?? "Disponible",
          }))
        );
      } catch (err) {
        console.warn("[AsignarPedidoModal] vista v_colaboradores_bodega no disponible, intentando cargar desde usuarios:", err);
        try {
          const { data, error } = await supabase
            .from("usuarios")
            .select("id, nombre_completo, activo")
            .eq("rol", "bodeguero")
            .eq("activo", true);
          if (error) throw error;
          setColaboradores(
            (data || []).map((u: any) => ({
              id: u.id,
              nombre: u.nombre_completo,
              pedidosActivos: 0,
              pedidosCompletados: 0,
              disponibilidad: "Disponible",
            }))
          );
        } catch (err2) {
          console.error("[AsignarPedidoModal] error loading colaboradores:", err2);
          toast.error("No se pudo cargar colaboradores");
        }
      }
    })();
  }, [open, supabase]);

  const handleConfirmar = async () => {
    if (!colaboradorSeleccionado) {
      toast.error("Debe seleccionar un colaborador");
      return;
    }

    try {
      // Resolver UUID real del pedido. En la UI `pedido.id` a veces es el número legible (PED-...)
      // Si ya recibimos un UUID (formato hex-4), lo usamos; si no, consultamos por `numero_pedido`.
      let pedidoUuid = pedido?.id;
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!pedidoUuid || !uuidRegex.test(pedidoUuid)) {
        // intentar usar campo alternativo
        if (pedido?.uuid && uuidRegex.test(pedido.uuid)) {
          pedidoUuid = pedido.uuid;
        } else if (pedido?.numero_pedido) {
          // buscar en la BD
          const { data: p, error: pErr } = await supabase
            .from("pedidos")
            .select("id")
            .eq("numero_pedido", pedido.numero_pedido)
            .maybeSingle();
          if (pErr) throw pErr;
          if (!p) throw new Error("No se encontró el pedido en la base de datos");
          pedidoUuid = p.id;
        } else if (typeof pedido?.id === "string" && pedido.id.startsWith("PED-")) {
          // fallback: buscar por campo numero_pedido igual a pedido.id
          const { data: p2, error: p2Err } = await supabase
            .from("pedidos")
            .select("id")
            .eq("numero_pedido", pedido.id)
            .maybeSingle();
          if (p2Err) throw p2Err;
          if (!p2) throw new Error("No se encontró el pedido en la base de datos");
          pedidoUuid = p2.id;
        } else {
          throw new Error("ID de pedido inválido");
        }
      }


      // Crear asignación en la tabla pedido_asignaciones
      const { data: insertData, error: insertError } = await supabase
        .from("pedido_asignaciones")
        .insert([
          {
            pedido_id: pedidoUuid,
            usuario_id: colaboradorSeleccionado,
            estado_asignacion: "activa",
          },
        ])
        .select()
        .single();

      if (insertError) throw insertError;

      // Actualizar estado del pedido a 'asignado' y usuario_asignado_id usando el UUID resuelto
      await supabase
        .from("pedidos")
        .update({ usuario_asignado_id: colaboradorSeleccionado })
        .eq("id", pedidoUuid);

      // Usar wrapper para validar transición a 'asignado' (usar pedidoUuid resuelto)
      try {
        await attemptActualizarEstadoPedido(pedidoUuid, "asignado");
      } catch (e) {
        // Si falla la transición, avisar pero la asignación ya quedó registrada
        console.warn("Asignación creada pero no se pudo marcar pedido como asignado:", e);
      }

      const colaborador = colaboradores.find((c) => c.id === colaboradorSeleccionado);
      onConfirmar(colaboradorSeleccionado);
      const displayId = pedido?.numero_pedido || pedido?.id || pedidoUuid;
      toast.success(`Pedido ${displayId} asignado a ${colaborador?.nombre || colaboradorSeleccionado}`, {
        description: "El colaborador recibirá una notificación para iniciar la preparación.",
        duration: 4000,
      });
      setColaboradorSeleccionado("");
    } catch (err: any) {
      console.error("[AsignarPedidoModal] Error confirming assignment:", err);
      toast.error(err?.message || "Error al asignar pedido");
    }
  };

  const handleCancel = () => {
    setColaboradorSeleccionado("");
    onOpenChange(false);
  };

  if (!pedido) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
              <User className="w-5 h-5 text-blue-600" />
            </div>
            Asignar Pedido a Bodega
          </DialogTitle>
        </DialogHeader>

        {/* Información del pedido */}
        <div className="bg-gray-50 rounded-lg p-4 mb-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-gray-600">Pedido</p>
              <p className="text-gray-900">{pedido.id}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Cliente</p>
              <p className="text-gray-900">{pedido.cliente}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Productos</p>
              <p className="text-gray-900">{pedido.productos.length} ítems</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Fecha compromiso</p>
              <p className="text-gray-900">{pedido.fechaCompromiso}</p>
            </div>
          </div>
          {pedido.alergias && pedido.alergias.length > 0 && (
            <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded">
              <p className="text-sm text-red-800">
                <span className="font-medium">Alergias del cliente:</span>{" "}
                {pedido.alergias.join(", ")}
              </p>
            </div>
          )}
        </div>

        {/* Lista de colaboradores */}
        <div>
          <Label className="mb-3 block">
            Seleccionar Colaborador de Bodega
          </Label>
          <RadioGroup
            value={colaboradorSeleccionado}
            onValueChange={setColaboradorSeleccionado}
          >
            <div className="space-y-3">
              {colaboradores.map((colaborador) => {
                const disponibilidadConfig = {
                  Disponible: {
                    color: "bg-green-100 text-green-800 border-green-300",
                    icon: CheckCircle,
                  },
                  Parcial: {
                    color: "bg-yellow-100 text-yellow-800 border-yellow-300",
                    icon: Clock,
                  },
                  Ocupado: {
                    color: "bg-red-100 text-red-800 border-red-300",
                    icon: Package,
                  },
                };

                const config = disponibilidadConfig[colaborador.disponibilidad || "Disponible"] || {
                  color: "bg-gray-50 text-gray-800 border-gray-200",
                  icon: Package,
                };
                const Icon = config?.icon || Package;

                return (
                  <div
                    key={colaborador.id}
                    className={`flex items-center space-x-3 p-4 border rounded-lg cursor-pointer transition-colors ${
                      colaboradorSeleccionado === colaborador.id
                        ? "border-green-500 bg-green-50"
                        : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                    } ${
                      colaborador.disponibilidad === "Ocupado"
                        ? "opacity-60"
                        : ""
                    }`}
                    onClick={() => setColaboradorSeleccionado(colaborador.id)}
                  >
                    <RadioGroupItem
                      value={colaborador.id}
                      id={colaborador.id}
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <Label
                          htmlFor={colaborador.id}
                          className="cursor-pointer text-gray-900"
                        >
                          {colaborador.nombre}
                        </Label>
                        <Badge className={config.color}>
                          <Icon className="w-3 h-3 mr-1" />
                          {colaborador.disponibilidad}
                        </Badge>
                      </div>
                      <div className="flex gap-4 text-sm text-gray-600">
                        <span>Activos: {colaborador.pedidosActivos}</span>
                        <span>
                          Completados: {colaborador.pedidosCompletados}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </RadioGroup>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleCancel}>
            Cancelar
          </Button>
          <Button
            onClick={handleConfirmar}
            disabled={!colaboradorSeleccionado}
            className="bg-green-600 hover:bg-green-700"
          >
            Confirmar Asignación
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
