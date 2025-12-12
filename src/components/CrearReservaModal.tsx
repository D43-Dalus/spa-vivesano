import { useState } from "react";
import { Package, Plus } from "lucide-react";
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

interface CrearReservaModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const clientesMock = [
  { id: "1", nombre: "Laura Sánchez" },
  { id: "2", nombre: "Roberto Fernández" },
  { id: "3", nombre: "Patricia Morales" },
  { id: "4", nombre: "Miguel Ángel Castro" },
  { id: "5", nombre: "Sofia Vargas" },
];

const productosMock = [
  { id: "P1", nombre: "Quinoa Orgánica" },
  { id: "P2", nombre: "Aceite de Oliva Extra Virgen" },
  { id: "P3", nombre: "Almendras sin sal" },
  { id: "P4", nombre: "Arroz Integral" },
  { id: "P5", nombre: "Chía Orgánica" },
  { id: "P6", nombre: "Aceite de Coco" },
  { id: "P7", nombre: "Avena sin gluten" },
];

export function CrearReservaModal({
  open,
  onOpenChange,
}: CrearReservaModalProps) {
  const [cliente, setCliente] = useState("");
  const [producto, setProducto] = useState("");
  const [cantidad, setCantidad] = useState("");
  const [motivo, setMotivo] = useState("");
  const [notasInternas, setNotasInternas] = useState("");

  const handleCrear = () => {
    if (!cliente || !producto || !cantidad || !motivo) {
      toast.error("Campos requeridos", {
        description: "Debe completar cliente, producto, cantidad y motivo.",
        duration: 3000,
      });
      return;
    }

    const cantidadNum = parseInt(cantidad);
    if (isNaN(cantidadNum) || cantidadNum <= 0) {
      toast.error("Cantidad inválida", {
        description: "La cantidad debe ser un número mayor a 0.",
        duration: 3000,
      });
      return;
    }

    const clienteNombre = clientesMock.find((c) => c.id === cliente)?.nombre;
    const productoNombre = productosMock.find((p) => p.id === producto)?.nombre;

    toast.success("Reserva creada", {
      description: `Reserva de ${cantidadNum} ${productoNombre} para ${clienteNombre} registrada exitosamente.`,
      duration: 4000,
    });

    // Limpiar campos
    setCliente("");
    setProducto("");
    setCantidad("");
    setMotivo("");
    setNotasInternas("");
    onOpenChange(false);
  };

  const handleCancel = () => {
    setCliente("");
    setProducto("");
    setCantidad("");
    setMotivo("");
    setNotasInternas("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-lg bg-green-50 flex items-center justify-center">
              <Plus className="w-5 h-5 text-green-600" />
            </div>
            Crear Nueva Reserva
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Información contextual */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-sm text-blue-900">
              <strong>¿Cuándo crear una reserva?</strong>
              <br />
              • Cuando un cliente quiere un producto sin stock disponible
              <br />
              • Al detectar un faltante y el cliente decide esperar
              <br />• Para pedidos anticipados de productos próximos a reponerse
            </p>
          </div>

          {/* Formulario */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="cliente">Cliente *</Label>
              <Select value={cliente} onValueChange={setCliente}>
                <SelectTrigger id="cliente" className="mt-1">
                  <SelectValue placeholder="Seleccionar cliente" />
                </SelectTrigger>
                <SelectContent>
                  {clientesMock.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="producto">Producto *</Label>
              <Select value={producto} onValueChange={setProducto}>
                <SelectTrigger id="producto" className="mt-1">
                  <SelectValue placeholder="Seleccionar producto" />
                </SelectTrigger>
                <SelectContent>
                  {productosMock.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="cantidad">Cantidad *</Label>
            <Input
              id="cantidad"
              type="number"
              min="1"
              value={cantidad}
              onChange={(e) => setCantidad(e.target.value)}
              placeholder="Ej: 5"
              className="mt-1"
            />
          </div>

          <div>
            <Label htmlFor="motivo">Motivo de la Reserva *</Label>
            <Select value={motivo} onValueChange={setMotivo}>
              <SelectTrigger id="motivo" className="mt-1">
                <SelectValue placeholder="Seleccionar motivo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="faltante_pedido">
                  Faltante en pedido existente
                </SelectItem>
                <SelectItem value="stock_agotado">
                  Stock agotado al momento del pedido
                </SelectItem>
                <SelectItem value="pedido_anticipado">
                  Pedido anticipado para evento
                </SelectItem>
                <SelectItem value="espera_reposicion">
                  Cliente prefiere esperar reposición
                </SelectItem>
                <SelectItem value="otro">Otro motivo</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="notasInternas">Notas Internas</Label>
            <Textarea
              id="notasInternas"
              value={notasInternas}
              onChange={(e) => setNotasInternas(e.target.value)}
              placeholder="Información adicional relevante para Logística y Compras (alergias, contexto, etc.)"
              rows={4}
              className="mt-1"
            />
          </div>

          {/* Información de integración */}
          <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
            <p className="text-sm text-purple-900">
              <strong>Integración:</strong>
              <br />• <strong>Compras:</strong> Verá esta reserva para priorizar
              reposición
              <br />• <strong>Logística:</strong> Será notificado cuando el
              producto esté disponible
              <br />• <strong>SAC:</strong> Podrá notificar al cliente cuando
              esté listo
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleCancel}>
            Cancelar
          </Button>
          <Button
            onClick={handleCrear}
            disabled={!cliente || !producto || !cantidad || !motivo}
            className="bg-green-600 hover:bg-green-700"
          >
            <Package className="w-4 h-4 mr-2" />
            Crear Reserva
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
