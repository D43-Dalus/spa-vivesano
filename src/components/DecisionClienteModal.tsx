import { useState } from "react";
import { CheckCircle, Phone } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "./ui/dialog";
import { Button } from "./ui/button";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import { RadioGroup, RadioGroupItem } from "./ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import { toast } from "sonner";

interface DecisionClienteModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  notificacion: any;
  onConfirmar: (decision: any) => void;
}

export function DecisionClienteModal({
  open,
  onOpenChange,
  notificacion,
  onConfirmar,
}: DecisionClienteModalProps) {
  const [tipoDecision, setTipoDecision] = useState<string>("");
  const [productoAlternativo, setProductoAlternativo] = useState<string>("");
  const [comentario, setComentario] = useState("");

  const handleConfirmar = () => {
    if (!tipoDecision) {
      toast.error("Seleccione una opción", {
        description: "Debe seleccionar el tipo de decisión del cliente.",
        duration: 3000,
      });
      return;
    }

    if (tipoDecision === "sustituir" && !productoAlternativo) {
      toast.error("Seleccione producto alternativo", {
        description:
          "Debe seleccionar el producto alternativo elegido por el cliente.",
        duration: 3000,
      });
      return;
    }

    if (!comentario.trim()) {
      toast.error("Agregue comentarios", {
        description:
          "Es obligatorio agregar comentarios sobre la decisión del cliente.",
        duration: 3000,
      });
      return;
    }

    // Construir el objeto de decisión
    const decision = {
      tipo: tipoDecision,
      productoAlternativo:
        tipoDecision === "sustituir" ? productoAlternativo : null,
      comentario,
      fecha: new Date().toLocaleString("es-PE"),
    };

    // Mostrar mensaje de éxito según el tipo de decisión
    let mensaje = "";
    switch (tipoDecision) {
      case "sustituir":
        mensaje = `Sustitución registrada. Se reemplazará por ${
          notificacion.alternativas.find(
            (a: any) => a.id === productoAlternativo
          )?.nombre
        }.`;
        break;
      case "continuar":
        mensaje = "El pedido continuará con los productos disponibles.";
        break;
      case "esperar":
        mensaje =
          "Se creará una reserva automática cuando el producto esté disponible.";
        break;
      case "cancelar":
        mensaje = "El pedido será cancelado y el cliente será notificado.";
        break;
    }

    toast.success("Decisión registrada", {
      description: `${mensaje} Notificación enviada a Logística.`,
      duration: 5000,
    });

    // Limpiar y cerrar
    setTipoDecision("");
    setProductoAlternativo("");
    setComentario("");
    onConfirmar(decision);
  };

  const handleCancel = () => {
    setTipoDecision("");
    setProductoAlternativo("");
    setComentario("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
              <Phone className="w-5 h-5 text-blue-600" />
            </div>
            Registrar Decisión del Cliente
          </DialogTitle>
        </DialogHeader>

        {/* Info del pedido y cliente */}
        <div className="bg-gray-50 rounded-lg p-4 mb-4">
          <div className="grid grid-cols-3 gap-4">
            <div>
              <p className="text-sm text-gray-600">Pedido</p>
              <p className="text-gray-900">{notificacion?.pedidoId}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Cliente</p>
              <p className="text-gray-900">{notificacion?.cliente.nombre}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Producto Faltante</p>
              <p className="text-gray-900">{notificacion?.faltante.producto}</p>
            </div>
          </div>
        </div>

        {/* Opciones de decisión */}
        <div>
          <Label className="mb-3 block">¿Qué decidió el cliente? *</Label>
          <RadioGroup value={tipoDecision} onValueChange={setTipoDecision}>
            <div className="space-y-3">
              {/* Opción 1: Sustituir */}
              <div
                className={`flex items-start space-x-3 p-4 border rounded-lg cursor-pointer transition-colors ${
                  tipoDecision === "sustituir"
                    ? "border-green-500 bg-green-50"
                    : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                }`}
                onClick={() => setTipoDecision("sustituir")}
              >
                <RadioGroupItem
                  value="sustituir"
                  id="sustituir"
                  className="mt-1"
                />
                <div className="flex-1">
                  <Label htmlFor="sustituir" className="cursor-pointer">
                    Sustituir por producto alternativo
                  </Label>
                  <p className="text-sm text-gray-600 mt-1">
                    El cliente acepta reemplazar el producto faltante por una
                    alternativa disponible.
                  </p>
                </div>
              </div>

              {/* Selector de producto alternativo */}
              {tipoDecision === "sustituir" && (
                <div className="ml-10 p-4 bg-white border border-gray-200 rounded-lg">
                  <Label htmlFor="productoAlternativo" className="mb-2 block">
                    Seleccionar producto alternativo *
                  </Label>
                  <Select
                    value={productoAlternativo}
                    onValueChange={setProductoAlternativo}
                  >
                    <SelectTrigger id="productoAlternativo">
                      <SelectValue placeholder="Elegir alternativa" />
                    </SelectTrigger>
                    <SelectContent>
                      {notificacion?.alternativas.map((alt: any) => (
                        <SelectItem key={alt.id} value={alt.id}>
                          {alt.nombre} - $ {alt.precio.toFixed(2)} (Stock:{" "}
                          {alt.stockDisponible})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Opción 2: Continuar sin el producto */}
              <div
                className={`flex items-start space-x-3 p-4 border rounded-lg cursor-pointer transition-colors ${
                  tipoDecision === "continuar"
                    ? "border-blue-500 bg-blue-50"
                    : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                }`}
                onClick={() => setTipoDecision("continuar")}
              >
                <RadioGroupItem
                  value="continuar"
                  id="continuar"
                  className="mt-1"
                />
                <div className="flex-1">
                  <Label htmlFor="continuar" className="cursor-pointer">
                    Continuar sin el producto faltante
                  </Label>
                  <p className="text-sm text-gray-600 mt-1">
                    El cliente acepta recibir el pedido con los productos
                    disponibles, sin el faltante. El precio se ajustará.
                  </p>
                </div>
              </div>

              {/* Opción 3: Esperar reposición */}
              <div
                className={`flex items-start space-x-3 p-4 border rounded-lg cursor-pointer transition-colors ${
                  tipoDecision === "esperar"
                    ? "border-yellow-500 bg-yellow-50"
                    : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                }`}
                onClick={() => setTipoDecision("esperar")}
              >
                <RadioGroupItem value="esperar" id="esperar" className="mt-1" />
                <div className="flex-1">
                  <Label htmlFor="esperar" className="cursor-pointer">
                    Esperar reposición del producto
                  </Label>
                  <p className="text-sm text-gray-600 mt-1">
                    El cliente prefiere esperar a que el producto esté
                    disponible. Se creará una reserva automática.
                  </p>
                </div>
              </div>

              {/* Opción 4: Cancelar pedido */}
              <div
                className={`flex items-start space-x-3 p-4 border rounded-lg cursor-pointer transition-colors ${
                  tipoDecision === "cancelar"
                    ? "border-red-500 bg-red-50"
                    : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                }`}
                onClick={() => setTipoDecision("cancelar")}
              >
                <RadioGroupItem
                  value="cancelar"
                  id="cancelar"
                  className="mt-1"
                />
                <div className="flex-1">
                  <Label htmlFor="cancelar" className="cursor-pointer">
                    Cancelar el pedido completo
                  </Label>
                  <p className="text-sm text-gray-600 mt-1">
                    El cliente prefiere cancelar todo el pedido. Se procesará la
                    cancelación.
                  </p>
                </div>
              </div>
            </div>
          </RadioGroup>
        </div>

        {/* Comentarios obligatorios */}
        <div>
          <Label htmlFor="comentario" className="mb-2 block">
            Comentarios de la conversación con el cliente *
          </Label>
          <Textarea
            id="comentario"
            value={comentario}
            onChange={(e) => setComentario(e.target.value)}
            placeholder="Describa brevemente la conversación con el cliente, su reacción y cualquier detalle relevante..."
            rows={4}
          />
          <p className="text-xs text-gray-500 mt-1">
            Este campo es obligatorio para trazabilidad
          </p>
        </div>

        {/* Información del proceso */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <p className="text-sm text-blue-900">
            <strong>Después de registrar:</strong>
            <br />
            • Se enviará notificación automática a Logística con la decisión.
            <br />
            • El pedido se actualizará según la opción seleccionada.
            <br />• Quedará registrado en la trazabilidad del pedido.
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleCancel}>
            Cancelar
          </Button>
          <Button
            onClick={handleConfirmar}
            disabled={!tipoDecision || !comentario.trim()}
            className="bg-blue-600 hover:bg-blue-700"
          >
            <CheckCircle className="w-4 h-4 mr-2" />
            Confirmar Decisión
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
