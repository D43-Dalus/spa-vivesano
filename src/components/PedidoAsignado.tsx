import { useState } from "react";
import {
  ArrowLeft,
  Package,
  AlertCircle,
  MapPin,
  User,
  CheckCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { toast } from "sonner";

interface PedidoAsignadoProps {
  pedidoId: string;
  onNavigate: (view: string, data?: any) => void;
}

const pedidoMock = {
  id: "PED-1004",
  cliente: "Laura Sánchez",
  telefono: "987-654-330",
  email: "laura.sanchez@email.com",
  alergias: ["Gluten", "Lactosa"],
  fechaCompromiso: "28 Oct 2025, 3:00 PM",
  fechaAsignacion: "27 Oct 2025, 11:15 AM",
  colaboradorAsignado: {
    nombre: "Pedro Martínez",
    id: "COL-001",
  },
  productos: [
    {
      nombre: "Arroz Integral",
      cantidad: 3,
      stockDisponible: 45,
      ubicacion: "Pasillo A - Estante 3",
      lote: "",
      vencimiento: "",
    },
    {
      nombre: "Quinoa Orgánica",
      cantidad: 2,
      stockDisponible: 7,
      ubicacion: "Pasillo B - Estante 1",
      lote: "",
      vencimiento: "",
    },
    {
      nombre: "Aceite de Coco",
      cantidad: 1,
      stockDisponible: 28,
      ubicacion: "Pasillo C - Estante 2",
      lote: "",
      vencimiento: "",
    },
  ],
  notas: "Cliente con alergias severas, revisar con cuidado",
};

export function PedidoAsignado({ pedidoId, onNavigate }: PedidoAsignadoProps) {
  const [pedido] = useState(pedidoMock);

  const handleIniciarPreparacion = () => {
    toast.success("Preparación iniciada", {
      description: `El pedido ${pedido.id} ahora está en estado "En Preparación"`,
      duration: 3000,
    });
    onNavigate("hoja-preparacion", { pedidoId: pedido.id });
  };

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
            Pedido Asignado - {pedido.id}
          </h1>
          <p className="text-gray-600">
            Asignado a {pedido.colaboradorAsignado.nombre}
          </p>
        </div>
        <Badge className="bg-blue-100 text-blue-800 border-blue-300">
          Asignado
        </Badge>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Columna principal */}
        <div className="lg:col-span-2 space-y-6">
          {/* Alerta de alergias */}
          {pedido.alergias.length > 0 && (
            <div className="bg-red-50 border-2 border-red-500 rounded-lg p-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center shrink-0">
                  <AlertCircle className="w-6 h-6 text-red-600" />
                </div>
                <div>
                  <h3 className="text-lg text-red-900 mb-2">
                    ALERTA DE ALERGIAS
                  </h3>
                  <p className="text-red-800 mb-2">
                    Este cliente tiene restricciones alimentarias severas. Por
                    favor, verificar cuidadosamente todos los productos antes de
                    preparar el pedido.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {pedido.alergias.map((alergia) => (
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

          {/* Información del cliente */}
          <Card>
            <CardHeader>
              <CardTitle>Datos del Cliente</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600">Nombre</p>
                  <p className="text-gray-900">{pedido.cliente}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Teléfono</p>
                  <p className="text-gray-900">{pedido.telefono}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Email</p>
                  <p className="text-gray-900">{pedido.email}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Fecha Compromiso</p>
                  <p className="text-gray-900">{pedido.fechaCompromiso}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Productos con ubicación en bodega */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="w-5 h-5" />
                Productos a Recolectar
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {pedido.productos.map((producto, index) => (
                  <div
                    key={index}
                    className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <p className="text-gray-900">{producto.nombre}</p>
                        <p className="text-sm text-gray-600">
                          Cantidad solicitada: {producto.cantidad} unidades
                        </p>
                      </div>
                      <Badge
                        className={
                          producto.stockDisponible < producto.cantidad
                            ? "bg-red-100 text-red-800 border-red-300"
                            : producto.stockDisponible < producto.cantidad * 2
                            ? "bg-orange-100 text-orange-800 border-orange-300"
                            : "bg-green-100 text-green-800 border-green-300"
                        }
                      >
                        Stock: {producto.stockDisponible}
                      </Badge>
                    </div>

                    <div className="flex items-center gap-2 p-3 bg-blue-50 rounded border border-blue-200">
                      <MapPin className="w-4 h-4 text-blue-600" />
                      <div>
                        <p className="text-sm text-gray-600">
                          Ubicación en bodega
                        </p>
                        <p className="text-sm text-blue-900">
                          {producto.ubicacion}
                        </p>
                      </div>
                    </div>

                    {producto.stockDisponible < producto.cantidad && (
                      <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded">
                        <p className="text-sm text-red-800">
                          Stock insuficiente. Se requiere gestión de
                          faltante.
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Notas especiales */}
          {pedido.notas && (
            <Card className="border-l-4 border-l-yellow-500">
              <CardHeader>
                <CardTitle className="text-base">Notas Especiales</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-gray-700">{pedido.notas}</p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Columna lateral - Acciones */}
        <div className="space-y-6">
          {/* Acción principal */}
          <Card>
            <CardHeader>
              <CardTitle>Iniciar Preparación</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-gray-600">
                Al iniciar la preparación, se activará la hoja de recolección y
                el colaborador de bodega podrá comenzar a reunir los productos.
              </p>
              <Button
                onClick={handleIniciarPreparacion}
                className="w-full bg-green-600 hover:bg-green-700"
              >
                <Package className="w-4 h-4 mr-2" />
                Iniciar Preparación
              </Button>
            </CardContent>
          </Card>

          {/* Información de asignación */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Información de Asignación
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-3 p-3 bg-blue-50 rounded-lg">
                <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                  <User className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-600">Asignado a</p>
                  <p className="text-gray-900">
                    {pedido.colaboradorAsignado.nombre}
                  </p>
                </div>
              </div>

              <div className="text-sm space-y-2">
                <div className="flex justify-between">
                  <span className="text-gray-600">Fecha asignación:</span>
                  <span className="text-gray-900">
                    {pedido.fechaAsignacion}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Checklist previo */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Checklist Previo</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-start gap-2">
                  <CheckCircle className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
                  <p className="text-sm text-gray-700">
                    Verificar alergias del cliente
                  </p>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
                  <p className="text-sm text-gray-700">
                    Confirmar ubicaciones en bodega
                  </p>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
                  <p className="text-sm text-gray-700">
                    Revisar disponibilidad de stock
                  </p>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
                  <p className="text-sm text-gray-700">
                    Preparar herramientas de recolección
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
