import { useState, useEffect } from "react";
import {
  ArrowLeft,
  Package,
  User,
  MapPin,
  Calendar,
  AlertCircle,
  CheckCircle,
  Clock,
  XCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import { Textarea } from "./ui/textarea";
import { Label } from "./ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "./ui/dialog";
import { toast } from "sonner";
import { usePedidos } from "../hooks/usePedidos";
import { useAuth } from "../hooks/useAuth";
import { useClientes } from "../hooks/useClientes";
import { AsignarPedidoModal } from "./AsignarPedidoModal";
import { ReportarFaltanteModal } from "./ReportarFaltanteModal";

interface DetallePedidoProps {
  pedidoId: string;
  onNavigate: (view: string) => void;
}

type EstadoPedido =
  | "Recepcionado"
  | "Asignado"
  | "En Preparación"
  | "Espera Decisión Cliente"
  | "Listo para Entrega"
  | "Listo para Retiro"
  | "Completado"
  | "Cancelado";

interface Producto {
  nombre: string;
  cantidad: number;
  stockDisponible: number;
  alergias?: string[];
}

interface Pedido {
  id: string;
  cliente: string;
  clienteEmail: string;
  clienteTelefono: string;
  alergias: string[];
  productos: Producto[];
  direccionEntrega: string;
  tipoEntrega: "retiro" | "entrega";
  fechaCompromiso: string;
  estado: EstadoPedido;
  colaboradorAsignado?: string;
  notas?: string;
  materialesEspeciales?: {
    refrigerante: boolean;
    bolsaFrio: boolean;
  };
}

const pedidoMock: Pedido = {
  id: "PED-1004",
  cliente: "Laura Sánchez",
  clienteEmail: "laura.sanchez@email.com",
  clienteTelefono: "+56 9 8765 4321",
  alergias: ["Gluten", "Lactosa"],
  productos: [
    { nombre: "Arroz Integral", cantidad: 3, stockDisponible: 45 },
    { nombre: "Quinoa Orgánica", cantidad: 2, stockDisponible: 7 },
    { nombre: "Aceite de Coco", cantidad: 1, stockDisponible: 28 },
  ],
  direccionEntrega: "Av. Providencia 1234, Providencia",
  tipoEntrega: "entrega",
  fechaCompromiso: "2025-12-10",
  estado: "Recepcionado",
  colaboradorAsignado: "Juan Díaz",
  notas: "Cliente con alergias severas, revisar con cuidado",
  materialesEspeciales: {
    refrigerante: false,
    bolsaFrio: true,
  },
};

export function DetallePedido({ pedidoId, onNavigate }: DetallePedidoProps) {
  const { pedidos, fetchPedidoItems, attemptActualizarEstadoPedido, fetchPedidos, isLoading } =
    usePedidos();
  const { supabase, userRole, user } = useAuth();
  const { clientes } = useClientes();
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [pedidoDbId, setPedidoDbId] = useState<string | null>(null);
  const [isAssignedToMe, setIsAssignedToMe] = useState(false);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [modalCambioEstadoAbierto, setModalCambioEstadoAbierto] =
    useState(false);
  const [modalCancelarAbierto, setModalCancelarAbierto] = useState(false);
  const [nuevoEstado, setNuevoEstado] = useState<EstadoPedido>("Recepcionado");
  const [notasCambio, setNotasCambio] = useState("");
  const [motivoCancelacion, setMotivoCancelacion] = useState("");
  const [modalReportarFaltanteOpen, setModalReportarFaltanteOpen] = useState(false);
  const [productoSeleccionadoParaFaltante, setProductoSeleccionadoParaFaltante] = useState<any>(null);
  const [modalAsignarOpen, setModalAsignarOpen] = useState(false);

  // Cargar pedido y sus items
  useEffect(() => {
    const cargarPedido = async () => {
      const pedidoDB = pedidos.find(
        (p) => p.numero_pedido === pedidoId || p.id === pedidoId
      );
      if (!pedidoDB) {
        console.log("[DetallePedido] Pedido no encontrado:", pedidoId);
        return;
      }

      const cliente = clientes.find((c) => c.id === pedidoDB.cliente_id);
      const items = await fetchPedidoItems(pedidoDB.id);

      console.log("[DetallePedido] Items fetched:", items);

      // Helper para parsear alergias
      const parseTipoAlergia = (tipo_alergia: any): string[] => {
        if (!tipo_alergia) return [];
        if (Array.isArray(tipo_alergia)) return tipo_alergia;

        // Si es un string, intentar parsearlo
        if (typeof tipo_alergia === "string") {
          // Formato PostgreSQL array: {lactosa,gluten}
          if (tipo_alergia.startsWith("{") && tipo_alergia.endsWith("}")) {
            const content = tipo_alergia.slice(1, -1);
            if (!content || content === "]" || content === "") return [];
            return content
              .split(",")
              .map((s) => s.replace(/"/g, "").trim())
              .filter(Boolean);
          }
          // Intentar parsear como JSON
          try {
            return JSON.parse(tipo_alergia);
          } catch {
            return [];
          }
        }
        return [];
      };

      // Transformar items a formato del componente (incluye product id)
      const productosTransformados = items.map((item: any) => ({
        id: item.producto_id,
        nombre: item.productos?.nombre || "Producto desconocido",
        cantidad: item.cantidad,
        stockDisponible: item.productos?.stock || 0,
        alergias: parseTipoAlergia(item.productos?.tipo_alergia),
      }));

      console.log(
        "[DetallePedido] Productos transformados:",
        productosTransformados
      );
      setProductos(productosTransformados);

      const pedidoTransformado: Pedido = {
        id: pedidoDB.numero_pedido,
        cliente: cliente
          ? `${cliente.nombre} ${cliente.apellido}`
          : "Cliente desconocido",
        clienteEmail: cliente?.email || "",
        clienteTelefono: cliente?.telefono || "",
        alergias: cliente?.alergias || [],
        productos: productosTransformados,
        direccionEntrega: pedidoDB.direccion_entrega,
        tipoEntrega: pedidoDB.tipo_entrega,
        fechaCompromiso: pedidoDB.fecha_compromiso,
        estado: mapEstadoDB(pedidoDB.estado),
        colaboradorAsignado: undefined,
        notas: pedidoDB.notas,
        materialesEspeciales: {
          refrigerante: !!(pedidoDB as any).necesita_gel_refrigerante,
          bolsaFrio: !!(pedidoDB as any).necesita_bolsa_frio,
        },
      };

      setPedido(pedidoTransformado);
      setPedidoDbId(pedidoDB.id);
      setNuevoEstado(pedidoTransformado.estado);
    };

    if (pedidos.length > 0 && clientes.length > 0) {
      cargarPedido();
    }
  }, [pedidoId, pedidos, clientes]);

  // Verificar si el pedido está asignado al usuario actual (para bodegueros)
  useEffect(() => {
    if (!pedidoDbId || !user) return;
    (async () => {
      try {
        const { data, error } = await supabase
          .from("pedido_asignaciones")
          .select("*")
          .eq("pedido_id", pedidoDbId)
          .eq("usuario_id", user.id)
          .eq("estado_asignacion", "activa")
          .maybeSingle();
        if (error) throw error;
        setIsAssignedToMe(!!data);
      } catch (err) {
        console.error("[DetallePedido] Error checking assignment:", err);
        setIsAssignedToMe(false);
      }
    })();
  }, [pedidoDbId, user, supabase]);

  const mapEstadoDB = (estado: string): EstadoPedido => {
    switch (estado) {
      case "recepcionado":
        return "Recepcionado";
      case "asignado":
        return "Asignado";
      case "en_preparacion":
        return "En Preparación";
      case "espera_decision_cliente":
        return "Espera Decisión Cliente";
      case "listo_entrega":
        return "Listo para Entrega";
      case "listo_retiro":
        return "Listo para Retiro";
      case "completado":
        return "Completado";
      case "cancelado":
        return "Cancelado";
      default:
        return "Recepcionado";
    }
  };

  const mapEstadoToDB = (estado: EstadoPedido): string => {
    switch (estado) {
      case "Recepcionado":
        return "recepcionado";
      case "Asignado":
        return "asignado";
      case "En Preparación":
        return "en_preparacion";
      case "Espera Decisión Cliente":
        return "espera_decision_cliente";
      case "Listo para Entrega":
        return "listo_entrega";
      case "Listo para Retiro":
        return "listo_retiro";
      case "Completado":
        return "completado";
      case "Cancelado":
        return "cancelado";
      default:
        return "recepcionado";
    }
  };

  if (isLoading || !pedido) {
    return (
      <div className="flex items-center justify-center h-96">
        <p className="text-gray-600">Cargando pedido...</p>
      </div>
    );
  }

  const estadosConfig: Record<
    EstadoPedido,
    { color: string; icon: any; siguiente?: EstadoPedido[] }
  > = {
    Recepcionado: {
      color: "bg-blue-100 text-blue-800 border-blue-300",
      icon: Package,
      siguiente: ["Asignado", "Cancelado"],
    },
    Asignado: {
      color: "bg-purple-100 text-purple-800 border-purple-300",
      icon: User,
      siguiente: ["En Preparación", "Cancelado"],
    },
    "En Preparación": {
      color: "bg-orange-100 text-orange-800 border-orange-300",
      icon: Clock,
      siguiente: [
        "Espera Decisión Cliente",
        "Listo para Entrega",
        "Listo para Retiro",
        "Cancelado",
      ],
    },
    "Espera Decisión Cliente": {
      color: "bg-yellow-100 text-yellow-800 border-yellow-300",
      icon: AlertCircle,
      siguiente: ["En Preparación", "Cancelado"],
    },
    "Listo para Entrega": {
      color: "bg-green-100 text-green-800 border-green-300",
      icon: CheckCircle,
      siguiente: ["Completado"],
    },
    "Listo para Retiro": {
      color: "bg-green-100 text-green-800 border-green-300",
      icon: CheckCircle,
      siguiente: ["Completado"],
    },
    Completado: {
      color: "bg-gray-100 text-gray-800 border-gray-300",
      icon: CheckCircle,
    },
    Cancelado: {
      color: "bg-red-100 text-red-800 border-red-300",
      icon: XCircle,
    },
  };

  const config = estadosConfig[pedido.estado];
  const Icon = config.icon;

  const handleCambiarEstado = () => {
    setNuevoEstado(pedido.estado);
    setNotasCambio("");
    setModalCambioEstadoAbierto(true);
  };

  const handleConfirmarCambioEstado = async () => {
    if (!notasCambio.trim()) {
      toast.error("Debes agregar notas sobre el cambio de estado");
      return;
    }

    try {
      const pedidoDB = pedidos.find((p) => p.numero_pedido === pedidoId);
      if (!pedidoDB) return;

      // Verificar consistencia de stock antes de confirmar
      const productosConStockInsuficiente = productos.filter(
        (p) => p.stockDisponible < p.cantidad
      );

      if (
        productosConStockInsuficiente.length > 0 &&
        (nuevoEstado === "Listo para Entrega" ||
          nuevoEstado === "Listo para Retiro" ||
          nuevoEstado === "Completado")
      ) {
        toast.error("Stock insuficiente para completar el pedido", {
          description: `Los siguientes productos no tienen stock suficiente: ${productosConStockInsuficiente
            .map((p) => p.nombre)
            .join(", ")}`,
          duration: 5000,
        });
        return;
      }

      await attemptActualizarEstadoPedido(
        pedidoDB.id,
        mapEstadoToDB(nuevoEstado) as any
      );
      setPedido({ ...pedido, estado: nuevoEstado });
      toast.success(`Estado actualizado a: ${nuevoEstado}`);
      setModalCambioEstadoAbierto(false);
    } catch (err: any) {
      toast.error(err?.message || "Error al actualizar estado");
    }
  };

  const handleCancelar = () => {
    setMotivoCancelacion("");
    setModalCancelarAbierto(true);
  };

  const handleOpenAsignar = () => {
    setModalAsignarOpen(true);
  };

  const handleConfirmarAsignacionDetalle = async (colaboradorId: string) => {
    // refrescar la vista tras asignación
    try {
      if (pedidoDbId) {
        await fetchPedidoItems(pedidoDbId);
      }
    } catch (e) {
      // ignore
    }
    // volver a la lista de preparación para ver la asignación aplicada
    onNavigate("preparacion-pedidos");
  };

  const handleConfirmarCancelacion = async () => {
    if (!motivoCancelacion.trim()) {
      toast.error("Debes especificar el motivo de cancelación");
      return;
    }

    try {
      const pedidoDB = pedidos.find((p) => p.numero_pedido === pedidoId);
      if (!pedidoDB) return;

      await attemptActualizarEstadoPedido(pedidoDB.id, "cancelado");
      setPedido({ ...pedido, estado: "Cancelado" });
      toast.success("Pedido cancelado. Stock repuesto automáticamente.", {
        description: "Los productos han sido devueltos al inventario.",
      });
      setModalCancelarAbierto(false);
    } catch (err: any) {
      toast.error(err?.message || "Error al cancelar pedido");
    }
  };

  const verificarMaterialesEspeciales = () => {
    const necesitaRefrigerado = pedido.productos.some((p) =>
      ["Leche de Almendras", "Yogurt Griego"].includes(p.nombre)
    );
    const necesitaCongelado = pedido.productos.some((p) =>
      ["Hamburguesas Vegetales"].includes(p.nombre)
    );

    return { necesitaRefrigerado, necesitaCongelado };
  };

  const { necesitaRefrigerado, necesitaCongelado } =
    verificarMaterialesEspeciales();

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            onClick={() => onNavigate("preparacion-pedidos")}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Volver
          </Button>
          <div>
            <h1 className="text-3xl text-gray-900">Pedido {pedido.id}</h1>
            <p className="text-gray-600">Detalles completos del pedido</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Badge className={`${config.color} px-4 py-2`}>
            <Icon className="w-4 h-4 mr-2" />
            {pedido.estado}
          </Badge>
          {userRole === "logistica" && pedido.estado === "Recepcionado" && (
            <Button onClick={handleOpenAsignar} className="bg-green-600 hover:bg-green-700">
              <User className="w-4 h-4 mr-2" />
              Asignar
            </Button>
          )}
          {/* Botón para abrir la hoja de preparación: visible para logística o bodeguero asignado */}
          {((userRole === "logistica") || (userRole === "bodeguero" && isAssignedToMe)) && pedido.estado !== "En Preparación" && (
            <Button
              onClick={() => {
                // Navegar a la hoja de preparación usando el ID real de BD si está disponible
                const targetId = pedidoDbId || pedidoId;
                if (targetId) onNavigate("hoja-preparacion");
              }}
              className="bg-yellow-600 hover:bg-yellow-700 text-white"
            >
              Comenzar Preparación
            </Button>
          )}
          {pedido.estado !== "Completado" && pedido.estado !== "Cancelado" && (
            <>
              {userRole !== "bodeguero" || isAssignedToMe ? (
                <>
                  <Button variant="destructive" onClick={handleCancelar}>
                    Cancelar Pedido
                  </Button>
                </>
              ) : null}
            </>
          )}
        </div>
      </div>

      {/* Información del Cliente */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="w-5 h-5" />
            Información del Cliente
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-gray-600">Cliente</p>
              <p className="text-gray-900">{pedido.cliente}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Email</p>
              <p className="text-gray-900">{pedido.clienteEmail}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Teléfono</p>
              <p className="text-gray-900">{pedido.clienteTelefono}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Fecha Compromiso</p>
              <p className="text-gray-900">
                {new Date(pedido.fechaCompromiso).toLocaleDateString("es-CL")}
              </p>
            </div>
          </div>
          {pedido.alergias.length > 0 && (
            <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-600" />
                <p className="text-red-800">
                  <span className="font-semibold">Alergias:</span>{" "}
                  {pedido.alergias.join(", ")}
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dirección de Entrega */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="w-5 h-5" />
            Dirección de Entrega
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="capitalize">
              {pedido.tipoEntrega === "retiro"
                ? "Retiro en Tienda"
                : "Entrega a Domicilio"}
            </Badge>
            <p className="text-gray-900">{pedido.direccionEntrega}</p>
          </div>
        </CardContent>
      </Card>

      {/* Materiales de Preparación Especial */}
      {(necesitaRefrigerado || necesitaCongelado) && (
        <Card className="border-blue-200 bg-blue-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-blue-900">
              <Package className="w-5 h-5" />
              Verificación de Materiales Especiales
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {necesitaRefrigerado && (
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="refrigerante"
                    className="w-4 h-4"
                  />
                  <label
                    htmlFor="refrigerante"
                    className="text-sm text-blue-900"
                  >
                    Gel refrigerante disponible (productos refrigerados)
                  </label>
                </div>
              )}
              {necesitaCongelado && (
                <div className="flex items-center gap-2">
                  <input type="checkbox" id="bolsaFrio" className="w-4 h-4" />
                  <label htmlFor="bolsaFrio" className="text-sm text-blue-900">
                    Bolsa térmica frío disponible (productos congelados)
                  </label>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Productos del Pedido */}
      <Card>
        <CardHeader>
          <CardTitle>Productos del Pedido</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b">
                <tr>
                  <th className="text-left p-3 text-sm text-gray-600 min-w-[200px]">
                    Producto
                  </th>
                  <th className="text-center p-3 text-sm text-gray-600 w-32">
                    Cantidad
                  </th>
                  <th className="text-center p-3 text-sm text-gray-600 w-32">
                    Stock
                  </th>
                  <th className="text-left p-3 text-sm text-gray-600 min-w-[150px]">
                    Alergias
                  </th>
                  <th className="text-center p-3 text-sm text-gray-600 w-32">
                    Estado
                  </th>
                  <th className="text-center p-3 text-sm text-gray-600 w-40">
                    Acción
                  </th>
                </tr>
              </thead>
              <tbody>
                {pedido.productos.map((producto, idx) => (
                  <tr key={idx} className="border-b">
                    <td className="p-3 text-gray-900">{producto.nombre}</td>
                    <td className="p-3 text-center text-gray-900">
                      {producto.cantidad}
                    </td>
                    <td className="p-3 text-center text-gray-900">
                      {producto.stockDisponible}
                    </td>
                    <td className="p-3">
                      {producto.alergias && producto.alergias.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {producto.alergias.map((alergia, i) => (
                            <Badge
                              key={i}
                              variant="outline"
                              className="border-red-300 text-red-700 bg-red-50 text-xs capitalize"
                            >
                              {alergia.replace("_", " ")}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <span className="text-sm text-gray-500">—</span>
                      )}
                    </td>
                    <td className="p-3 text-center">
                      {producto.stockDisponible >= producto.cantidad ? (
                        <Badge className="bg-green-100 text-green-800 border-green-300">
                          Disponible
                        </Badge>
                      ) : (
                        <Badge variant="destructive">Insuficiente</Badge>
                      )}
                    </td>
                    <td className="p-3 text-center">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setProductoSeleccionadoParaFaltante(producto);
                          setModalReportarFaltanteOpen(true);
                        }}
                      >
                        Reportar faltante
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Modal Reportar Faltante */}
      {pedidoDbId && (
        <ReportarFaltanteModal
          open={modalReportarFaltanteOpen}
          onOpenChange={setModalReportarFaltanteOpen}
          producto={productoSeleccionadoParaFaltante}
          pedidoId={pedidoDbId}
          onConfirmar={() => setModalReportarFaltanteOpen(false)}
        />
      )}

      {/* Colaborador Asignado */}
      {pedido.colaboradorAsignado && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="w-5 h-5" />
              Colaborador Asignado
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-900">{pedido.colaboradorAsignado}</p>
          </CardContent>
        </Card>
      )}

      {/* Modal Asignar Pedido (desde detalle) */}
      <AsignarPedidoModal
        open={modalAsignarOpen}
        onOpenChange={setModalAsignarOpen}
        pedido={{ id: pedido.id, numero_pedido: pedidoId, cliente: pedido.cliente, productos: pedido.productos, fechaCompromiso: pedido.fechaCompromiso, alergias: pedido.alergias }}
        onConfirmar={handleConfirmarAsignacionDetalle}
      />

      {/* Notas */}
      {pedido.notas && (
        <Card>
          <CardHeader>
            <CardTitle>Notas del Pedido</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-700">{pedido.notas}</p>
          </CardContent>
        </Card>
      )}

      {/* Modal Cambio de Estado */}
      <Dialog
        open={modalCambioEstadoAbierto}
        onOpenChange={setModalCambioEstadoAbierto}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cambiar Estado del Pedido</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label>Nuevo Estado</Label>
              <Select
                value={nuevoEstado}
                onValueChange={(value: EstadoPedido) => setNuevoEstado(value)}
              >
                <SelectTrigger className="mt-1.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {config.siguiente?.map((estado) => (
                    <SelectItem key={estado} value={estado}>
                      {estado}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Notas del Cambio</Label>
              <Textarea
                value={notasCambio}
                onChange={(e) => setNotasCambio(e.target.value)}
                placeholder="Describe el motivo del cambio de estado..."
                rows={3}
                className="mt-1.5"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setModalCambioEstadoAbierto(false)}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleConfirmarCambioEstado}
              className="bg-blue-600 hover:bg-blue-700"
            >
              Confirmar Cambio
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Cancelar Pedido */}
      <Dialog
        open={modalCancelarAbierto}
        onOpenChange={setModalCancelarAbierto}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <XCircle className="w-5 h-5" />
              Cancelar Pedido
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="bg-red-50 border border-red-200 rounded-lg p-3">
              <p className="text-sm text-red-800">
                Al cancelar este pedido, el stock de todos los productos será
                repuesto automáticamente.
              </p>
            </div>
            <div>
              <Label>Motivo de Cancelación *</Label>
              <Textarea
                value={motivoCancelacion}
                onChange={(e) => setMotivoCancelacion(e.target.value)}
                placeholder="Explica por qué se está cancelando este pedido..."
                rows={4}
                className="mt-1.5"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setModalCancelarAbierto(false)}
            >
              No Cancelar
            </Button>
            <Button variant="destructive" onClick={handleConfirmarCancelacion}>
              Confirmar Cancelación
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
