import { useState } from "react";
import { MapPin, User, Calendar, AlertCircle, Home } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Button } from "./ui/button";
import { Alert, AlertDescription } from "./ui/alert";
import { RadioGroup, RadioGroupItem } from "./ui/radio-group";
import { toast } from "sonner";
import { usePedidos } from "../hooks/usePedidos";
import { formatPrecioCLP } from "../lib/formatPrecio";
import { DatePicker } from "./ui/date-picker";

interface Cliente {
  id: string;
  nombre: string;
  apellido: string;
  rut: string;
  email: string;
  telefono: string;
  direccion_principal: string;
  alergias: string[];
}

interface Producto {
  id: string;
  nombre: string;
  precio: number;
  stock: number;
  condicion_almacenamiento?: string;
  tipo_producto?: string;
}

interface ProductoPedido {
  producto: Producto;
  cantidad: number;
}

interface ConfirmacionPedidoProps {
  cliente: Cliente;
  productos: ProductoPedido[];
  onConfirmar: () => void;
  onCancelar: () => void;
}

const getFechaHoy = () => {
  const date = new Date();

  const day = date.getDate().toString().padStart(2, '0');
  const month = (date.getMonth() + 1).toString().padStart(2, '0'); // Month is 0-indexed
  const year = date.getFullYear().toString();
  return `${day}-${month}-${year}`
}

export function ConfirmacionPedido({
  cliente,
  productos,
  onConfirmar,
  onCancelar,
}: ConfirmacionPedidoProps) {
  const { crearPedidoCompleto } = usePedidos();
  const [isCreating, setIsCreating] = useState(false);
  const [tipoEntrega, setTipoEntrega] = useState<
    "retiro" | "principal" | "otra"
  >("retiro");
  const [fechaCompromiso, setFechaCompromiso] = useState(getFechaHoy());
  const [otraDireccion, setOtraDireccion] = useState({
    direccion1: "",
    direccion2: "",
    comuna: "",
    region: "",
  });

  const calcularTotal = () => {
    return productos.reduce(
      (sum, item) => sum + item.producto.precio * item.cantidad,
      0
    );
  };

  const handleConfirmar = async () => {
    if (!fechaCompromiso) {
      toast.error("Debes seleccionar fecha de despacho");
      return;
    }

    // Validar que la fecha sea hoy o posterior
    
    const dd = fechaCompromiso.substring(0, 2);
    const mm = fechaCompromiso.substring(3, 5);
    const yyyy = fechaCompromiso.substring(6);
    const fechaSeleccionada = new Date(Number(yyyy), Number(mm)-1, Number(dd));
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    fechaSeleccionada.setHours(0, 0, 0, 0);

    if (fechaSeleccionada < hoy) {
      toast.error("La fecha de entrega debe ser hoy o posterior");
      return;
    }

    if (
      tipoEntrega === "otra" &&
      (!otraDireccion.direccion1 ||
        !otraDireccion.comuna ||
        !otraDireccion.region)
    ) {
      toast.error("Completa los datos de la dirección de entrega");
      return;
    }

    try {
      setIsCreating(true);

      // Determinar dirección de entrega
      let direccionEntrega = "";
      if (tipoEntrega === "retiro") {
        direccionEntrega = "Retiro en tienda - Orompello #1111";
      } else if (tipoEntrega === "principal") {
        direccionEntrega = cliente.direccion_principal;
      } else {
        direccionEntrega = `${otraDireccion.direccion1}${
          otraDireccion.direccion2 ? ", " + otraDireccion.direccion2 : ""
        }, ${otraDireccion.comuna}, ${otraDireccion.region}`;
      }

      // Generar número de pedido único
      const numeroPedido = `PED-${Date.now().toString().slice(-6)}`;

      // Calcular total
      const total = calcularTotal();

      // Crear pedido
      const pedidoData: any = {
        numero_pedido: numeroPedido,
        cliente_id: cliente.id,
        tipo_entrega:
          tipoEntrega === "retiro" ? ("retiro" as const) : ("entrega" as const),
        direccion_entrega: direccionEntrega,
        // Guardar solo fecha en formato YYYY-MM-DD
        fecha_compromiso: `${yyyy}-${mm}-${dd}`,
        estado: "recepcionado" as const,
        total: total,
        notas: "",
      };

      const items = productos.map((p) => ({
        producto_id: p.producto.id,
        cantidad: p.cantidad,
        precio_unitario: p.producto.precio,
      }));

      // Determinar materiales de preparación según condicion_almacenamiento y tipo
      const necesita_gel_refrigerante = productos.some(
        (p) => p.producto.condicion_almacenamiento === "refrigerado"
      );
      const necesita_bolsa_frio = productos.some((p) =>
            ["refrigerado", "congelado"].includes(
              p.producto.condicion_almacenamiento || ""
            )
      );

      // Añadir flags al pedidoData
      pedidoData["necesita_gel_refrigerante"] = necesita_gel_refrigerante;
      pedidoData["necesita_bolsa_frio"] = necesita_bolsa_frio;

      console.log("[ConfirmacionPedido] Creando pedido:", {
        pedido: pedidoData,
        items,
      });
      const resultado = await crearPedidoCompleto({
        pedido: pedidoData,
        items,
      });
      console.log("[ConfirmacionPedido] Pedido creado:", resultado);

      toast.success("Pedido creado exitosamente", {
        description: `Número de pedido: ${numeroPedido}`,
        duration: 4000,
      });

      // Esperar un momento para que se vea el toast antes de navegar
      setTimeout(() => {
        onConfirmar();
      }, 500);
    } catch (error: any) {
      console.error("[ConfirmacionPedido] Error creating pedido:", error);
      toast.error("Error al crear pedido", {
        description: error.message || "Ocurrió un error inesperado",
        duration: 5000,
      });
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div>
        <h1 className="text-3xl text-gray-900 mb-2">Confirmación de Pedido</h1>
        <p className="text-gray-600">Revisa los detalles antes de confirmar</p>
      </div>

      {/* Datos del Cliente */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="w-5 h-5" />
            Datos del Cliente
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-gray-600">Nombre Completo</p>
              <p className="text-gray-900">
                {cliente.nombre} {cliente.apellido}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-600">RUT</p>
              <p className="text-gray-900">{cliente.rut}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Teléfono</p>
              <p className="text-gray-900">{cliente.telefono}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Dirección Principal</p>
              <p className="text-gray-900">{cliente.direccion_principal}</p>
            </div>
          </div>

          {/* Alergias */}
          {cliente.alergias.length > 0 && (
            <Alert className="mt-4 bg-red-50 border-red-200">
              <AlertCircle className="h-4 w-4 text-red-600" />
              <AlertDescription className="text-red-800">
                <span className="font-semibold">Alergias del cliente:</span>{" "}
                {cliente.alergias.join(", ")}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Productos */}
      <Card>
        <CardHeader>
          <CardTitle>Productos del Pedido</CardTitle>
        </CardHeader>
        <CardContent>
          <table className="w-full">
            <thead className="border-b">
              <tr>
                <th className="text-left p-3 text-sm text-gray-600">
                  Producto
                </th>
                <th className="text-left p-3 text-sm text-gray-600">
                  Cantidad
                </th>
                <th className="text-left p-3 text-sm text-gray-600">
                  Precio Unit.
                </th>
                <th className="text-right p-3 text-sm text-gray-600">
                  Subtotal
                </th>
              </tr>
            </thead>
            <tbody>
              {productos.map((item) => (
                <tr key={item.producto.id} className="border-b">
                  <td className="p-3 text-gray-900">{item.producto.nombre}</td>
                  <td className="p-3 text-gray-900">{item.cantidad}</td>
                  <td className="p-3 text-gray-900">
                    {formatPrecioCLP(item.producto.precio)}
                  </td>
                  <td className="p-3 text-right text-gray-900">
                    {formatPrecioCLP(item.producto.precio * item.cantidad)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-gray-50">
              <tr>
                <td colSpan={3} className="p-3 text-right">
                  Total:
                </td>
                <td className="p-3 text-right text-lg">
                  {formatPrecioCLP(calcularTotal())}
                </td>
              </tr>
            </tfoot>
          </table>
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
        <CardContent className="space-y-4">
          <RadioGroup
            value={tipoEntrega}
            onValueChange={(value: any) => setTipoEntrega(value)}
          >
            <div className="flex items-center space-x-2 p-3 border rounded-lg">
              <RadioGroupItem value="retiro" id="retiro" />
              <label htmlFor="retiro" className="flex-1 cursor-pointer">
                <div className="flex items-center gap-2">
                  <Home className="w-4 h-4 text-gray-600" />
                  <div>
                    <p className="text-gray-900">Retiro en Tienda</p>
                    <p className="text-sm text-gray-500">Orompello #1111</p>
                  </div>
                </div>
              </label>
            </div>

            <div className="flex items-center space-x-2 p-3 border rounded-lg">
              <RadioGroupItem value="principal" id="principal" />
              <label htmlFor="principal" className="flex-1 cursor-pointer">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-gray-600" />
                  <div>
                    <p className="text-gray-900">Dirección Principal</p>
                    <p className="text-sm text-gray-500">
                      {cliente.direccion_principal}
                    </p>
                  </div>
                </div>
              </label>
            </div>

            <div className="space-y-3 p-3 border rounded-lg">
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="otra" id="otra" />
                <label htmlFor="otra" className="flex-1 cursor-pointer">
                  <p className="text-gray-900">Otra Dirección</p>
                </label>
              </div>

              {tipoEntrega === "otra" && (
                <div className="pl-6 space-y-3">
                  <div>
                    <Label>Dirección 1</Label>
                    <Input
                      value={otraDireccion.direccion1}
                      onChange={(e) =>
                        setOtraDireccion({
                          ...otraDireccion,
                          direccion1: e.target.value,
                        })
                      }
                      placeholder="Calle, número"
                      className="mt-1.5"
                    />
                  </div>
                  <div>
                    <Label>Dirección 2 (Departamento, villa, etc.)</Label>
                    <Input
                      value={otraDireccion.direccion2}
                      onChange={(e) =>
                        setOtraDireccion({
                          ...otraDireccion,
                          direccion2: e.target.value,
                        })
                      }
                      placeholder="Depto 101, Villa Los Alamos"
                      className="mt-1.5"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Comuna</Label>
                      <Input
                        value={otraDireccion.comuna}
                        onChange={(e) =>
                          setOtraDireccion({
                            ...otraDireccion,
                            comuna: e.target.value,
                          })
                        }
                        placeholder="Las Condes"
                        className="mt-1.5"
                      />
                    </div>
                    <div>
                      <Label>Región</Label>
                      <Input
                        value={otraDireccion.region}
                        onChange={(e) =>
                          setOtraDireccion({
                            ...otraDireccion,
                            region: e.target.value,
                          })
                        }
                        placeholder="Región Metropolitana"
                        className="mt-1.5"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </RadioGroup>
        </CardContent>
      </Card>

      {/* Fecha de Despacho */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            Fecha Compromiso de Entrega
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div>
            <DatePicker 
              title="Fecha de Despacho"
              value={fechaCompromiso}
              setValue={setFechaCompromiso}
              min={new Date()}
            />
          </div>
        </CardContent>
      </Card>

      {/* Botones de acción */}
      <div className="flex justify-end gap-4">
        <Button variant="outline" onClick={onCancelar} disabled={isCreating}>
          Volver
        </Button>
        <Button
          onClick={handleConfirmar}
          className="bg-green-600 hover:bg-green-700"
          disabled={isCreating}
        >
          {isCreating ? "Creando pedido..." : "Confirmar Pedido"}
        </Button>
      </div>
    </div>
  );
}
