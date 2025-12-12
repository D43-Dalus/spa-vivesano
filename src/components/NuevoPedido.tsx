import { useState, useEffect } from "react";
import { Search, Plus, AlertCircle, X, User } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Alert, AlertDescription } from "./ui/alert";
import { ConfirmacionPedido } from "./ConfirmacionPedido";
import { useClientes, Cliente } from "../hooks/useClientes";
import { useProductos, Producto } from "../hooks/useProductos";
import { formatPrecioCLP } from "../lib/formatPrecio";

interface NuevoPedidoProps {
  onNavigate?: (view: string) => void;
}

export function NuevoPedido({ onNavigate }: NuevoPedidoProps) {
  const [pasoActual, setPasoActual] = useState<"seleccion" | "confirmacion">(
    "seleccion"
  );
  const [clienteSeleccionado, setClienteSeleccionado] =
    useState<Cliente | null>(null);
  const [busquedaCliente, setBusquedaCliente] = useState("");
  const [productosEnPedido, setProductosEnPedido] = useState<
    { producto: Producto; cantidad: number }[]
  >([]);
  const [busquedaProducto, setBusquedaProducto] = useState("");
  const [alertaStock, setAlertaStock] = useState<string | null>(null);
  const [clientesFiltrados, setClientesFiltrados] = useState<Cliente[]>([]);
  const [productosFiltrados, setProductosFiltrados] = useState<Producto[]>([]);

  const { buscarClientes, isLoading: loadingClientes } = useClientes();
  const { buscarProductos, isLoading: loadingProductos } = useProductos();

  // Buscar clientes cuando cambia el término de búsqueda
  useEffect(() => {
    const buscar = async () => {
      if (busquedaCliente.trim()) {
        const resultados = await buscarClientes(busquedaCliente);
        setClientesFiltrados(resultados);
      } else {
        setClientesFiltrados([]);
      }
    };
    const timer = setTimeout(buscar, 300);
    return () => clearTimeout(timer);
  }, [busquedaCliente]);

  // Buscar productos cuando cambia el término de búsqueda
  useEffect(() => {
    const buscar = async () => {
      if (busquedaProducto.trim()) {
        const resultados = await buscarProductos(busquedaProducto);
        setProductosFiltrados(resultados);
      } else {
        setProductosFiltrados([]);
      }
    };
    const timer = setTimeout(buscar, 300);
    return () => clearTimeout(timer);
  }, [busquedaProducto]);

  const normalizarAlergia = (alergia: string): string => {
    return alergia.toLowerCase().trim().replace(/\s+/g, "_");
  };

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

  const agregarProducto = (producto: Producto, cantidad: number) => {
    // Validar cantidad
    if (!Number.isInteger(cantidad) || cantidad <= 0) {
      setAlertaStock(`Cantidad inválida para ${producto.nombre}`);
      return;
    }
    // Verificar alergias del cliente
    if (
      clienteSeleccionado &&
      clienteSeleccionado.alergias &&
      clienteSeleccionado.alergias.length > 0
    ) {
      const alergiasProducto = parseTipoAlergia(producto.tipo_alergia);

      if (alergiasProducto.length > 0) {
        // Normalizar alergias para comparación consistente
        const alergiasClienteNormalizadas =
          clienteSeleccionado.alergias.map(normalizarAlergia);
        const alergiasProductoNormalizadas =
          alergiasProducto.map(normalizarAlergia);

        console.log("[NuevoPedido] Verificando alergias:", {
          producto: producto.nombre,
          alergiasCliente: alergiasClienteNormalizadas,
          alergiasProducto: alergiasProductoNormalizadas,
        });

        // Buscar coincidencia exacta o parcial
        const alergiaConflicto = clienteSeleccionado.alergias.find(
          (alergiaCliente, index) => {
            const alergiaClienteNorm = alergiasClienteNormalizadas[index];
            return alergiasProductoNormalizadas.some(
              (alergiaProducto) =>
                alergiaProducto === alergiaClienteNorm ||
                alergiaProducto.includes(alergiaClienteNorm) ||
                alergiaClienteNorm.includes(alergiaProducto)
            );
          }
        );

        if (alergiaConflicto) {
          setAlertaStock(
            `No se puede agregar "${producto.nombre}". El cliente tiene alergia a: ${alergiaConflicto}`
          );
          return;
        }
      }
    }

    if (cantidad > producto.stock) {
      setAlertaStock(
        `Stock insuficiente para ${producto.nombre}. Disponible: ${producto.stock}.`
      );
      return;
    }

    const existente = productosEnPedido.find(
      (p) => p.producto.id === producto.id
    );
    if (existente) {
      const nuevaCantidad = existente.cantidad + cantidad;
      if (nuevaCantidad > producto.stock) {
        setAlertaStock(
          `Stock insuficiente para ${producto.nombre}. Disponible: ${producto.stock}.`
        );
        return;
      }
      setProductosEnPedido(
        productosEnPedido.map((p) =>
          p.producto.id === producto.id ? { ...p, cantidad: nuevaCantidad } : p
        )
      );
    } else {
      setProductosEnPedido([...productosEnPedido, { producto, cantidad }]);
    }
    setAlertaStock(null);
    setBusquedaProducto("");
  };

  const eliminarProducto = (productoId: string) => {
    setProductosEnPedido(
      productosEnPedido.filter((p) => p.producto.id !== productoId)
    );
  };

  const calcularTotal = () => {
    return productosEnPedido.reduce(
      (sum, item) => sum + item.producto.precio * item.cantidad,
      0
    );
  };

  const handleContinuarConfirmacion = () => {
    setPasoActual("confirmacion");
  };

  const handleVolverSeleccion = () => {
    setPasoActual("seleccion");
  };

  const handleConfirmarPedido = () => {
    if (onNavigate) {
      onNavigate("preparacion-pedidos");
    }
  };

  const handleRegistrarCliente = () => {
    if (onNavigate) {
      onNavigate("clientes");
    }
  };

  if (pasoActual === "confirmacion" && clienteSeleccionado) {
    return (
      <ConfirmacionPedido
        cliente={clienteSeleccionado}
        productos={productosEnPedido}
        onConfirmar={handleConfirmarPedido}
        onCancelar={handleVolverSeleccion}
      />
    );
  }

  return (
    <div className="max-w-5xl space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl text-gray-900 mb-2">Crear Nuevo Pedido</h1>
        <p className="text-gray-600">
          Selecciona el cliente y los productos del pedido
        </p>
      </div>

      {/* Sección A: Cliente */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="w-5 h-5" />
            Seleccionar Cliente
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {!clienteSeleccionado ? (
            <>
              <div>
                <Label>Buscar Cliente</Label>
                <div className="relative mt-1.5">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <Input
                    placeholder="Nombre del cliente..."
                    value={busquedaCliente}
                    onChange={(e) => setBusquedaCliente(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>

              {loadingClientes && busquedaCliente && (
                <p className="text-sm text-gray-500">Buscando clientes...</p>
              )}

              {busquedaCliente && clientesFiltrados.length > 0 && (
                <div className="border border-gray-200 rounded-lg divide-y max-h-48 overflow-y-auto">
                  {clientesFiltrados.map((cliente) => (
                    <div
                      key={cliente.id}
                      className="p-3 hover:bg-gray-50 cursor-pointer"
                      onClick={() => {
                        setClienteSeleccionado(cliente);
                        setBusquedaCliente("");
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-gray-900">
                            {cliente.nombre} {cliente.apellido}
                          </p>
                          <p className="text-sm text-gray-500">
                            {cliente.email} · {cliente.telefono}
                          </p>
                        </div>
                        {cliente.alergias && cliente.alergias.length > 0 && (
                          <Badge variant="destructive">Alergias</Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {busquedaCliente &&
                !loadingClientes &&
                clientesFiltrados.length === 0 && (
                  <p className="text-sm text-gray-500">
                    No se encontraron clientes
                  </p>
                )}

              <Button variant="outline" onClick={handleRegistrarCliente}>
                <Plus className="w-4 h-4 mr-2" />
                Registrar Nuevo Cliente
              </Button>
            </>
          ) : (
            <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <p className="text-lg text-gray-900">
                      {clienteSeleccionado.nombre}{" "}
                      {clienteSeleccionado.apellido}
                    </p>
                    {clienteSeleccionado.alergias &&
                      clienteSeleccionado.alergias.length > 0 && (
                        <Badge variant="destructive" className="gap-1">
                          <AlertCircle className="w-3 h-3" />
                          Alergias
                        </Badge>
                      )}
                  </div>
                  <p className="text-sm text-gray-600">
                    {clienteSeleccionado.email} · {clienteSeleccionado.telefono}
                  </p>
                  <p className="text-sm text-gray-600">
                    <span className="font-medium">Dirección:</span>{" "}
                    {clienteSeleccionado.direccion_principal}
                  </p>

                  {clienteSeleccionado.alergias &&
                    clienteSeleccionado.alergias.length > 0 && (
                      <Alert className="mt-3 bg-red-50 border-red-200">
                        <AlertCircle className="h-4 w-4 text-red-600" />
                        <AlertDescription className="text-red-800">
                          <span className="font-semibold">Alergias:</span>{" "}
                          {clienteSeleccionado.alergias.join(", ")}
                        </AlertDescription>
                      </Alert>
                    )}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setClienteSeleccionado(null)}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Sección B: Productos */}
      {clienteSeleccionado && (
        <Card>
          <CardHeader>
            <CardTitle>Productos del Pedido</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Búsqueda de productos */}
            <div>
              <Label>Buscar y Agregar Productos</Label>
              <div className="relative mt-1.5">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <Input
                  placeholder="Nombre del producto..."
                  value={busquedaProducto}
                  onChange={(e) => setBusquedaProducto(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            {loadingProductos && busquedaProducto && (
              <p className="text-sm text-gray-500">Buscando productos...</p>
            )}

            {busquedaProducto && productosFiltrados.length > 0 && (
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-2 text-left text-sm text-gray-600">
                        Producto
                      </th>
                      <th className="px-4 py-2 text-left text-sm text-gray-600">
                        Precio
                      </th>
                      <th className="px-4 py-2 text-left text-sm text-gray-600">
                        Stock Disponible
                      </th>
                      <th className="px-4 py-2 text-left text-sm text-gray-600">
                        Acción
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {productosFiltrados.map((producto) => (
                      <tr key={producto.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3">{producto.nombre}</td>
                        <td className="px-4 py-3">
                          {formatPrecioCLP(producto.precio)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={
                              producto.stock < 10 ? "destructive" : "secondary"
                            }
                          >
                            {producto.stock} unidades
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => agregarProducto(producto, 1)}
                            disabled={producto.stock === 0}
                          >
                            <Plus className="w-4 h-4 mr-1" />
                            Agregar
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {busquedaProducto &&
              !loadingProductos &&
              productosFiltrados.length === 0 && (
                <p className="text-sm text-gray-500">
                  No se encontraron productos
                </p>
              )}

            {/* Alerta de stock */}
            {alertaStock && (
              <Alert className="bg-orange-50 border-orange-200">
                <AlertCircle className="h-4 w-4 text-orange-600" />
                <AlertDescription className="text-orange-800">
                  {alertaStock}
                  <Button
                    variant="link"
                    className="text-orange-700 p-0 ml-2 h-auto"
                    onClick={() => setAlertaStock(null)}
                  >
                    Cerrar
                  </Button>
                </AlertDescription>
              </Alert>
            )}

            {/* Productos agregados */}
            {productosEnPedido.length > 0 && (
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-2 text-left text-sm text-gray-600">
                        Producto
                      </th>
                      <th className="px-4 py-2 text-left text-sm text-gray-600">
                        Cantidad
                      </th>
                      <th className="px-4 py-2 text-left text-sm text-gray-600">
                        Precio Unit.
                      </th>
                      <th className="px-4 py-2 text-left text-sm text-gray-600">
                        Subtotal
                      </th>
                      <th className="px-4 py-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {productosEnPedido.map((item) => (
                      <tr key={item.producto.id}>
                        <td className="px-4 py-3">{item.producto.nombre}</td>
                        <td className="px-4 py-3">
                          <Input
                            type="number"
                            min="1"
                            max={item.producto.stock}
                            value={item.cantidad}
                            onChange={(e) => {
                              const newCantidad = parseInt(e.target.value);
                              if (newCantidad <= item.producto.stock) {
                                setProductosEnPedido(
                                  productosEnPedido.map((p) =>
                                    p.producto.id === item.producto.id
                                      ? { ...p, cantidad: newCantidad }
                                      : p
                                  )
                                );
                              }
                            }}
                            className="w-20"
                          />
                        </td>
                        <td className="px-4 py-3">
                          {formatPrecioCLP(item.producto.precio)}
                        </td>
                        <td className="px-4 py-3">
                          {formatPrecioCLP(
                            item.producto.precio * item.cantidad
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => eliminarProducto(item.producto.id)}
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-gray-50">
                    <tr>
                      <td colSpan={3} className="px-4 py-3 text-right">
                        Total:
                      </td>
                      <td className="px-4 py-3">
                        {formatPrecioCLP(calcularTotal())}
                      </td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Sección C: Continuar */}
      {clienteSeleccionado && productosEnPedido.length > 0 && (
        <div className="flex justify-end gap-4">
          <Button
            variant="outline"
            onClick={() => onNavigate?.("preparacion-pedidos")}
          >
            Cancelar
          </Button>
          <Button
            onClick={handleContinuarConfirmacion}
            className="bg-green-600 hover:bg-green-700"
          >
            Continuar
          </Button>
        </div>
      )}
    </div>
  );
}
