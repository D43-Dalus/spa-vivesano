import { useState, useEffect } from 'react';
import { Bell, AlertCircle, Package, Clock, Search, Filter } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Input } from './ui/input';
import { useFaltantes } from '../hooks/useFaltantes';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './ui/select';

interface NotificacionFaltante {
  id: string;
  pedidoId: string;
  cliente: string;
  alergias: string[];
  productoFaltante: string;
  cantidadFaltante: number;
  cantidadSolicitada: number;
  causa: string;
  fechaReporte: string;
  horaReporte: string;
  reportadoPor: string;
  estado: 'Pendiente' | 'En Gestión' | 'Resuelto';
}

const mapCausa = {
  stock_agotado: "Stock agotado en bodega",
  producto_vencido: "Producto vencido o próximo a vencer",
  producto_danado: "Producto dañado o en mal estado",
  ubicacion_incorrecta: "Ubicación incorrecta en sistema",
  error_inventario: "Error en inventario registrado",
  otro: "Otra causa"
}

interface BandejaNotificacionesSACProps {
  onNavigate: (view: string, data?: any) => void;
}

export function BandejaNotificacionesSAC({ onNavigate }: BandejaNotificacionesSACProps) {
  const { faltantes, fetchFaltantes, isLoading } = useFaltantes();
  const [notificaciones, setNotificaciones] = useState<NotificacionFaltante[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<string>('todos');

  useEffect(() => {
    (async () => {
      await fetchFaltantes();
    })();
  }, []);

  useEffect(() => {
    // mapear `faltantes` a la forma local de notificación
    if (!faltantes) return;
      const mapped = (faltantes as any[]).map((f) => ({
        id: f.id,
        pedidoId: f.numero_pedido || f.pedido_id,
        cliente: f.cliente_nombre || "Cliente desconocido",
        alergias: f.cliente_alergias || [],
        productoFaltante: f.producto_nombre || "Producto",
        cantidadFaltante: f.cantidad_faltante,
        cantidadSolicitada: f.cantidad_solicitada,
        causa: mapCausa[f.causa as keyof typeof mapCausa] || f.causa || "",
        fechaReporte: f.created_at ? new Date(f.created_at).toLocaleDateString('es-CL') : '',
        horaReporte: f.created_at ? new Date(f.created_at).toLocaleTimeString('es-CL') : '',
        reportadoPor: f.reportado_por || f.reportadoPor || '-',
        estado: f.estado === 'resuelto' ? 'Resuelto' : f.estado === 'contactando_cliente' ? 'En Gestión' : 'Pendiente',
      }));
    setNotificaciones(mapped as NotificacionFaltante[]);
  }, [faltantes]);

  const notificacionesFiltradas = notificaciones.filter((notif) => {
    const matchBusqueda =
      notif.pedidoId.toLowerCase().includes(busqueda.toLowerCase()) ||
      notif.cliente.toLowerCase().includes(busqueda.toLowerCase()) ||
      notif.productoFaltante.toLowerCase().includes(busqueda.toLowerCase());
    const matchEstado = filtroEstado === 'todos' || notif.estado === filtroEstado;
    return matchBusqueda && matchEstado;
  });

  const contadorPorEstado = {
    pendiente: notificaciones.filter((n) => n.estado === 'Pendiente').length,
    enGestion: notificaciones.filter((n) => n.estado === 'En Gestión').length,
    resuelto: notificaciones.filter((n) => n.estado === 'Resuelto').length,
  };

  const handleGestionarFaltante = (notificacion: NotificacionFaltante) => {
    onNavigate('gestionar-faltante', { notificacionId: notificacion.id });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl text-gray-900 mb-2">Bandeja de Notificaciones - SAC</h1>
        <p className="text-gray-600">
          Gestión de faltantes y comunicación con clientes · Rol: Atención al Cliente
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Pendientes</p>
                <p className="text-2xl text-gray-900">{contadorPorEstado.pendiente}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center">
                <Bell className="w-5 h-5 text-red-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">En Gestión</p>
                <p className="text-2xl text-gray-900">{contadorPorEstado.enGestion}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                <Clock className="w-5 h-5 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Resueltos Hoy</p>
                <p className="text-2xl text-gray-900">{contadorPorEstado.resuelto}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
                <Package className="w-5 h-5 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Con Alergias</p>
                <p className="text-2xl text-gray-900">
                  {notificaciones.filter((n) => n.alergias.length > 0).length}
                </p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-orange-100 flex items-center justify-center">
                <AlertCircle className="w-5 h-5 text-orange-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filtros */}
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Buscar por pedido, cliente o producto..."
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
                <SelectItem value="En Gestión">En Gestión</SelectItem>
                <SelectItem value="Resuelto">Resuelto</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              onClick={() => {
                setBusqueda('');
                setFiltroEstado('todos');
              }}
            >
              Limpiar filtros
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Lista de notificaciones */}
      <div className="space-y-4">
        {notificacionesFiltradas.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <div className="w-16 h-16 bg-gray-100 rounded-full mx-auto mb-4 flex items-center justify-center">
                <Bell className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="text-gray-900 mb-2">No hay notificaciones</h3>
              <p className="text-gray-600">
                {busqueda || filtroEstado !== 'todos'
                  ? 'No se encontraron notificaciones con los filtros aplicados'
                  : 'Todas las notificaciones de faltantes aparecerán aquí'}
              </p>
            </CardContent>
          </Card>
        ) : (
          notificacionesFiltradas.map((notificacion) => (
            <Card
              key={notificacion.id}
              className={`hover:shadow-md transition-shadow ${
                notificacion.estado === 'Pendiente' ? 'border-l-4 border-l-red-500' : ''
              }`}
            >
              <CardContent className="p-6">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Info básica */}
                  <div className="lg:col-span-3">
                    <div className="flex items-start gap-3">
                      <div className="w-12 h-12 rounded-lg bg-orange-50 flex items-center justify-center shrink-0">
                        <AlertCircle className="w-6 h-6 text-orange-600" />
                      </div>
                      <div>
                        <p className="text-gray-900">{notificacion.pedidoId}</p>
                        <p className="text-sm text-gray-600">{notificacion.cliente}</p>
                      </div>
                    </div>
                  </div>

                  {/* Alergias */}
                  <div className="lg:col-span-2">
                    <p className="text-sm text-gray-600 mb-1">Restricciones</p>
                    {notificacion.alergias.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {notificacion.alergias.map((alergia) => (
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
                      <p className="text-sm text-gray-500">Sin restricciones</p>
                    )}
                  </div>

                  {/* Producto faltante */}
                  <div className="lg:col-span-3">
                    <p className="text-sm text-gray-600 mb-1">Producto Faltante</p>
                    <p className="text-gray-900">{notificacion.productoFaltante}</p>
                    <p className="text-sm text-gray-600 mt-1">
                      Cantidad: {notificacion.cantidadFaltante} de {notificacion.cantidadSolicitada} unidades
                    </p>
                    <p className="text-xs text-orange-600 mt-1">Causa: {notificacion.causa}</p>
                  </div>

                  {/* Fecha y reporte */}
                  <div className="lg:col-span-2">
                    <p className="text-sm text-gray-600 mb-1">Fecha del Reporte</p>
                    <p className="text-sm text-gray-900">
                      {notificacion.fechaReporte} a las {notificacion.horaReporte}
                    </p>
                  </div>

                  {/* Acciones */}
                  <div className="lg:col-span-2 flex items-center justify-end">
                    {notificacion.estado === 'Pendiente' && (
                      <Button
                        onClick={() => handleGestionarFaltante(notificacion)}
                        className="bg-blue-600 hover:bg-blue-700"
                      >
                        <Package className="w-4 h-4 mr-2" />
                        Gestionar
                      </Button>
                    )}
                    {notificacion.estado === 'En Gestión' && (
                      <Badge className="bg-blue-100 text-blue-800 border-blue-300">En Gestión</Badge>
                    )}
                    {notificacion.estado === 'Resuelto' && (
                      <Badge className="bg-green-100 text-green-800 border-green-300">Resuelto</Badge>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
