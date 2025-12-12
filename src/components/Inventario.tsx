import { useState, useEffect } from "react";
import {
  Package,
  Plus,
  Search,
  Edit,
  AlertTriangle,
  Snowflake,
  Droplet,
  Box,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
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
import { HoverCard, HoverCardTrigger, HoverCardContent } from "./ui/hover-card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import { toast } from "sonner";
import { useProductos, Producto as ProductoType } from "../hooks/useProductos";
import {
  useMaterialesPreparacion,
  MaterialPreparacion,
} from "../hooks/useMaterialesPreparacion";
import { formatPrecioCLP } from "../lib/formatPrecio";

export function Inventario() {
  const {
    productos,
    crearProducto,
    actualizarProducto,
    actualizarStock,
    isLoading,
  } = useProductos();
  const {
    materiales: materialesPreparacion,
    crearMaterial,
    actualizarStock: actualizarStockMaterial,
    isLoading: isLoadingMateriales,
  } = useMaterialesPreparacion();
  const [busqueda, setBusqueda] = useState("");
  const [productoEditando, setProductoEditando] = useState<ProductoType | null>(
    null
  );
  const [modalAbierto, setModalAbierto] = useState(false);
  const [modalMaterialAbierto, setModalMaterialAbierto] = useState(false);
  const [formMaterial, setFormMaterial] = useState({
    nombre: "",
    tipo: "refrigerante" as "refrigerante" | "bolsa_frio" | "bolsa_calor",
    stock: "0",
    stock_minimo: "5",
  });

  // Formulario producto
  const [formProducto, setFormProducto] = useState({
    nombre: "",
    precio: "",
    tipo_producto: "snack",
    condicion_almacenamiento: "seco",
    stock: "",
    stock_minimo: "10",
    tipo_alergia: [] as string[],
  });
  const [precioFocused, setPrecioFocused] = useState(false);

  const productosFiltrados = productos.filter((p) =>
    p.nombre.toLowerCase().includes(busqueda.toLowerCase())
  );

  const handleAgregarProducto = () => {
    setProductoEditando(null);
    setFormProducto({
      nombre: "",
      precio: "",
      tipo_producto: "snack",
      condicion_almacenamiento: "seco",
      stock: "",
      stock_minimo: "10",
      tipo_alergia: [],
    });
    setModalAbierto(true);
  };

  const handleEditarProducto = (producto: ProductoType) => {
    setProductoEditando(producto);
    setFormProducto({
      nombre: producto.nombre,
      precio: producto.precio.toString(),
      tipo_producto: producto.tipo_producto || "snack",
      condicion_almacenamiento: producto.condicion_almacenamiento || "seco",
      stock: producto.stock.toString(),
      stock_minimo: (producto.stock_minimo || 10).toString(),
      tipo_alergia: producto.tipo_alergia || [],
    });
    setModalAbierto(true);
  };

  const handleGuardarProducto = async () => {
    // Validaciones mínimas
    if (!formProducto.nombre) {
      toast.error("El nombre del producto es obligatorio");
      return;
    }

    const precio = parseInt(formProducto.precio, 10);
    const stock = parseInt(formProducto.stock, 10);
    const stock_minimo = parseInt(formProducto.stock_minimo, 10);

    if (isNaN(precio) || precio < 0) {
      toast.error("Precio inválido");
      return;
    }
    if (isNaN(stock) || stock < 0) {
      toast.error("Stock inválido");
      return;
    }

    try {
      const productoData = {
        nombre: formProducto.nombre,
        precio,
        tipo_producto: formProducto.tipo_producto,
        condicion_almacenamiento: formProducto.condicion_almacenamiento,
        stock,
        stock_minimo,
        tipo_alergia: formProducto.tipo_alergia || [],
        activo: true,
      };

      if (productoEditando) {
        await actualizarProducto(productoEditando.id, productoData);
        toast.success("Producto actualizado");
      } else {
        await crearProducto(productoData);
        toast.success("Producto agregado");
      }
      setModalAbierto(false);
    } catch (error: any) {
      console.error("[Inventario] Error guardando producto:", error);
      toast.error(error?.message || "Error al guardar producto");
    }
  };

  const handleActualizarStock = async (
    productoId: string,
    nuevoStock: number
  ) => {
    try {
      await actualizarStock(productoId, nuevoStock);
      toast.success("Stock actualizado");
    } catch (error) {
      toast.error("Error al actualizar stock");
    }
  };

  const handleGuardarMaterial = async () => {
    if (!formMaterial.nombre || !formMaterial.stock) {
      toast.error("Completa todos los campos");
      return;
    }

    try {
      await crearMaterial({
        nombre: formMaterial.nombre,
        tipo: formMaterial.tipo,
        stock: parseInt(formMaterial.stock),
        stock_minimo: parseInt(formMaterial.stock_minimo),
      });
      toast.success("Material agregado");
      setModalMaterialAbierto(false);
      setFormMaterial({
        nombre: "",
        tipo: "refrigerante",
        stock: "0",
        stock_minimo: "5",
      });
    } catch (error) {
      toast.error("Error al guardar material");
    }
  };

  const handleActualizarStockMaterial = async (
    materialId: string,
    nuevoStock: number
  ) => {
    try {
      await actualizarStockMaterial(materialId, nuevoStock);
      toast.success("Stock actualizado");
    } catch (error) {
      toast.error("Error al actualizar stock");
    }
  };


  const getStockBadge = (stock: number) => {
    if (stock === 0) {
      return (
        <Badge variant="destructive" className="gap-1">
          <AlertTriangle className="w-3 h-3" />
          Sin Stock
        </Badge>
      );
    }
    if (stock <= 5) {
      return (
        <Badge variant="destructive" className="gap-1">
          <AlertTriangle className="w-3 h-3" />
          EMERGENCIA
        </Badge>
      );
    }
    if (stock < 10) {
      return (
        <Badge className="bg-orange-100 text-orange-800 border-orange-300 gap-1">
          <AlertTriangle className="w-3 h-3" />
          ALERTA
        </Badge>
      );
    }
    return (
      <Badge className="bg-green-100 text-green-800 border-green-300">
        Normal
      </Badge>
    );
  };

  const getAlmacenamientoIcon = (condicion: string, className = "") => {
    switch (condicion) {
      case "congelado":
        return <Snowflake className={`w-4 h-4 ${className}`} />;
      case "refrigerado":
        return <Droplet className={`w-4 h-4 ${className}`} />;
      default:
        return <Box className={`w-4 h-4 ${className}`} />;
    }
  };

  const getStorageClasses = (condicion: string) => {
    switch (condicion) {
      case "seco":
        return {
          badge: "bg-white text-blue-700 border border-blue-100",
          icon: "text-blue-600",
          text: "text-sm text-blue-700",
        };
      case "refrigerado":
        return {
          badge: "bg-cyan-50 text-cyan-800 border border-cyan-200",
          icon: "text-cyan-600",
          text: "text-sm text-cyan-800",
        };
      case "congelado":
        return {
          badge: "bg-blue-50 text-blue-800 border border-blue-100",
          icon: "text-blue-700",
          text: "text-sm text-blue-800",
        };
      default:
        return {
          badge: "bg-gray-50 text-gray-800 border border-gray-200",
          icon: "text-gray-600",
          text: "text-sm text-gray-800",
        };
    }
  };

  const storageLabels: Record<string, string> = {
    seco: "Ambiente",
    refrigerado: "Refrigerado",
    congelado: "Congelado",
  };

  const tipoProductoLabels = {
    snack: "Snack",
    harina: "Harina",
    bebidas: "Bebidas",
    suplementos: "Suplementos",
    alimentos_preparados: "Alimentos Preparados",
  };

  const alergiaLabels = {
    gluten: "Gluten",
    lactosa: "Lactosa",
    frutos_secos: "Frutos Secos",
    soya: "Soya",
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl text-gray-900 mb-2">Gestión de Inventario</h1>
          <p className="text-gray-600">Control de stock y productos</p>
        </div>
        <Button
          onClick={handleAgregarProducto}
          className="bg-green-600 hover:bg-green-700"
        >
          <Plus className="w-4 h-4 mr-2" />
          Agregar Producto
        </Button>
      </div>

      {/* Resumen de stocks */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Sin Stock</p>
                <p className="text-2xl text-gray-900">
                  {productos.filter((p) => p.stock === 0).length}
                </p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-gray-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Stock Crítico</p>
                <p className=" text-2xl text-red-600">
                  {productos.filter((p) => p.stock > 0 && p.stock <= 5).length}
                </p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Stock Bajo</p>
                <p className="text-2xl text-orange-600">
                  {productos.filter((p) => p.stock > 5 && p.stock < 10).length}
                </p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-orange-100 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-orange-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Stock Normal</p>
                <p className="text-2xl text-green-600">
                  {productos.filter((p) => p.stock >= 10).length}
                </p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
                <Package className="w-5 h-5 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Búsqueda */}
      <Card>
        <CardContent className="p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              placeholder="Buscar producto..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="pl-10"
            />
          </div>
        </CardContent>
      </Card>

      {/* Lista de productos */}
      <Card>
        <CardHeader>
          <CardTitle>Productos ({productosFiltrados.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto mx-auto">
            <table className="min-w-[1435px] w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-3 text-sm text-gray-600">
                    Producto
                  </th>
                  <th className="text-left p-3 text-sm text-gray-600">Tipo</th>
                  <th className="text-left p-3 text-sm text-gray-600">
                    Precio
                  </th>
                  <th className="text-left p-3 text-sm text-gray-600">
                    Alérgenos
                  </th>
                  <th className="text-left p-3 text-sm text-gray-600">Stock</th>
                  <th className="text-left p-3 text-sm text-gray-600">
                    Almacenamiento
                  </th>
                  {/* Estado column removed — status shown inline with stock */}
                  <th className="text-right p- text-sm text-gray-600">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-gray-500">
                      Cargando productos...
                    </td>
                  </tr>
                ) : productosFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-gray-500">
                      No se encontraron productos
                    </td>
                  </tr>
                ) : (
                  productosFiltrados.map((producto) => (
                    <tr key={producto.id} className="border-b hover:bg-gray-50">
                      <td className="p-3">
                        <p className="text-gray-900">{producto.nombre}</p>
                      </td>
                      <td className="p-3">
                        <Badge variant="outline">
                          {producto.tipo_producto
                            ? tipoProductoLabels[
                                producto.tipo_producto as keyof typeof tipoProductoLabels
                              ]
                            : "N/A"}
                        </Badge>
                      </td>
                      <td className="p-3 text-gray-900">
                        {formatPrecioCLP(producto.precio)}
                      </td>
                      <td className="p-3">
                        {producto.tipo_alergia &&
                        producto.tipo_alergia.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {producto.tipo_alergia.map(
                              (alergia: string, i: number) => (
                                <Badge
                                  key={i}
                                  variant="outline"
                                  className="border-red-300 text-red-700 bg-red-50 text-xs capitalize"
                                >
                                  {alergiaLabels[
                                    alergia as keyof typeof alergiaLabels
                                  ] || alergia.replace("_", " ")}
                                </Badge>
                              )
                            )}
                          </div>
                        ) : (
                          <span className="text-sm text-gray-500">Ninguno</span>
                        )}
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={
                              producto.stock === 0
                                ? "text-red-600 font-medium"
                                : "text-gray-900"
                            }
                          >
                            {producto.stock}
                          </span>

                          {(producto.stock === 0 || producto.stock < 10) && (
                            <HoverCard>
                              <HoverCardTrigger asChild className="inline-flex">
                                <AlertTriangle
                                  className={
                                    producto.stock === 0 || producto.stock <= 5
                                      ? "w-4 h-4 text-red-600"
                                      : "w-4 h-4 text-yellow-600"
                                  }
                                />
                              </HoverCardTrigger>
                              <HoverCardContent className="w-60">
                                <div className="flex gap-2 align-middle self-center">
                                  <AlertTriangle
                                    className={
                                      producto.stock === 0 ||
                                      producto.stock <= 5
                                        ? "w-4 h-4 text-red-600"
                                        : "w-4 h-4 text-yellow-600"
                                    }
                                  />
                                  <h4 className="text-sm font-semibold">
                                    {producto.stock === 0
                                      ? "Sin stock"
                                      : producto.stock <= 5
                                      ? `Stock crítico`
                                      : `Stock bajo`}
                                  </h4>
                                </div>
                                <p className="text-sm">
                                  {producto.stock === 0
                                    ? "Producto no disponible"
                                    : producto.stock <= 5
                                    ? `${producto.stock} unidades restantes`
                                    : `${producto.stock} unidades restantes`}
                                </p>
                              </HoverCardContent>
                            </HoverCard>
                          )}
                        </div>
                      </td>
                      <td className="p-3">
                        {producto.condicion_almacenamiento ? (
                          (() => {
                            const cls = getStorageClasses(
                              producto.condicion_almacenamiento
                            );
                            return (
                              <Badge
                                variant="outline"
                                className={`inline-flex items-center gap-2 ${cls.badge} capitalize`}
                              >
                                {getAlmacenamientoIcon(
                                  producto.condicion_almacenamiento,
                                  cls.icon
                                )}
                                <span className={`${cls.text} ml-1`}>
                                  {storageLabels[producto.condicion_almacenamiento] ||
                                    producto.condicion_almacenamiento.replace("_", " ")}
                                </span>
                              </Badge>
                            );
                          })()
                        ) : (
                          <span className="text-sm text-gray-500">—</span>
                        )}
                      </td>
                      {/* Estado column removed (status shown inline with stock) */}
                      <td className="p-3 text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleEditarProducto(producto)}
                        >
                          <Edit className="w-4 h-4" />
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

      {/* Materiales de preparación especial */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Materiales de Preparación Especial</CardTitle>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setFormMaterial({
                  nombre: "",
                  tipo: "refrigerante",
                  stock: "0",
                  stock_minimo: "5",
                });
                setModalMaterialAbierto(true);
              }}
            >
              <Plus className="w-4 h-4 mr-2" />
              Agregar Material
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoadingMateriales ? (
            <p className="text-center text-gray-500 py-4">
              Cargando materiales...
            </p>
          ) : materialesPreparacion.length === 0 ? (
            <p className="text-center text-gray-500 py-4">
              No hay materiales registrados
            </p>
          ) : (
            <div className="space-y-3">
              {materialesPreparacion.map((material) => (
                <div
                  key={material.id}
                  className="flex items-center justify-between p-4 border rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
                      <Package className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-gray-900">{material.nombre}</p>
                      <p className="text-sm text-gray-500 capitalize">
                        {material.tipo.replace("_", " ")}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Input
                      type="number"
                      min="0"
                      value={material.stock}
                      onChange={(e) => {
                        const nuevoStock = parseInt(e.target.value) || 0;
                        handleActualizarStockMaterial(material.id, nuevoStock);
                      }}
                      className="w-20"
                    />
                    {getStockBadge(material.stock)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal de material */}
      <Dialog
        open={modalMaterialAbierto}
        onOpenChange={setModalMaterialAbierto}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nuevo Material de Preparación</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label>Nombre del Material</Label>
              <Input
                value={formMaterial.nombre}
                onChange={(e) =>
                  setFormMaterial({ ...formMaterial, nombre: e.target.value })
                }
                placeholder="Ej: Gel refrigerante"
                className="mt-1.5"
              />
            </div>
            <div>
              <Label>Tipo de Material</Label>
              <Select
                value={formMaterial.tipo}
                onValueChange={(value: any) =>
                  setFormMaterial({ ...formMaterial, tipo: value })
                }
              >
                <SelectTrigger className="mt-1.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="refrigerante">Refrigerante</SelectItem>
                  <SelectItem value="bolsa_frio">Bolsa Térmica Frío</SelectItem>
                  <SelectItem value="bolsa_calor">
                    Bolsa Térmica Calor
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Stock</Label>
                <Input
                  type="number"
                  value={formMaterial.stock}
                  onChange={(e) =>
                    setFormMaterial({ ...formMaterial, stock: e.target.value })
                  }
                  className="mt-1.5"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setModalMaterialAbierto(false)}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleGuardarMaterial}
              className="bg-green-600 hover:bg-green-700"
            >
              Agregar Material
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de producto */}
      <Dialog open={modalAbierto} onOpenChange={setModalAbierto}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {productoEditando ? "Editar Producto" : "Nuevo Producto"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Nombre del Producto</Label>
                <Input
                  value={formProducto.nombre}
                  onChange={(e) =>
                    setFormProducto({ ...formProducto, nombre: e.target.value })
                  }
                  className="mt-1.5"
                />
              </div>
              <div>
                <Label>Precio ($)</Label>
                <Input
                  type="text"
                  placeholder="Ej: $14.990"
                  value={
                    precioFocused
                      ? formProducto.precio
                      : formProducto.precio
                      ? formatPrecioCLP(Number(formProducto.precio))
                      : ""
                  }
                  onFocus={() => {
                    setPrecioFocused(true);
                    // keep only digits when focusing
                    setFormProducto({
                      ...formProducto,
                      precio: (formProducto.precio || "").toString().replace(/\D/g, ""),
                    });
                  }}
                  onBlur={() => setPrecioFocused(false)}
                  onChange={(e) => {
                    // accept only digits while editing
                    const cleaned = e.target.value.replace(/\D/g, "");
                    setFormProducto({ ...formProducto, precio: cleaned });
                  }}
                  className="mt-1.5"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Tipo de Producto</Label>
                <Select
                  value={formProducto.tipo_producto}
                  onValueChange={(value: any) =>
                    setFormProducto({ ...formProducto, tipo_producto: value })
                  }
                >
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="snack">Snack</SelectItem>
                    <SelectItem value="harina">Harina</SelectItem>
                    <SelectItem value="bebidas">Bebidas</SelectItem>
                    <SelectItem value="suplementos">Suplementos</SelectItem>
                    <SelectItem value="alimentos_preparados">
                      Alimentos Preparados
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Condición de Almacenamiento</Label>
                <Select
                  value={formProducto.condicion_almacenamiento}
                  onValueChange={(value) =>
                    setFormProducto({
                      ...formProducto,
                      condicion_almacenamiento: value,
                    })
                  }
                >
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="seco">Seco</SelectItem>
                    <SelectItem value="refrigerado">Refrigerado</SelectItem>
                    <SelectItem value="congelado">Congelado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Stock</Label>
                <Input
                  type="number"
                  value={formProducto.stock}
                  onChange={(e) =>
                    setFormProducto({ ...formProducto, stock: e.target.value })
                  }
                  className="mt-1.5"
                />
              </div>
            </div>

            <div>
              <Label>Alergias</Label>
              <div className="grid grid-cols-2 gap-3 mt-2">
                {Object.entries(alergiaLabels).map(([key, label]) => (
                  <div key={key} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id={`alergia-${key}`}
                      checked={formProducto.tipo_alergia.includes(key)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setFormProducto({
                            ...formProducto,
                            tipo_alergia: [...formProducto.tipo_alergia, key],
                          });
                        } else {
                          setFormProducto({
                            ...formProducto,
                            tipo_alergia: formProducto.tipo_alergia.filter(
                              (a: string) => a !== key
                            ),
                          });
                        }
                      }}
                      className="w-4 h-4"
                    />
                    <label
                      htmlFor={`alergia-${key}`}
                      className="text-sm text-gray-700"
                    >
                      {label}
                    </label>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalAbierto(false)}>
              Cancelar
            </Button>
            <Button
              onClick={handleGuardarProducto}
              className="bg-green-600 hover:bg-green-700"
            >
              {productoEditando ? "Actualizar" : "Agregar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
