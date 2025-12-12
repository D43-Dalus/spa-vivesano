import { useEffect, useState } from "react";
import { ArrowLeft, Package, AlertCircle, CheckCircle2, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import { Checkbox } from "./ui/checkbox";
import { ReportarFaltanteModal } from "./ReportarFaltanteModal";
import { useAuth } from "../hooks/useAuth";
import { usePedidos } from "../hooks/usePedidos";
import { toast } from "sonner";

interface Producto {
  id: string;
  nombre: string;
  cantidad: number;
  ubicacion: string;
  recolectado: boolean;
  lote: string;
  vencimiento: string;
  observaciones: string;
}

interface HojaPreparacionProps {
  pedidoId: string;
  onNavigate: (view: string, data?: any) => void;
}

export function HojaPreparacion({ pedidoId, onNavigate }: HojaPreparacionProps) {
  const { supabase, userRole, user } = useAuth();
  const { pedidos: pedidosDB, fetchPedidoItems, fetchPedidos, attemptActualizarEstadoPedido } = usePedidos();

  const [pedido, setPedido] = useState<any | null>(null);
  const [modalFaltanteAbierto, setModalFaltanteAbierto] = useState(false);
  const [productoFaltante, setProductoFaltante] = useState<Producto | null>(null);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [asignadoA, setAsignadoA] = useState<string | null>(null);
  const [asignadoNombre, setAsignadoNombre] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        // Intentar obtener el pedido desde el hook centralizado primero
        let pedidoData = (pedidosDB || []).find((p: any) => p.id === pedidoId || p.numero_pedido === pedidoId) || null;

        // Si no está en el cache del hook, solicitar directamente
        if (!pedidoData) {
          const { data: fetchedPedido, error: pedidoError } = await supabase
            .from("pedidos")
            .select("*")
            .eq("id", pedidoId)
            .maybeSingle();
          if (pedidoError) throw pedidoError;
          pedidoData = fetchedPedido || null;
        }

        setPedido(pedidoData || null);

        // Cargar items del pedido (la función interna tiene cache/inflight)
        const items = await fetchPedidoItems(pedidoId);
        const mapped: Producto[] = (items || []).map((it: any, idx: number) => ({
          id: it.id || String(idx + 1),
          nombre: it.productos?.nombre || it.producto?.nombre || it.nombre || "Producto",
          cantidad: it.cantidad,
          ubicacion: it.productos?.ubicacion || "", // si no hay ubicacion en schema, dejar vacío
          recolectado: false,
          lote: "",
          vencimiento: "",
          observaciones: "",
        }));
        setProductos(mapped);

        // Cargar asignación activa (si existe)
        const { data: asigns, error: asignError } = await supabase
          .from("pedido_asignaciones")
          .select("usuario_id, estado_asignacion")
          .eq("pedido_id", pedidoId)
          .eq("estado_asignacion", "activa");
        if (asignError) throw asignError;
        if (asigns && asigns.length > 0) {
          const uid = asigns[0].usuario_id;
          setAsignadoA(uid);
          // obtener nombre del usuario asignado
          const { data: u } = await supabase
            .from("usuarios")
            .select("nombre_completo")
            .eq("id", uid)
            .maybeSingle();
          setAsignadoNombre(u?.nombre_completo || null);
        } else {
          setAsignadoA(null);
          setAsignadoNombre(null);
        }
      } catch (err) {
        console.error("[HojaPreparacion] error loading pedido data:", err);
        toast.error("No se pudo cargar la hoja de preparación");
      }
    })();
  }, [pedidoId, supabase, pedidosDB]);

  // Mantener el pedido local en sync con el hook centralizado cuando cambien los pedidos
  useEffect(() => {
    if (!pedidosDB || pedidosDB.length === 0) return;
    const found = (pedidosDB || []).find((p: any) => p.id === pedidoId || p.numero_pedido === pedidoId);
    if (found) {
      setPedido(found);
    }
  }, [pedidosDB, pedidoId]);
  const handleCheckProducto = (productoId: string) => {
    setProductos((prev) =>
      prev.map((p) =>
        p.id === productoId ? { ...p, recolectado: !p.recolectado } : p
      )
    );
  };

  const handleUpdateProducto = (
    productoId: string,
    field: string,
    value: string
  ) => {
    setProductos((prev) =>
      prev.map((p) => (p.id === productoId ? { ...p, [field]: value } : p))
    );
  };

  const handleReportarFaltante = (producto: Producto) => {
    setProductoFaltante(producto);
    setModalFaltanteAbierto(true);
  };

  const handleComenzarPreparacion = async () => {
    if (!pedido) return;
    try {
      await attemptActualizarEstadoPedido(pedido.id, "en_preparacion");
      toast.success("Pedido marcado como 'En Preparación'");
    } catch (err: any) {
      toast.error(err?.message || "No se pudo cambiar el estado");
    }
  };

  const handleMarcarListo = async () => {
    if (!pedido) return;
    try {
      const nuevoEstado = pedido.tipo_entrega === "retiro" ? "listo_retiro" : "listo_entrega";
      await attemptActualizarEstadoPedido(pedido.id, nuevoEstado);
      toast.success("Pedido marcado como listo");
    } catch (err: any) {
      toast.error(err?.message || "No se pudo marcar como listo");
    }
  };

  const handleFinalizarPreparacion = () => {
    const todosCamposCompletos = productos.every(
      (p) => !p.recolectado || (p.lote && p.vencimiento)
    );

    if (!todosCamposCompletos) {
      toast.error("Campos incompletos", {
        description:
          "Por favor complete lote y fecha de vencimiento de todos los productos recolectados.",
        duration: 4000,
      });
      return;
    }

    const productosRecolectados = productos.filter((p) => p.recolectado).length;
    if (productosRecolectados === 0) {
      toast.error("Sin productos recolectados", {
        description: "Debe recolectar al menos un producto para finalizar.",
        duration: 3000,
      });
      return;
    }

    toast.success("Preparación finalizada", {
      description: `${productosRecolectados} de ${productos.length} productos preparados. El pedido pasa a Control de Calidad.`,
      duration: 4000,
    });

    onNavigate("control-calidad", { pedidoId: pedido.id });
  };

  const productosRecolectados = productos.filter((p) => p.recolectado).length;
  const progresoPreparacion = productos.length > 0 ? (productosRecolectados / productos.length) * 100 : 0;

  if (!pedido) {
    return (
      <div className="max-w-6xl">Cargando hoja de preparación...</div>
    );
  }

  return (
    <div className="max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onNavigate("preparacion-pedidos")}
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Volver
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl text-gray-900 mb-1">
            Hoja de Preparación - {pedido.numero_pedido || pedido.id}
          </h1>
          <p className="text-gray-600">
            Colaborador: {asignadoNombre || asignadoA || "Sin asignar"} · Cliente: {pedido.cliente_id || "-"}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge className="bg-purple-100 text-purple-800 border-purple-300">
            {pedido.estado}
          </Badge>

          {/* Acciones: sólo para quien puede (logistica/admin o bodeguero asignado) */}
          {((userRole === "logistica" ) || (userRole === "bodeguero" && asignadoA === user?.id)) && (
            <div className="flex items-center gap-2">
              {pedido.estado !== "en_preparacion" && (
                <Button
                  onClick={handleComenzarPreparacion}
                  className="bg-yellow-600 hover:bg-yellow-700 text-white"
                  size="sm"
                >
                  Comenzar Preparación
                </Button>
              )}

              {pedido.estado === "en_preparacion" && (
                <Button
                  onClick={handleMarcarListo}
                  className="bg-green-600 hover:bg-green-700 text-white"
                  size="sm"
                >
                  Pedido Listo
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Alerta de alergias */}
      {(pedido.alergias || []).length > 0 && (
        <div className="bg-red-50 border-2 border-red-500 rounded-lg p-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-6 h-6 text-red-600 shrink-0" />
            <div>
              <p className="text-red-900">
                <span className="font-medium">ALERGIAS DEL CLIENTE:</span>{" "}
                {pedido.alergias.join(", ")}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Barra de progreso */}
      <Card>
        <CardContent className="p-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-gray-900">Progreso de Recolección</p>
              <p className="text-gray-600">
                {productosRecolectados} de {productos.length} productos
              </p>
            </div>
            <div className="w-full bg-gray-200 h-3 rounded-full overflow-hidden">
              <div
                className="bg-green-600 h-3 rounded-full transition-all duration-300"
                style={{ width: `${progresoPreparacion}%` }}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Lista de productos con checklist */}
      <div className="space-y-4">
        {productos.map((producto, index) => (
          <Card
            key={producto.id}
            className={
              producto.recolectado ? "border-green-300 bg-green-50" : ""
            }
          >
            <CardContent className="p-6">
              <div className="space-y-4">
                {/* Header del producto */}
                <div className="flex items-start gap-4">
                  <Checkbox
                    id={`producto-${producto.id}`}
                    checked={producto.recolectado}
                    onCheckedChange={() => handleCheckProducto(producto.id)}
                    className="mt-1"
                  />
                  <div className="flex-1">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <Label
                          htmlFor={`producto-${producto.id}`}
                          className="text-lg text-gray-900 cursor-pointer"
                        >
                          {index + 1}. {producto.nombre}
                        </Label>
                        <p className="text-sm text-gray-600 mt-1">
                          Cantidad: {producto.cantidad} unidades ·{" "}
                          {producto.ubicacion}
                        </p>
                      </div>
                      {producto.recolectado && (
                        <Badge className="bg-green-100 text-green-800 border-green-300">
                          <CheckCircle2 className="w-3 h-3 mr-1" />
                          Recolectado
                        </Badge>
                      )}
                    </div>

                    {/* Campos obligatorios (visible cuando está marcado) */}
                    {producto.recolectado && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4 p-4 bg-white rounded-lg border border-green-200">
                        <div>
                          <Label
                            htmlFor={`lote-${producto.id}`}
                            className="text-sm"
                          >
                            Número de Lote *
                          </Label>
                          <Input
                            id={`lote-${producto.id}`}
                            value={producto.lote}
                            onChange={(e) =>
                              handleUpdateProducto(
                                producto.id,
                                "lote",
                                e.target.value
                              )
                            }
                            placeholder="Ej: LOT-2025-001"
                            className="mt-1"
                          />
                        </div>

                        <div>
                          <Label
                            htmlFor={`vencimiento-${producto.id}`}
                            className="text-sm"
                          >
                            Fecha de Vencimiento *
                          </Label>
                          <Input
                            id={`vencimiento-${producto.id}`}
                            type="date"
                            value={producto.vencimiento}
                            onChange={(e) =>
                              handleUpdateProducto(
                                producto.id,
                                "vencimiento",
                                e.target.value
                              )
                            }
                            className="mt-1"
                          />
                        </div>

                        <div>
                          <Label
                            htmlFor={`observaciones-${producto.id}`}
                            className="text-sm"
                          >
                            Observaciones
                          </Label>
                          <Input
                            id={`observaciones-${producto.id}`}
                            value={producto.observaciones}
                            onChange={(e) =>
                              handleUpdateProducto(
                                producto.id,
                                "observaciones",
                                e.target.value
                              )
                            }
                            placeholder="Opcional"
                            className="mt-1"
                          />
                        </div>
                      </div>
                    )}

                    {/* Botón de reportar faltante (visible cuando NO está marcado) */}
                    {!producto.recolectado && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleReportarFaltante(producto)}
                        className="mt-3 border-orange-600 text-orange-700 hover:bg-orange-50"
                      >
                        <AlertCircle className="w-4 h-4 mr-2" />
                        Reportar Faltante
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Acciones finales */}
      <Card className="border-l-4 border-l-green-600">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-900 mb-1">¿Completaste la recolección?</p>
              <p className="text-sm text-gray-600">
                Asegúrate de haber completado todos los campos obligatorios
                (lote y vencimiento)
              </p>
            </div>
            <Button
              onClick={handleFinalizarPreparacion}
              className="bg-green-600 hover:bg-green-700"
              disabled={productosRecolectados === 0}
            >
              <CheckCircle2 className="w-4 h-4 mr-2" />
              Finalizar Preparación
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Modal de reportar faltante */}
      <ReportarFaltanteModal
        open={modalFaltanteAbierto}
        onOpenChange={setModalFaltanteAbierto}
        producto={productoFaltante}
        pedidoId={pedido.id}
        onConfirmar={() => {
          setModalFaltanteAbierto(false);
          setProductoFaltante(null);
        }}
      />
    </div>
  );
}
