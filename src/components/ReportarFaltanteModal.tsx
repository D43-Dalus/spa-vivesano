import { useState } from "react";
import { AlertTriangle, Send } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "./ui/dialog";
import { Button } from "./ui/button";
import { Label } from "./ui/label";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import { toast } from "sonner";
import { useFaltantes } from "../hooks/useFaltantes";

interface ReportarFaltanteModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  producto: any;
  pedidoId: string;
  onConfirmar: () => void;
}

export function ReportarFaltanteModal({
  open,
  onOpenChange,
  producto,
  pedidoId,
  onConfirmar,
}: ReportarFaltanteModalProps) {
  const [cantidadFaltante, setCantidadFaltante] = useState("");
  const [causa, setCausa] = useState("");
  const [detalles, setDetalles] = useState("");
  const { crearFaltante } = useFaltantes();

  const handleConfirmar = () => {
    if (!cantidadFaltante || !causa) {
      toast.error("Campos requeridos", {
        description: "Por favor complete la cantidad faltante y la causa.",
        duration: 3000,
      });
      return;
    }

    // Crear faltante real en la base
    (async () => {
      try {
        await crearFaltante({
          pedido_id: pedidoId,
          producto_id: producto.id,
          cantidad_solicitada: producto.cantidad,
          cantidad_faltante: parseInt(cantidadFaltante, 10),
          causa: causa,
        });

        // Limpiar campos
        setCantidadFaltante("");
        setCausa("");
        setDetalles("");
        onConfirmar();
      } catch (err) {
        // error manejado por el hook
      }
    })();
  };

  const handleCancel = () => {
    setCantidadFaltante("");
    setCausa("");
    setDetalles("");
    onOpenChange(false);
  };

  if (!producto) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-lg bg-orange-100 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-orange-600" />
            </div>
            Reportar Faltante de Producto
          </DialogTitle>
        </DialogHeader>

        {/* Información del pedido y producto */}
        <div className="bg-gray-50 rounded-lg p-4 mb-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-gray-600">Pedido</p>
              <p className="text-gray-900">{pedidoId}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Producto</p>
              <p className="text-gray-900">{producto.nombre}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Cantidad solicitada</p>
              <p className="text-gray-900">{producto.cantidad} unidades</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Ubicación</p>
              <p className="text-gray-900">{producto.ubicacion}</p>
            </div>
          </div>
        </div>

        {/* Formulario */}
        <div className="space-y-4">
          <div>
            <Label htmlFor="cantidadFaltante">Cantidad Faltante *</Label>
            <Input
              id="cantidadFaltante"
              type="number"
              min="1"
              max={producto.cantidad}
              value={cantidadFaltante}
              onChange={(e) => setCantidadFaltante(e.target.value)}
              placeholder="Ej: 2"
              className="mt-1"
            />
            <p className="text-xs text-gray-500 mt-1">
              Máximo: {producto.cantidad} unidades
            </p>
          </div>

          <div>
            <Label htmlFor="causa">Causa del Faltante *</Label>
            <Select value={causa} onValueChange={setCausa}>
              <SelectTrigger id="causa" className="mt-1">
                <SelectValue placeholder="Seleccionar causa" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="stock_agotado">
                  Stock agotado en bodega
                </SelectItem>
                <SelectItem value="producto_vencido">
                  Producto vencido o próximo a vencer
                </SelectItem>
                <SelectItem value="producto_danado">
                  Producto dañado o en mal estado
                </SelectItem>
                <SelectItem value="ubicacion_incorrecta">
                  Ubicación incorrecta en sistema
                </SelectItem>
                <SelectItem value="error_inventario">
                  Error en inventario registrado
                </SelectItem>
                <SelectItem value="otro">Otra causa</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="detalles">Detalles Adicionales</Label>
            <Textarea
              id="detalles"
              value={detalles}
              onChange={(e) => setDetalles(e.target.value)}
              placeholder="Describe cualquier detalle adicional que pueda ayudar a resolver el problema..."
              rows={4}
              className="mt-1"
            />
          </div>
        </div>

        {/* Información de proceso */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <p className="text-sm text-blue-900">
            <strong>¿Qué sucede después?</strong>
            <br />
            1. Se enviará una notificación automática al Área de Atención al
            Cliente.
            <br />
            2. SAC contactará al cliente para ofrecer alternativas o ajustes.
            <br />
            3. Recibirás una respuesta con la decisión del cliente para
            continuar con el pedido.
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleCancel}>
            Cancelar
          </Button>
          <Button
            onClick={handleConfirmar}
            className="bg-orange-600 hover:bg-orange-700"
            disabled={!cantidadFaltante || !causa}
          >
            <Send className="w-4 h-4 mr-2" />
            Enviar a SAC
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
