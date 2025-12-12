import { useState, useEffect, useMemo, useRef } from "react";
import {
  Package,
  User,
  Clock,
  Filter,
  Search,
  Plus,
} from "lucide-react";
import { Card, CardContent } from "./ui/card";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Input } from "./ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import { AsignarPedidoModal } from "./AsignarPedidoModal";
import { usePedidos } from "../hooks/usePedidos";
import { useAuth } from "../hooks/useAuth";
import { useClientes } from "../hooks/useClientes";

interface Pedido {
  id: string;
  cliente: string;
  alergias: string[];
  productos: { nombre: string; cantidad: number; stockDisponible: number }[];
  fechaCompromiso: string;
  estado:
    | "Pendiente"
    | "Asignado"
    | "En Preparación"
    | "Preparación Finalizada"
    | "Cancelado";
  notas?: string;
  necesita_gel_refrigerante?: boolean;
  necesita_bolsa_frio?: boolean;
}

interface PreparacionPedidosProps {
  onNavigate: (view: string, data?: any) => void;
}

export function PreparacionPedidos({ onNavigate }: PreparacionPedidosProps) {
  const { pedidos: pedidosDB, isLoading, fetchPedidos, fetchPedidoItemsBatch } = usePedidos();
  const { supabase, userRole, user } = useAuth();
  const fetchBatchRef = useRef(fetchPedidoItemsBatch);
  useEffect(() => { fetchBatchRef.current = fetchPedidoItemsBatch; }, [fetchPedidoItemsBatch]);
  const { clientes, fetchClientes } = useClientes();
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [isFiltering, setIsFiltering] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<string>("todos");
  const [pedidoSeleccionado, setPedidoSeleccionado] = useState<Pedido | null>(
    null
  );
  const [modalAsignarAbierto, setModalAsignarAbierto] = useState(false);

  // Escuchar eventos "faltante:created" para mostrar un indicador o actualizar
  useEffect(() => {
    const handler = (e: any) => {
      const pedidoId = e?.detail?.pedido_id;
      toast(`Faltante reportado${pedidoId ? ` (pedido ${pedidoId})` : ""}`);
      // refrescar pedidos para que las marcas/flags se actualicen
      fetchPedidos();
    };
    window.addEventListener("faltante:created", handler as EventListener);
    return () => window.removeEventListener("faltante:created", handler as EventListener);
  }, []);

  // Transformar pedidos de DB al formato del componente
  useEffect(() => {
    let isCancelled = false;
    const userId = user?.id;
    const role = userRole;
    
    (async () => {
      if (pedidosDB.length === 0 || clientes.length === 0) {
        setPedidos([]);
        setIsFiltering(false);
        return;
      }

      setIsFiltering(true);
      try {
        let filteredPedidos = pedidosDB;
        
        if (role === "bodeguero" && userId) {
          const { data: asigns, error: asignError } = await supabase
            .from("pedido_asignaciones")
            .select("pedido_id")
            .eq("usuario_id", userId)
            .eq("estado_asignacion", "activa");
          
          if (asignError) throw asignError;
          const allowedIds = (asigns || []).map((a: any) => a.pedido_id);
          filteredPedidos = pedidosDB.filter((p) => allowedIds.includes(p.id));
        }

        if (isCancelled) return;

        const pedidoIds = filteredPedidos.map((p: any) => p.id);
        const batchItems = await fetchBatchRef.current(pedidoIds);

        if (isCancelled) return;

        const pedidosTransformados = filteredPedidos.map((pedidoDB: any) => {
          const cliente = clientes.find((c) => c.id === pedidoDB.cliente_id);
          const items: any[] = batchItems[pedidoDB.id] || [];

          const productos = items.map((it: any) => ({
            nombre: it.productos?.nombre || it.producto?.nombre || it.nombre || "Producto",
            cantidad: it.cantidad || 0,
            stockDisponible: it.productos?.stock ?? it.producto?.stock ?? 0,
          }));

          return {
            id: pedidoDB.numero_pedido,
            cliente: cliente ? `${cliente.nombre} ${cliente.apellido}` : "Cliente desconocido",
            alergias: cliente?.alergias || [],
            productos,
            fechaCompromiso: new Date(pedidoDB.fecha_compromiso.replace("-", "/")).toLocaleDateString("es-CL"),
            necesita_gel_refrigerante: pedidoDB.necesita_gel_refrigerante || false,
            necesita_bolsa_frio: pedidoDB.necesita_bolsa_frio || false,
            estado: mapEstado(pedidoDB.estado),
            notas: pedidoDB.notas,
          };
        });
        
        setPedidos(pedidosTransformados);
      } catch (err) {
        console.error("[PreparacionPedidos] error filtering assigned pedidos:", err);
      } finally {
        setIsFiltering(false);
      }
    })();

    return () => { isCancelled = true; };
  }, [pedidosDB, clientes]);

  const mapEstado = (estado: string): Pedido["estado"] => {
    switch (estado) {
      case "recepcionado":
        return "Pendiente";
      case "asignado":
        return "Asignado";
      case "en_preparacion":
        return "En Preparación";
      case "cancelado":
        return "Cancelado";
      case "listo_entrega":
      case "listo_retiro":
      case "completado":
        return "Preparación Finalizada";
      default:
        return "Pendiente";
    }
  };

  const handleConfirmarAsignacion = (colaborador: string) => {
    if (pedidoSeleccionado) {
      setPedidos((prev) =>
        prev.map((p) =>
          p.id === pedidoSeleccionado.id
            ? { ...p, estado: "Asignado" as const }
            : p
        )
      );
      setModalAsignarAbierto(false);
      setPedidoSeleccionado(null);
    }
  };

  const getStockStatus = (productos: Pedido["productos"]) => {
    const critico = productos.some((p) => p.stockDisponible < p.cantidad);
    const bajo = productos.some(
      (p) => p.stockDisponible < p.cantidad * 2 && !critico
    );
    if (critico)
      return {
        label: "Stock Insuficiente",
        color: "bg-red-100 text-red-800 border-red-300",
      };
    if (bajo)
      return {
        label: "Stock Bajo",
        color: "bg-orange-100 text-orange-800 border-orange-300",
      };
    return {
      label: "Stock OK",
      color: "bg-green-100 text-green-800 border-green-300",
    };
  };

  // Filtrar pedidos según búsqueda y estado (memoized)
  const pedidosFiltrados = useMemo(() => {
    return pedidos.filter((p) => {
      const q = busqueda.trim().toLowerCase();
      const matchBusqueda =
        !q ||
        p.id.toLowerCase().includes(q) ||
        p.cliente.toLowerCase().includes(q) ||
        p.productos.some((prod) => prod.nombre.toLowerCase().includes(q));
      const matchEstado = filtroEstado === "todos" || p.estado === filtroEstado;
      return matchBusqueda && matchEstado;
    });
  }, [pedidos, busqueda, filtroEstado]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl text-gray-900 mb-2">Pedidos</h1>
          <p className="text-gray-600">
            Gestión y preparación de pedidos
          </p>
        </div>
        {userRole && userRole !== "bodeguero" && (
          <Button
            onClick={() => onNavigate("pedidos")}
            className="bg-green-600 hover:bg-green-700"
          >
            <Plus className="w-4 h-4 mr-2" />
            Crear Pedido
          </Button>
        )}
      </div>

      {/* Resumen de estados */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Pendientes</p>
                <p className="text-2xl text-gray-900">
                  {pedidos.filter((p) => p.estado === "Pendiente").length}
                </p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-yellow-100 flex items-center justify-center">
                <Clock className="w-5 h-5 text-yellow-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Asignados</p>
                <p className="text-2xl text-gray-900">
                  {pedidos.filter((p) => p.estado === "Asignado").length}
                </p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                <User className="w-5 h-5 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">En Preparación</p>
                <p className="text-2xl text-gray-900">
                  {pedidos.filter((p) => p.estado === "En Preparación").length}
                </p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-purple-100 flex items-center justify-center">
                <Package className="w-5 h-5 text-purple-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filtros y búsqueda */}
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Buscar pedido o cliente..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="pl-10"
              />
            </div>

            <Select value={filtroEstado} onValueChange={setFiltroEstado}>
              <SelectTrigger>
                <Filter className="w-4 h-4 mr-2" />
                <SelectValue placeholder="Estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos los estados</SelectItem>
                <SelectItem value="Pendiente">Pendiente</SelectItem>
                <SelectItem value="Asignado">Asignado</SelectItem>
                <SelectItem value="En Preparación">En Preparación</SelectItem>
                <SelectItem value="Preparación Finalizada">
                  Preparación Finalizada
                </SelectItem>
                <SelectItem value="Cancelado">Cancelado</SelectItem>
              </SelectContent>
            </Select>

            <Button
              variant="outline"
              onClick={() => {
                setBusqueda("");
                setFiltroEstado("todos");
              }}
            >
              Limpiar filtros
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Lista de pedidos */}
      <div className="space-y-4">
        {isFiltering ? (
          <Card>
            <CardContent className="p-12 text-center">
              <p className="text-gray-600">Cargando pedidos asignados...</p>
            </CardContent>
          </Card>
        ) : isLoading ? (
          <Card>
            <CardContent className="p-12 text-center">
              <p className="text-gray-600">Cargando pedidos...</p>
            </CardContent>
          </Card>
        ) : pedidosFiltrados.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <div className="w-16 h-16 bg-gray-100 rounded-full mx-auto mb-4 flex items-center justify-center">
                <Package className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="text-gray-900 mb-2">No se encontraron pedidos</h3>
              <p className="text-gray-600">
                Intenta ajustar los filtros de búsqueda
              </p>
            </CardContent>
          </Card>
        ) : (
          pedidosFiltrados.map((pedido) => {
            const stockStatus = getStockStatus(pedido.productos);
            return (
              <Card
                key={pedido.id}
                className="hover:shadow-md transition-shadow cursor-pointer"
                onClick={() =>
                  onNavigate("detalle-pedido", { pedidoId: pedido.id })
                }
              >
                <CardContent className="p-6">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Columna 1: Info básica del pedido */}
                    <div className="lg:col-span-3">
                      <div className="flex items-start gap-3">
                        <div className="w-12 h-12 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
                          <Package className="w-6 h-6 text-blue-600" />
                        </div>
                        <div>
                            <p className="text-gray-900">{pedido.id}</p>
                            <p className="text-sm text-gray-600">{pedido.cliente}</p>
                            <div className="mt-2 flex items-center gap-2">
                              {pedido.necesita_gel_refrigerante && (
                                <Badge className="bg-blue-50 text-blue-700 border-blue-100">Gel Refrigerante</Badge>
                              )}
                              {pedido.necesita_bolsa_frio && (
                                <Badge className="bg-cyan-50 text-cyan-700 border-cyan-100">Bolsa Frío</Badge>
                              )}
                            </div>
                        </div>
                      </div>
                    </div>

                    {/* Columna 2: Alergias */}
                    <div className="lg:col-span-2">
                      <p className="text-sm text-gray-600 mb-1">
                        Restricciones
                      </p>
                      {pedido.alergias.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {pedido.alergias.map((alergia) => (
                            <Badge
                              key={alergia}
                              variant="outline"
                              className="border-red-300 text-red-700 bg-red-50"
                            >
                              {alergia}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-gray-500">
                          Sin restricciones
                        </p>
                      )}
                    </div>

                    {/* Columna 3: Productos */}
                    <div className="lg:col-span-3">
                      <p className="text-sm text-gray-600 mb-1">
                        Productos ({pedido.productos.length})
                      </p>
                      <div className="space-y-1">
                        {pedido.productos.slice(0, 2).map((producto, idx) => (
                          <div key={idx} className="text-sm">
                            <span className="text-gray-900">
                              {producto.nombre}
                            </span>
                            <span className="text-gray-500">
                              {" "}
                              × {producto.cantidad}
                            </span>
                            <span
                              className={`ml-2 text-xs ${
                                producto.stockDisponible < producto.cantidad
                                  ? "text-red-600"
                                  : producto.stockDisponible <
                                    producto.cantidad * 2
                                  ? "text-orange-600"
                                  : "text-green-600"
                              }`}
                            >
                              (Stock: {producto.stockDisponible})
                            </span>
                          </div>
                        ))}
                        {pedido.productos.length > 2 && (
                          <p className="text-xs text-gray-500">
                            +{pedido.productos.length - 2} más
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Columna 4: Fecha y Stock Status */}
                    <div className="lg:col-span-2">
                      <p className="text-sm text-gray-600 mb-1">
                        Fecha compromiso
                      </p>
                      <p className="text-sm text-gray-900 mb-2">
                        {pedido.fechaCompromiso}
                      </p>
                      <Badge className={stockStatus.color}>
                        {stockStatus.label}
                      </Badge>
                    </div>

                    {/* Columna 5: Acciones */}
                    <div className="lg:col-span-2 flex items-center justify-end">
                      <div>
                        {pedido.estado === "Pendiente" && (
                          <Badge className="bg-yellow-100 text-yellow-800 border-yellow-300">
                            Pendiente
                          </Badge>
                        )}
                        {pedido.estado === "Asignado" && (
                          <Badge className="bg-blue-100 text-blue-800 border-blue-300">
                            Asignado
                          </Badge>
                        )}
                        {pedido.estado === "En Preparación" && (
                          <Badge className="bg-purple-100 text-purple-800 border-purple-300">
                            En Preparación
                          </Badge>
                        )}
                        {pedido.estado === "Preparación Finalizada" && (
                          <Badge className="bg-green-100 text-green-800 border-green-300">
                            Preparación Finalizada
                          </Badge>
                        )}
                        {pedido.estado === "Cancelado" && (
                          <Badge className="bg-red-100 text-red-800 border-red-300">
                            Cancelado
                          </Badge>
                        )}
                      </div>
                      {/* (Botón movido al detalle del pedido) */}
                    </div>
                  </div>

                  {/* Notas */}
                  {pedido.notas && (
                    <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                      <p className="text-sm text-gray-700">
                        <span className="font-medium">Nota:</span>{" "}
                        {pedido.notas}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Modal de asignación */}
      <AsignarPedidoModal
        open={modalAsignarAbierto}
        onOpenChange={setModalAsignarAbierto}
        pedido={pedidoSeleccionado}
        onConfirmar={handleConfirmarAsignacion}
      />
    </div>
  );
}
