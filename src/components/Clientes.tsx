import { useState } from "react";
import {
  Search,
  AlertCircle,
  Mail,
  Phone,
  Plus,
  X,
  User,
  MapPin,
  ArrowLeft,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "./ui/dialog";
import { Label } from "./ui/label";
import { Checkbox } from "./ui/checkbox";
import { toast } from "sonner";
import {
  useClientes,
  validateRut,
  capitalizeWords,
  formatPhoneDisplay,
  formatPhoneStorage,
} from "../hooks/useClientes";
import { usePedidos } from "../hooks/usePedidos";
import { formatPrecioCLP } from "../lib/formatPrecio";

const ALERGIAS_DISPONIBLES = ["Gluten", "Lactosa", "Frutos Secos", "Soya"];

interface ClientesProps {
  onNavigate?: (view: string, pedidoId?: string) => void;
}

export function Clientes({ onNavigate }: ClientesProps = {}) {
  const { clientes, crearCliente, actualizarCliente, isLoading } =
    useClientes();
  const { fetchPedidosPorCliente } = usePedidos();
  const [busqueda, setBusqueda] = useState("");
  const [clienteSeleccionado, setClienteSeleccionado] = useState<any>(null);
  const [pedidosCliente, setPedidosCliente] = useState<any[]>([]);
  const [editando, setEditando] = useState(false);
  const [modalNuevoClienteAbierto, setModalNuevoClienteAbierto] =
    useState(false);

  const [formCliente, setFormCliente] = useState({
    nombre: "",
    apellido: "",
    rut: "",
    email: "",
    telefono: "+569",
    direccion1: "",
    direccion2: "",
    comuna: "",
    region: "",
    alergias: [] as string[],
  });
  const [formErorrs, setFormErrors] = useState({
    nombre: "",
    apellido: "",
    rut: "",
    email: "",
    telefono: "",
    direccion1: "",
    comuna: "",
    region: "",
  });

  const [editFormCliente, setEditFormCliente] = useState<any>(null);
  const [alergiaAEliminar, setAlergiaAEliminar] = useState<string | null>(null);
  const [confirmarEliminarAlergiaOpen, setConfirmarEliminarAlergiaOpen] =
    useState(false);

  // NOTA: `formatRutInput` se movió más arriba para estar disponible en el formulario de nuevo cliente

  const clientesFiltrados = clientes.filter(
    (cliente) =>
      `${cliente.nombre} ${cliente.apellido}`
        .toLowerCase()
        .includes(busqueda.toLowerCase()) ||
      cliente.email.toLowerCase().includes(busqueda.toLowerCase()) ||
      cliente.rut.includes(busqueda)
  );

  const handleToggleAlergia = (alergia: string) => {
    setFormCliente((prev) => ({
      ...prev,
      alergias: prev.alergias.includes(alergia)
        ? prev.alergias.filter((a) => a !== alergia)
        : [...prev.alergias, alergia],
    }));
  };

  const esEmailValido = (email: string) => {
     const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
     return emailRegex.test(email);
  }

  const esTelefonoValido = (telefono: string) => {
    const telefonoRegex = /[a-zA-Z]+$/;
    return !telefonoRegex.test(telefono.substring(4));
  }

  const handleGuardarCliente = async () => {
    if (
      !formCliente.nombre ||
      !formCliente.apellido ||
      !formCliente.rut ||
      !formCliente.email ||
      !formCliente.telefono ||
      !formCliente.direccion1 ||
      !formCliente.comuna ||
      !formCliente.region
    ) {
      toast.error("Por favor completa todos los campos obligatorios");
      return;
    }

    // Validación básica de email
    if (!esEmailValido(formCliente.email)) {
      toast.error("Por favor ingresa un email válido");
      return;
    }

    // Validación de RUT más estricta
    if (!validateRut(formCliente.rut)) {
      toast.error("Por favor ingresa un RUT válido (ej: 12.345.678-9)");
      return;
    }

    try {
      // Construir dirección completa
      const direccion_principal = `${formCliente.direccion1}${
        formCliente.direccion2 ? ", " + formCliente.direccion2 : ""
      }, ${formCliente.comuna}, ${formCliente.region}`;

      const clienteData = {
        nombre: capitalizeWords(formCliente.nombre),
        apellido: capitalizeWords(formCliente.apellido),
        rut: formCliente.rut,
        email: formCliente.email,
        telefono: formatPhoneStorage(formCliente.telefono),
        direccion_principal,
        alergias: formCliente.alergias,
      };

      console.log("[Clientes] Creando cliente:", clienteData);
      await crearCliente(clienteData);
      toast.success("Cliente registrado exitosamente");
      setModalNuevoClienteAbierto(false);
      setFormCliente({
        nombre: "",
        apellido: "",
        rut: "",
        email: "",
        telefono: "",
        direccion1: "",
        direccion2: "",
        comuna: "",
        region: "",
        alergias: [],
      });
    } catch (error: any) {
      console.error("[Clientes] Error creando cliente:", error);
      toast.error(error.message || "Error al registrar el cliente");
    }
  };

  const handleEditarToggle = (cliente: any) => {
    setEditando(true);
    // Inicializar el formulario de edición con datos normalizados
    // Parse direccion_principal en partes (direccion1, direccion2, comuna, region)
    const parts = (cliente.direccion_principal || "")
      .split(",")
      .map((p: string) => p.trim());
    const direccion1 = parts[0] || "";
    let direccion2 = "";
    let comuna = "";
    let region = "";
    if (parts.length === 4) {
      direccion2 = parts[1] || "";
      comuna = parts[2] || "";
      region = parts[3] || "";
    } else if (parts.length === 3) {
      comuna = parts[1] || "";
      region = parts[2] || "";
    } else if (parts.length === 2) {
      comuna = parts[0] || "";
      region = parts[1] || "";
    }

    setEditFormCliente({
      id: cliente.id,
      nombre: cliente.nombre || "",
      apellido: cliente.apellido || "",
      rut: cliente.rut || "",
      email: cliente.email || "",
      telefono: formatPhoneDisplay(cliente.telefono || ""),
      direccion_principal: cliente.direccion_principal || "",
      direccion1,
      direccion2,
      comuna,
      region,
      alergias: cliente.alergias || [],
    });
  };

  const formatRutInput = (raw: string) => {
    const clean = raw.replace(/[^0-9kK]/g, "").toUpperCase();
    if (clean.length === 0) return "";
    const body = clean.slice(0, -1);
    const dv = clean.slice(-1);
    const reversed = body.split("").reverse().join("");
    const grouped = reversed.match(/.{1,3}/g)?.join(".") || "";
    const normal = grouped.split("").reverse().join("");
    return `${normal}-${dv}`;
  };

  const handleSaveEdicion = async () => {
    if (!editFormCliente) return;
    // Validaciones similares a crear
    if (
      !editFormCliente.nombre ||
      !editFormCliente.apellido ||
      !editFormCliente.rut ||
      !editFormCliente.email
    ) {
      toast.error("Por favor completa los campos obligatorios");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(editFormCliente.email)) {
      toast.error("Por favor ingresa un email válido");
      return;
    }

    if (!validateRut(editFormCliente.rut)) {
      toast.error("RUT inválido");
      return;
    }

    try {
      const datos = {
        nombre: capitalizeWords(editFormCliente.nombre),
        apellido: capitalizeWords(editFormCliente.apellido),
        rut: editFormCliente.rut,
        email: editFormCliente.email,
        telefono: formatPhoneStorage(editFormCliente.telefono),
        direccion_principal: `${editFormCliente.direccion1}${
          editFormCliente.direccion2 ? ", " + editFormCliente.direccion2 : ""
        }, ${editFormCliente.comuna}, ${editFormCliente.region}`,
        alergias: editFormCliente.alergias || [],
      };

      const updated = await actualizarCliente(editFormCliente.id, datos);
      setClienteSeleccionado(updated);
      setEditando(false);
      setEditFormCliente(null);
      toast.success("Cliente actualizado");
    } catch (err: any) {
      console.error("[Clientes] Error actualizando cliente:", err);
      toast.error(err.message || "Error al actualizar cliente");
    }
  };

  const handleSolicitarEliminarAlergia = (alergia: string) => {
    setAlergiaAEliminar(alergia);
    setConfirmarEliminarAlergiaOpen(true);
  };

  const handleConfirmEliminarAlergia = async () => {
    if (!editFormCliente || !alergiaAEliminar) return;
    try {
      const nueva = (editFormCliente.alergias || []).filter(
        (a: string) => a !== alergiaAEliminar
      );
      // actualizar en DB
      await actualizarCliente(editFormCliente.id, { alergias: nueva });
      // actualizar UI local
      setEditFormCliente({ ...editFormCliente, alergias: nueva });
      setClienteSeleccionado({ ...clienteSeleccionado, alergias: nueva });
      toast.success(`Alergeno ${alergiaAEliminar} eliminado`);
    } catch (err: any) {
      console.error("Error eliminando alergia:", err);
      toast.error(err.message || "Error al eliminar alergia");
    } finally {
      setConfirmarEliminarAlergiaOpen(false);
      setAlergiaAEliminar(null);
    }
  };

  const handleSeleccionarCliente = async (cliente: any) => {
    setClienteSeleccionado(cliente);
    const pedidos = await fetchPedidosPorCliente(cliente.id);
    setPedidosCliente(pedidos);
  };

  const formatEstado = (estado: string) => {
    const estados: Record<string, string> = {
      recepcionado: "Recepcionado",
      asignado: "Asignado",
      en_preparacion: "En Preparación",
      espera_decision_cliente: "Esperando Cliente",
      listo_entrega: "Listo Entrega",
      listo_retiro: "Listo Retiro",
      completado: "Completado",
      cancelado: "Cancelado",
    };
    return estados[estado] || estado;
  };

  const resetForm = () => {
    setModalNuevoClienteAbierto(false);
    setFormCliente({
      nombre: "",
      apellido: "",
      rut: "",
      email: "",
      telefono: "+569",
      direccion1: "",
      direccion2: "",
      comuna: "",
      region: "",
      alergias: [],
    });
    setFormErrors({
      nombre: "",
      apellido: "",
      rut: "",
      email: "",
      telefono: "",
      direccion1: "",
      comuna: "",
      region: "",
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl text-gray-900 mb-2">
            Gestión de Clientes (CRM)
          </h1>
          <p className="text-gray-600">
            Toda la información de nuestros clientes{" "}
          </p>
        </div>
        <Dialog
          open={modalNuevoClienteAbierto}
          onOpenChange={(val) => {
            resetForm();
            setModalNuevoClienteAbierto(val);
          }}
        >
          <DialogTrigger asChild>
            <Button className="bg-green-600 hover:bg-green-700">
              <Plus className="w-4 h-4 mr-2" />
              Nuevo Cliente
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Registrar Nuevo Cliente</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4 max-h-[70vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Nombre *</Label>
                  <Input
                    placeholder="Juan"
                    className="mt-1.5"
                    value={formCliente.nombre}
                    error={formErorrs.nombre}
                    onBlur={(e) => {
                      if (!e.target.value.length) setFormErrors({...formErorrs, nombre: "Favor ingrese un nombre"});
                      else setFormErrors({...formErorrs, nombre: ""});
                    }}
                    onChange={(e) =>{
                      setFormErrors({...formErorrs, nombre: ""});
                      setFormCliente({ ...formCliente, nombre: e.target.value });
                    }}
                  />
                </div>
                <div>
                  <Label>Apellido *</Label>
                  <Input
                    placeholder="Pérez"
                    className="mt-1.5"
                    value={formCliente.apellido}
                    error={formErorrs.apellido}
                    onBlur={(e) => {
                      if (!e.target.value.length) setFormErrors({...formErorrs, apellido: "Favor ingrese un apellido"});
                      else setFormErrors({...formErorrs, apellido: ""});
                    }}
                    onChange={(e) => {
                      setFormErrors({...formErorrs, apellido: ""});
                      setFormCliente({
                        ...formCliente,
                        apellido: e.target.value,
                      })
                    }}
                  />
                </div>
              </div>

              <div>
                <Label>RUT *</Label>
                <Input
                  placeholder="12.345.678-9"
                  className="mt-1.5"
                  value={formCliente.rut}
                  error={formErorrs.rut}
                  onBlur={(e) => {
                    const rut = formatRutInput(e.target.value);
                    if (!validateRut(rut)) setFormErrors({...formErorrs, rut: "Rut ingresado es inválido"});
                    else setFormErrors({...formErorrs, rut: ""});
                  }}
                  onChange={(e) => {
                      setFormErrors({...formErorrs, rut: ""});
                      setFormCliente({
                        ...formCliente,
                        rut: formatRutInput(e.target.value),
                      });
                    }
                  }
                />
              </div>

              <div>
                <Label>Email *</Label>
                <Input
                  type="email"
                  placeholder="juan.perez@email.com"
                  className="mt-1.5"
                  value={formCliente.email}
                  error={formErorrs.email}
                  onBlur={(e) => {
                    if (!esEmailValido(e.target.value)) setFormErrors({...formErorrs, email: "Email ingresado es inválido"});
                    else setFormErrors({...formErorrs, email: ""});
                  }}
                  onChange={(e) => {
                    setFormErrors({...formErorrs, email: ""})
                    setFormCliente({ ...formCliente, email: e.target.value })
                  }}
                />
              </div>

              <div>
                <Label>Teléfono *</Label>
                <Input
                  placeholder="+56 9 8765 4321"
                  className="mt-1.5"
                  value={formCliente.telefono}
                  error={formErorrs.telefono}
                  onBlur={(e) => {
                    const telefono = e.target.value;
                    if (telefono.length != 12) setFormErrors({...formErorrs, telefono: "Teléfono ingresado es inválido"});
                    else setFormErrors({...formErorrs, telefono: ""});
                  }}
                  onChange={(e) => {
                    const telefono = e.target.value;
                    setFormErrors({...formErorrs, telefono: ""})
                    if (!esTelefonoValido(telefono)) return;
                    if (telefono.length > 12) return;
                    if (telefono.substring(0,4) != '+569') setFormCliente({ ...formCliente, telefono: "+569" });
                    else setFormCliente({ ...formCliente, telefono });
                  }}
                />
              </div>

              <div>
                <Label>Dirección 1 *</Label>
                <Input
                  placeholder="Calle, número"
                  className="mt-1.5"
                  value={formCliente.direccion1}
                  error={formErorrs.direccion1}
                  onBlur={(e) => {
                    if (!e.target.value.length) setFormErrors({...formErorrs, direccion1: "Favor ingrese una dirección"});
                    else setFormErrors({...formErorrs, direccion1: ""});
                  }}
                  onChange={(e) => {
                    setFormErrors({...formErorrs, direccion1: ""});
                    setFormCliente({
                      ...formCliente,
                      direccion1: e.target.value,
                    });
                  }}
                />
              </div>

              <div>
                <Label>Dirección 2 (Departamento, villa, etc.)</Label>
                <Input
                  placeholder="Depto 101, Villa Los Alamos"
                  className="mt-1.5"
                  value={formCliente.direccion2}
                  onChange={(e) =>
                    setFormCliente({
                      ...formCliente,
                      direccion2: e.target.value,
                    })
                  }
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Comuna *</Label>
                  <Input
                    placeholder="Las Condes"
                    className="mt-1.5"
                    value={formCliente.comuna}
                    error={formErorrs.comuna}
                    onBlur={(e) => {
                      if (!e.target.value.length) setFormErrors({...formErorrs, comuna: "Favor ingrese una comuna"});
                      else setFormErrors({...formErorrs, comuna: ""});
                    }}
                    onChange={(e) => {
                      setFormErrors({...formErorrs, comuna: ""});
                      setFormCliente({
                        ...formCliente,
                        comuna: e.target.value,
                      });
                    }}
                  />
                </div>
                <div>
                  <Label>Región *</Label>
                  <Input
                    placeholder="Región Metropolitana"
                    className="mt-1.5"
                    value={formCliente.region}
                    error={formErorrs.region}
                    onBlur={(e) => {
                      if (!e.target.value.length) setFormErrors({...formErorrs, region: "Favor ingrese una región"});
                      else setFormErrors({...formErorrs, region: ""});
                    }}
                    onChange={(e) => {
                      setFormErrors({...formErorrs, region: ""});
                      setFormCliente({
                        ...formCliente,
                        region: e.target.value,
                      });
                    }}
                  />
                </div>
              </div>

              <div>
                <Label className="mb-3 block">
                  Alergias / Restricciones Alimentarias
                </Label>
                <div className="space-y-2 p-4 border rounded-lg">
                  {ALERGIAS_DISPONIBLES.map((alergia) => (
                    <div key={alergia} className="flex items-center space-x-3">
                      <Checkbox
                        id={`alergia-${alergia}`}
                        checked={formCliente.alergias.includes(alergia)}
                        onCheckedChange={() => handleToggleAlergia(alergia)}
                      />
                      <label
                        htmlFor={`alergia-${alergia}`}
                        className="text-sm cursor-pointer flex-1"
                      >
                        {alergia}
                      </label>
                    </div>
                  ))}
                </div>
                {formCliente.alergias.length > 0 && (
                  <div className="mt-2 flex gap-2 flex-wrap">
                    {formCliente.alergias.map((alergia) => (
                      <Badge
                        key={alergia}
                        className="bg-red-100 text-red-800 border-red-300"
                      >
                        <AlertCircle className="w-3 h-3 mr-1" />
                        {alergia}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={resetForm}
              >
                Cancelar
              </Button>
              <Button
                className="bg-green-600 hover:bg-green-700"
                onClick={handleGuardarCliente}
              >
                Guardar Cliente
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Vista Principal */}
      {!clienteSeleccionado ? (
        <div className="space-y-6">
          {/* Búsqueda */}
          <Card>
            <CardContent className="pt-6">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <Input
                  placeholder="Buscar cliente por nombre, email o RUT..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  className="pl-10"
                />
              </div>
            </CardContent>
          </Card>

          {/* Tabla de Clientes */}
          <Card>
            <CardHeader>
              <CardTitle>
                Clientes Registrados ({clientesFiltrados.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead className="bg-gray-50 w-full">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm text-gray-600">
                        Nombre
                      </th>
                      <th className="px-4 py-3 text-left text-sm text-gray-600">
                        RUT
                      </th>
                      <th className="px-4 py-3 text-left text-sm text-gray-600">
                        Contacto
                      </th>
                      <th className="px-4 py-3 text-left text-sm text-gray-600">
                        Fecha de Registro
                      </th>
                      <th className="px-4 py-3 text-left text-sm text-gray-600">
                        Restricciones
                      </th>
                      <th className="px-4 py-3 text-left text-sm text-gray-600">
                        Acción
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {isLoading ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-8 text-center text-gray-500"
                        >
                          Cargando clientes...
                        </td>
                      </tr>
                    ) : clientesFiltrados.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-8 text-center text-gray-500"
                        >
                          No se encontraron clientes
                        </td>
                      </tr>
                    ) : (
                      clientesFiltrados.map((cliente) => (
                        <tr key={cliente.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3">
                            {cliente.nombre} {cliente.apellido}
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-600">
                            {cliente.rut}
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-sm">
                              <p className="text-gray-600">{cliente.email}</p>
                              <p className="text-gray-500">
                                {formatPhoneDisplay(cliente.telefono)}
                              </p>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-600">
                            {cliente.created_at
                              ? new Date(cliente.created_at).toLocaleDateString(
                                  "es-CL"
                                )
                              : "-"}
                          </td>
                          <td className="px-4 py-3">
                            {cliente.alergias && cliente.alergias.length > 0 ? (
                              <Badge variant="destructive" className="gap-1">
                                <AlertCircle className="w-3 h-3" />{cliente.alergias.length}
                                 {" "}{cliente.alergias.length>1 ? "alergias" : "alergia"}
                              </Badge>
                            ) : (
                              <span className="text-sm text-gray-500">
                                Ninguna
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <Button
                              size="sm"
                              variant="outline"
                              className="border-blue-600 text-blue-700 hover:bg-blue-50"
                              onClick={() => handleSeleccionarCliente(cliente)}
                            >
                              Ver Detalles
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        /* Vista Detalle del Cliente */
        <div className="space-y-6">
          {/* Header Detalle */}
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-4">
                        <Button
            variant="ghost"
            size="sm"
            onClick={() => {
                  setClienteSeleccionado(null);
                  setEditando(false);
                }}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Volver
          </Button>

              
              <div>
                <h2 className="text-2xl text-gray-900 mb-1">
                  {clienteSeleccionado.nombre} {clienteSeleccionado.apellido}
                </h2>
                <p className="text-gray-600">RUT: {clienteSeleccionado.rut}</p>
              </div>
            </div>
            <Button
              variant="outline"
              className="border-blue-600 text-blue-700"
              onClick={() => {
                if (!editando) {
                  handleEditarToggle(clienteSeleccionado);
                } else {
                  setEditando(false);
                  setEditFormCliente(null);
                }
              }}
            >
              {editando ? "Cancelar" : "Modificar"}
            </Button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Información de Contacto */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Información de Contacto
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-start gap-3">
                  <User className="w-5 h-5 text-gray-400 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm text-gray-600 mb-0.5">
                      Nombre Completo
                    </p>
                    {editando ? (
                      <div className="space-y-2">
                        <Input
                          placeholder="Nombre"
                          value={editFormCliente?.nombre || ""}
                          onChange={(e) =>
                            setEditFormCliente({
                              ...editFormCliente,
                              nombre: e.target.value,
                            })
                          }
                        />
                        <Input
                          placeholder="Apellido"
                          value={editFormCliente?.apellido || ""}
                          onChange={(e) =>
                            setEditFormCliente({
                              ...editFormCliente,
                              apellido: e.target.value,
                            })
                          }
                        />
                        <Input
                          placeholder="RUT"
                          value={editFormCliente?.rut || ""}
                          onChange={(e) =>
                            setEditFormCliente({
                              ...editFormCliente,
                              rut: formatRutInput(e.target.value),
                            })
                          }
                        />
                      </div>
                    ) : (
                      <p className="text-gray-900">
                        {clienteSeleccionado.nombre}{" "}
                        {clienteSeleccionado.apellido}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Mail className="w-5 h-5 text-gray-400 mt-0.5" />
                  <div>
                    <p className="text-sm text-gray-600 mb-0.5">Email</p>
                    {editando ? (
                      <Input
                        value={editFormCliente?.email || ""}
                        onChange={(e) =>
                          setEditFormCliente({
                            ...editFormCliente,
                            email: e.target.value,
                          })
                        }
                      />
                    ) : (
                      <p className="text-gray-900">
                        {clienteSeleccionado.email}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Phone className="w-5 h-5 text-gray-400 mt-0.5" />
                  <div>
                    <p className="text-sm text-gray-600 mb-0.5">Teléfono</p>
                    {editando ? (
                      <Input
                        value={editFormCliente?.telefono || ""}
                        onChange={(e) =>
                          setEditFormCliente({
                            ...editFormCliente,
                            telefono: e.target.value,
                          })
                        }
                      />
                    ) : (
                      <p className="text-gray-900">
                        {formatPhoneDisplay(clienteSeleccionado.telefono)}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-gray-400 mt-0.5" />
                  <div className="w-full">
                    <p className="text-sm text-gray-600 mb-0.5">
                      Dirección Principal
                    </p>
                    {editando ? (
                      <div className="space-y-2">
                        <div className="grid grid-cols-2 gap-2">
                          <Input
                            placeholder="Dirección 1"
                            value={editFormCliente?.direccion1 || ""}
                            onChange={(e) =>
                              setEditFormCliente({
                                ...editFormCliente,
                                direccion1: e.target.value,
                              })
                            }
                          />
                          <Input
                            placeholder="Dirección 2 (opcional)"
                            value={editFormCliente?.direccion2 || ""}
                            onChange={(e) =>
                              setEditFormCliente({
                                ...editFormCliente,
                                direccion2: e.target.value,
                              })
                            }
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <Input
                            placeholder="Comuna"
                            value={editFormCliente?.comuna || ""}
                            onChange={(e) =>
                              setEditFormCliente({
                                ...editFormCliente,
                                comuna: e.target.value,
                              })
                            }
                          />
                          <Input
                            placeholder="Región"
                            value={editFormCliente?.region || ""}
                            onChange={(e) =>
                              setEditFormCliente({
                                ...editFormCliente,
                                region: e.target.value,
                              })
                            }
                          />
                        </div>
                      </div>
                    ) : (
                      <p className="text-gray-900">
                        {clienteSeleccionado.direccion_principal}
                      </p>
                    )}
                  </div>
                </div>
                {editando && (
                  <Button
                    className="w-full bg-green-600 hover:bg-green-700"
                    onClick={handleSaveEdicion}
                  >
                    Guardar Cambios
                  </Button>
                )}
              </CardContent>
            </Card>

            {/* Restricciones y Alergias */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <AlertCircle className="w-5 h-5 text-red-600" />
                  Restricciones y Alergias Alimentarias
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {clienteSeleccionado.alergias.map(
                    (alergia: string, index: number) => (
                      <div
                        key={index}
                        className="flex items-center justify-between p-4 bg-red-50 border-2 border-red-200 rounded-lg"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                            <AlertCircle className="w-5 h-5 text-red-600" />
                          </div>
                          <div>
                            <p className="text-gray-900">{alergia}</p>
                            <p className="text-sm text-gray-600">
                              Alérgeno registrado
                            </p>
                          </div>
                        </div>
                        {editando && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              handleSolicitarEliminarAlergia(alergia)
                            }
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    )
                  )}

                  {editando && (
                    <Button
                      variant="outline"
                      className="w-full border-red-600 text-red-700"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Agregar Restricción
                    </Button>
                  )}
                </div>
                {/* Confirm delete allergen dialog */}
                <Dialog
                  open={confirmarEliminarAlergiaOpen}
                  onOpenChange={setConfirmarEliminarAlergiaOpen}
                >
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Confirmar eliminación</DialogTitle>
                    </DialogHeader>
                    <div className="py-2">
                      ¿Confirma eliminar el alérgeno{" "}
                      <strong>{alergiaAEliminar}</strong> para el cliente{" "}
                      <strong>
                        {clienteSeleccionado?.nombre}{" "}
                        {clienteSeleccionado?.apellido}
                      </strong>
                      ?
                    </div>
                    <DialogFooter>
                      <Button
                        variant="outline"
                        onClick={() => setConfirmarEliminarAlergiaOpen(false)}
                      >
                        Cancelar
                      </Button>
                      <Button
                        className="bg-red-600 text-white"
                        onClick={handleConfirmEliminarAlergia}
                      >
                        Confirmar
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </CardContent>
            </Card>
          </div>

          {/* Historial de Pedidos */}
          <Card>
            <CardHeader>
              <CardTitle>Historial de Pedidos</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead className="bg-gray-50 w-full">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm text-gray-600">
                        ID Pedido
                      </th>
                      <th className="px-4 py-3 text-left text-sm text-gray-600">
                        Fecha
                      </th>
                      <th className="px-4 py-3 text-left text-sm text-gray-600">
                        Total
                      </th>
                      <th className="px-4 py-3 text-left text-sm text-gray-600">
                        Estado Final
                      </th>
                      <th className="px-4 py-3 text-left text-sm text-gray-600">
                        Acción
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {pedidosCliente.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-4 py-8 text-center text-gray-500"
                        >
                          No hay pedidos registrados para este cliente
                        </td>
                      </tr>
                    ) : (
                      pedidosCliente.map((pedido) => (
                        <tr key={pedido.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3">{pedido.numero_pedido}</td>
                          <td className="px-4 py-3 text-sm text-gray-600">
                            {new Date(pedido.created_at).toLocaleDateString(
                              "es-CL"
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {formatPrecioCLP(pedido.total)}
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              variant={
                                pedido.estado === "completado"
                                  ? "secondary"
                                  : "outline"
                              }
                              className={
                                pedido.estado === "completado"
                                  ? "bg-green-100 text-green-800"
                                  : ""
                              }
                            >
                              {formatEstado(pedido.estado)}
                            </Badge>
                          </td>
                          <td className="px-4 py-3">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-blue-600"
                              onClick={() => {
                                if (onNavigate) {
                                  onNavigate(
                                    "detalle-pedido",
                                    pedido.numero_pedido
                                  );
                                }
                              }}
                            >
                              Ver Detalle
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
