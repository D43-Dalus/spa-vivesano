import { useState, useEffect } from "react";
import {
  ArrowLeft,
  AlertCircle,
  Package,
  Phone,
  Mail,
  User,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { DecisionClienteModal } from "./DecisionClienteModal";
import { useAuth } from "../hooks/useAuth";
import { useFaltantes } from "../hooks/useFaltantes";
import { usePedidos } from "../hooks/usePedidos";
import { useClientes } from "../hooks/useClientes";
import { formatPrecioCLP } from "../lib/formatPrecio";

interface GestionarFaltanteProps {
  notificacionId: string;
  onNavigate: (view: string, data?: any) => void;
}

const notificacionMock = {
  id: "NOT-001",
  pedidoId: "PED-1004",
  cliente: {
    nombre: "Laura Sánchez",
    telefono: "987-654-330",
    email: "laura.sanchez@email.com",
    alergias: ["Gluten", "Lactosa"],
    historial: "24 pedidos completados",
    ultimoPedido: "20 Oct 2025",
  },
  pedido: {
    productos: [
      {
        nombre: "Arroz Integral",
        cantidad: 3,
        estado: "Disponible",
        precio: 5.5,
      },
      {
        nombre: "Quinoa Orgánica",
        cantidad: 2,
        estado: "Faltante",
        cantidadFaltante: 1,
        precio: 12.0,
      },
      {
        nombre: "Aceite de Coco",
        cantidad: 1,
        estado: "Disponible",
        precio: 18.5,
      },
    ],
    total: 57.5,
    fechaCompromiso: "28 Oct 2025, 3:00 PM",
  },
  faltante: {
    producto: "Quinoa Orgánica",
    cantidadSolicitada: 2,
    cantidadFaltante: 1,
    cantidadDisponible: 1,
    causa: "Stock agotado en bodega",
    reportadoPor: "Pedro Martínez",
    fechaReporte: "27 Oct 2025, 1:45 PM",
  },
  alternativas: [
    {
      id: "ALT-001",
      nombre: "Quinoa Roja Orgánica",
      descripcion: "Alternativa similar, también libre de gluten",
      stockDisponible: 15,
      precio: 12.5,
      esApto: true,
      alergenos: [],
    },
    {
      id: "ALT-002",
      nombre: "Quinoa Tricolor",
      descripcion: "Mezcla de quinoas blanca, roja y negra",
      stockDisponible: 8,
      precio: 13.0,
      esApto: true,
      alergenos: [],
    },
    {
      id: "ALT-003",
      nombre: "Arroz Salvaje",
      descripcion: "Alternativa nutritiva similar",
      stockDisponible: 20,
      precio: 10.0,
      esApto: true,
      alergenos: [],
    },
  ],
};

export function GestionarFaltante({
  notificacionId,
  onNavigate,
}: GestionarFaltanteProps) {
  const { faltantes, fetchFaltantes, resolverFaltante } = useFaltantes();
  const { pedidos, fetchPedidos, fetchPedidoItems } = usePedidos();
  const { clientes, fetchClientes } = useClientes();
  const [notificacion, setNotificacion] = useState<any>(null);
  const [modalDecisionAbierto, setModalDecisionAbierto] = useState(false);
  const [alternativas, setAlternativas] = useState<any[]>([]);
  const { supabase } = useAuth();

  useEffect(() => {
    (async () => {
      await Promise.all([fetchFaltantes(), fetchPedidos(), fetchClientes()]);
      const f = (faltantes || []).find((x: any) => x.id === notificacionId);
      if (!f) {
        // intentar encontrar después de obtener los datos
        const all = await fetchFaltantes();
        const found = (all || []).find((x: any) => x.id === notificacionId);
        if (found) {
          buildNotificacion(found);
          return;
        }
        // marcar como no encontrada para que la interfaz muestre un mensaje amigable
        setNotificacion(undefined as any);
        return;
      }
      buildNotificacion(f);
    })();
  }, [notificacionId]);

  const buildNotificacion = async (f: any) => {
    // buscar pedido y cliente localmente primero
    let pedidoDB = (pedidos || []).find(
      (p) => p.id === f.pedido_id || p.numero_pedido === f.numero_pedido
    );
    let cliente =
      (clientes || []).find((c) => c.id === pedidoDB?.cliente_id) || null;

    // Si no se encuentra localmente, consultar directamente a Supabase para datos más confiables
    try {
      if (!pedidoDB) {
        if (f.pedido_id) {
          const { data: byId } = await supabase
            .from("pedidos")
            .select("id, numero_pedido, cliente_id, total, fecha_compromiso")
            .eq("id", f.pedido_id)
            .maybeSingle();
          if (byId) pedidoDB = byId as any;
        }
        if (!pedidoDB && f.numero_pedido) {
          const { data: byNumero } = await supabase
            .from("pedidos")
            .select("id, numero_pedido, cliente_id, total, fecha_compromiso")
            .eq("numero_pedido", f.numero_pedido)
            .maybeSingle();
          if (byNumero) pedidoDB = byNumero as any;
        }
      }

      if (!cliente && pedidoDB?.cliente_id) {
        const local = (clientes || []).find(
          (c) => c.id === pedidoDB!.cliente_id
        );
        if (local) cliente = local;
        else {
          const { data: clienteData } = await supabase
            .from("clientes")
            .select("id, nombre, apellido, telefono, email, alergias")
            .eq("id", pedidoDB!.cliente_id)
            .maybeSingle();
          if (clienteData) cliente = clienteData as any;
        }
      }
    } catch (err) {
      console.error("Error fetching pedido/cliente directly:", err);
    }

    // obtener items
    const items = pedidoDB ? await fetchPedidoItems(pedidoDB.id) : [];
    const productos = (items || []).map((it: any) => ({
      id: it.producto_id,
      nombre: it.productos?.nombre,
      cantidad: it.cantidad,
      estado: it.producto_id === f.producto_id ? "Faltante" : "Disponible",
      cantidadFaltante:
        it.producto_id === f.producto_id ? f.cantidad_faltante : 0,
      precio: it.precio_unitario,
    }));

    // determinar cantidad disponible del producto faltante (si existe en items)
    const itemReportado = (items || []).find((it: any) => it.producto_id === f.producto_id);
    const cantidadDisponible = itemReportado?.productos?.stock ?? itemReportado?.stock ?? 0;

    setNotificacion({
      id: f.id,
      pedidoId: f.numero_pedido || pedidoDB?.numero_pedido,
      cliente: {
        nombre: cliente
          ? `${cliente.nombre} ${cliente.apellido}`
          : "Cliente desconocido",
        telefono: cliente?.telefono || "",
        email: cliente?.email || "",
        alergias: cliente?.alergias || [],
        historial: "-",
        ultimoPedido: "-",
      },
      pedido: {
        productos,
        total: pedidoDB?.total || 0,
        fechaCompromiso: pedidoDB?.fecha_compromiso || "",
      },
      faltante: {
        producto: f.producto_nombre,
        cantidadSolicitada: f.cantidad_solicitada,
        cantidadFaltante: f.cantidad_faltante,
        cantidadDisponible: cantidadDisponible,
        causa: f.causa,
        reportadoPor: "Sistema",
        fechaReporte: f.created_at,
      },
      alternativas: [],
    });

    // Ahora buscar alternativas: intentar mismo `tipo_producto` o nombre similar
    try {
      // obtener los detalles del producto reportado
      const { data: prod } = await supabase
        .from("productos")
        .select(
          "id, nombre, tipo_producto, tipo_alergia, condicion_almacenamiento, stock, precio"
        )
        .eq("id", f.producto_id)
        .single();

      if (prod) {
        // Primero, obtener productos del mismo `tipo_producto` con stock disponible
        let { data: alts } = await supabase
          .from("productos")
          .select("id, nombre, precio, stock, tipo_alergia")
          .neq("id", f.producto_id)
          .eq("tipo_producto", prod.tipo_producto)
          .gt("stock", 0)
          .limit(8);

        // Si no hay suficientes alternativas, intentar búsqueda por nombre
        if ((!alts || alts.length === 0) && prod.nombre) {
          const fragment = prod.nombre.split(" ")[0];
          const { data: alts2 } = await supabase
            .from("productos")
            .select("id, nombre, precio, stock, tipo_alergia")
            .neq("id", f.producto_id)
            .ilike("nombre", `%${fragment}%`)
            .gt("stock", 0)
            .limit(8);
          alts = alts2;
        }

        const alergiasCliente = (cliente?.alergias || []).map((a: string) =>
          a.toLowerCase()
        );

        const mapped = (alts || []).map((a: any) => {
          // convertir `tipo_alergia` en arreglo
          const tipoAlergia = Array.isArray(a.tipo_alergia)
            ? a.tipo_alergia
            : typeof a.tipo_alergia === "string"
            ? a.tipo_alergia
                .replace(/[{}\"]/g, "")
                .split(",")
                .filter(Boolean)
            : [];
          const conflicto = tipoAlergia.some((t: string) =>
            alergiasCliente.includes(t.toLowerCase())
          );
          return {
            id: a.id,
            nombre: a.nombre,
            precio: a.precio,
            stockDisponible: a.stock,
            alergenos: tipoAlergia,
            esApto: !conflicto,
          };
        });

        // Excluir alternativas que contienen alérgenos del cliente
        const alternativasSeguras = (mapped || []).filter((a: any) => a.esApto);

        setAlternativas(alternativasSeguras || []);
        // update notificacion with alternatives as well for compatibility with UI
        setNotificacion((prev: any) => ({
          ...prev,
          alternativas: alternativasSeguras || [],
        }));
      }
    } catch (err) {
      console.error("Error fetching alternatives:", err);
    }
  };

  // Render states:
  // - null: still loading
  // - undefined: not found
  // - object: render the notification
  if (notificacion === null) {
    return (
      <div className="min-h-[40vh] flex items-center justify-center">
        <p className="text-gray-600">Cargando notificación...</p>
      </div>
    );
  }

  if (notificacion === undefined) {
    return (
      <div className="min-h-[40vh] flex items-center justify-center">
        <div className="max-w-xl w-full space-y-4 text-center">
          <h2 className="text-xl text-gray-900">Notificación no encontrada</h2>
          <p className="text-sm text-gray-600">
            No se pudo encontrar la notificación solicitada. Es posible que haya
            sido eliminada o que el identificador no coincida con registros en
            la base de datos.
          </p>
          <div className="flex justify-center">
            <Button onClick={() => onNavigate("bandeja-sac")}>
              Volver a la bandeja
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onNavigate("bandeja-sac")}
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Volver
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl text-gray-900 mb-1">
            Gestionar Faltante - {notificacion.pedidoId}
          </h1>
          <p className="text-gray-600">
            Resolución de faltante y comunicación con cliente
          </p>
        </div>
        <Badge className="bg-orange-100 text-orange-800 border-orange-300">
          Faltante Detectado
        </Badge>
      </div>

      {/* Alerta crítica de alergias */}
      {notificacion.cliente.alergias.length > 0 && (
        <div className="bg-red-50 border-2 border-red-500 rounded-lg p-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center shrink-0">
              <AlertCircle className="w-6 h-6 text-red-600" />
            </div>
            <div>
              <h3 className="text-lg text-red-900 mb-2">
                ALERTA: Cliente con Alergias Severas
              </h3>
              <p className="text-red-800 mb-2">
                Antes de ofrecer alternativas, verificar cuidadosamente que los
                productos no contengan alergenos.
              </p>
              <div className="flex flex-wrap gap-2">
                {notificacion.cliente.alergias.map((alergia: string) => (
                  <Badge
                    key={alergia}
                    className="bg-red-200 text-red-900 border-red-400"
                  >
                    {alergia}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Columna principal */}
        <div className="lg:col-span-2 space-y-6">
          {/* Información del faltante */}
          <Card className="border-l-4 border-l-orange-500">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="w-5 h-5" />
                Detalles del Faltante
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <p className="text-sm text-gray-600">Producto</p>
                  <p className="text-gray-900">
                    {notificacion.faltante.producto}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Causa</p>
                  <p className="text-gray-900">{notificacion.faltante.causa}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Cantidad solicitada</p>
                  <p className="text-gray-900">
                    {notificacion.faltante.cantidadSolicitada} unidades
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Cantidad faltante</p>
                  <p className="text-orange-900">
                    {notificacion.faltante.cantidadFaltante > 1
                    ? ` ${notificacion.faltante.cantidadFaltante} unidades`
                    : " 1 unidad"}
                  </p>
                </div>
              </div>

              <div className="p-4 bg-orange-50 border border-orange-200 rounded-lg">
                <p className="text-sm text-orange-900">
                  <strong>Situación:</strong>
                  {notificacion.faltante.cantidadFaltante > 1
                    ? ` Faltan ${notificacion.faltante.cantidadFaltante} unidades.`
                    : " Falta una unidad."}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Productos del pedido completo */}
          <Card>
            <CardHeader>
              <CardTitle>Resumen del Pedido Completo</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {notificacion.pedido.productos.map(
                  (producto: any, index: number) => (
                    <div
                      key={index}
                      className={`p-4 rounded-lg border ${
                        producto.estado === "Faltante"
                          ? "border-orange-300 bg-orange-50"
                          : "border-gray-200 bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <p className="text-gray-900">{producto.nombre}</p>
                          <p className="text-sm text-gray-600">
                            Cantidad: {producto.cantidad} · Precio unitario: {" "}
                            { formatPrecioCLP(producto.precio)}
                            
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          {producto.estado === "Faltante" ? (
                            <>
                              <Badge className="bg-orange-100 text-orange-800 border-orange-300">
                                Faltante: {producto.cantidadFaltante}
                              </Badge>
                              <Badge className="bg-red-100 text-red-800 border-red-300">
                                <AlertCircle className="w-3 h-3 mr-1" />
                                Requiere atención
                              </Badge>
                            </>
                          ) : (
                            <Badge className="bg-green-100 text-green-800 border-green-300">
                              Disponible
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                )}
              </div>

              <div className="mt-4 pt-4 border-t border-gray-200">
                <div className="flex justify-between items-center">
                  <span className="text-gray-900">Total del Pedido:</span>
                  <span className="text-gray-900">
                    {formatPrecioCLP(notificacion.pedido.total)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Alternativas disponibles */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                Productos Alternativos Disponibles
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {(alternativas || []).length === 0 && (
                  <p className="text-sm text-gray-600">
                    No se encontraron alternativas automáticas.
                  </p>
                )}
                {(alternativas || []).map((alternativa) => (
                  <div
                    key={alternativa.id}
                    className="p-4 border border-gray-200 rounded-lg hover:bg-green-50 hover:border-green-300 transition-colors"
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="text-gray-900">{alternativa.nombre}</p>
                          {alternativa.esApto && (
                            <Badge className="bg-green-100 text-green-800 border-green-300">
                              Apto para alergias
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-gray-600">&nbsp;</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3 mt-3 p-3 bg-gray-50 rounded">
                      <div>
                        <p className="text-xs text-gray-600">
                          Stock disponible
                        </p>
                        <p className="text-sm text-gray-900">
                          {alternativa.stockDisponible} unidades
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-600">Precio unitario</p>
                        <p className="text-sm text-gray-900">
                          {formatPrecioCLP(alternativa.precio)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-600">Alergenos</p>
                        <p className="text-sm text-gray-900">
                          {alternativa.alergenos &&
                          alternativa.alergenos.length === 0
                            ? "Ninguno"
                            : (alternativa.alergenos || []).join(", ")}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Columna lateral */}
        <div className="space-y-6">
          {/* Información del cliente */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <User className="w-5 h-5" />
                Datos del Cliente
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <p className="text-sm text-gray-600">Nombre</p>
                <p className="text-gray-900">{notificacion.cliente.nombre}</p>
              </div>

              <div className="flex items-center gap-2 p-3 bg-blue-50 rounded-lg">
                <Phone className="w-4 h-4 text-blue-600" />
                <div>
                  <p className="text-xs text-gray-600">Teléfono</p>
                  <p className="text-sm text-gray-900">
                    {notificacion.cliente.telefono}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 p-3 bg-purple-50 rounded-lg">
                <Mail className="w-4 h-4 text-purple-600" />
                <div>
                  <p className="text-xs text-gray-600">Email</p>
                  <p className="text-sm text-gray-900">
                    {notificacion.cliente.email}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Acción principal */}
          <Card className="border-l-4 border-l-blue-600">
            <CardHeader>
              <CardTitle className="text-base">
                Registrar Decisión del Cliente
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-gray-600">
                Después de contactar al cliente y presentar las opciones
                disponibles, registre su decisión en el sistema.
              </p>

              <Button
                onClick={() => setModalDecisionAbierto(true)}
                className="w-full bg-blue-600 hover:bg-blue-700"
              >
                <Phone className="w-4 h-4 mr-2" />
                Registrar Decisión
              </Button>
            </CardContent>
          </Card>

          {/* Instrucciones */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Instrucciones</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="text-sm text-gray-700 space-y-2">
                <li>1. Revisar alergias del cliente</li>
                <li>2. Contactar al cliente por teléfono</li>
                <li>3. Explicar situación del faltante</li>
                <li>4. Ofrecer alternativas aptas</li>
                <li>5. Registrar decisión en sistema</li>
                <li>6. Notificar a Logística</li>
              </ol>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Modal de decisión del cliente */}
      <DecisionClienteModal
        open={modalDecisionAbierto}
        onOpenChange={setModalDecisionAbierto}
        notificacion={notificacion}
        onConfirmar={async (decision: any) => {
          if (!notificacion) return;
          // Resolve faltante and update pedido state according to decision
          try {
            const cambiarPedidoEstado =
              decision.tipo === "cancelar" ? "cancelado" : "en_preparacion";
            await resolverFaltante(notificacion.id, JSON.stringify(decision), {
              cambiarPedidoEstado: cambiarPedidoEstado as any,
            });
            setModalDecisionAbierto(false);
            onNavigate("bandeja-sac");
          } catch (err) {
            // error handled in hook
          }
        }}
      />
    </div>
  );
}
