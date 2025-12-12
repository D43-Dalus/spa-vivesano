import { ArrowLeft, CheckCircle2, Clock, User, AlertCircle, Package, ClipboardCheck, Truck } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';

interface EventoTrazabilidad {
  id: string;
  estado: string;
  descripcion: string;
  fecha: string;
  hora: string;
  usuario: string;
  rol: string;
  detalles?: string[];
  tipo: 'completado' | 'faltante' | 'proceso';
}

interface TrazabilidadPedidoProps {
  pedidoId: string;
  onNavigate: (view: string, data?: any) => void;
}

const eventosMock: EventoTrazabilidad[] = [
  {
    id: '1',
    estado: 'Recibido',
    descripcion: 'Pedido registrado en el sistema',
    fecha: '27 Oct 2025',
    hora: '10:30 AM',
    usuario: 'Sistema',
    rol: 'Automático',
    detalles: ['Cliente: Laura Sánchez', 'Productos: 3 ítems'],
    tipo: 'completado',
  },
  {
    id: '2',
    estado: 'Asignado',
    descripcion: 'Pedido asignado a colaborador de bodega',
    fecha: '27 Oct 2025',
    hora: '11:15 AM',
    usuario: 'Juan Díaz',
    rol: 'Encargado de Logística',
    detalles: ['Asignado a: Pedro Martínez', 'Tiempo transcurrido: 45 minutos'],
    tipo: 'completado',
  },
  {
    id: '3',
    estado: 'En Preparación',
    descripcion: 'Inicio de recolección de productos',
    fecha: '27 Oct 2025',
    hora: '11:30 AM',
    usuario: 'Pedro Martínez',
    rol: 'Colaborador de Bodega',
    detalles: ['Hoja de preparación activada', 'Productos a recolectar: 3'],
    tipo: 'proceso',
  },
  {
    id: '4',
    estado: 'Preparación Finalizada',
    descripcion: 'Recolección de productos completada',
    fecha: '27 Oct 2025',
    hora: '2:30 PM',
    usuario: 'Pedro Martínez',
    rol: 'Colaborador de Bodega',
    detalles: [
      'Productos recolectados: 3/3',
      'Lotes registrados: LOT-2025-045, LOT-2025-038, LOT-2025-052',
      'Tiempo de preparación: 3 horas',
    ],
    tipo: 'completado',
  },
  {
    id: '5',
    estado: 'Control de Calidad',
    descripcion: 'Verificación de calidad completada',
    fecha: '27 Oct 2025',
    hora: '3:15 PM',
    usuario: 'Carmen López',
    rol: 'Colaborador de Calidad',
    detalles: [
      'Checklist general: Aprobado',
      'Productos inspeccionados: 3/3',
      'Alergias verificadas: Sin riesgo',
      'Estado: Aprobado',
    ],
    tipo: 'completado',
  },
  {
    id: '6',
    estado: 'Listo para Entrega',
    descripcion: 'Pedido empaquetado y listo',
    fecha: '27 Oct 2025',
    hora: '3:45 PM',
    usuario: 'Carmen López',
    rol: 'Colaborador de Calidad',
    detalles: ['Empaque final completado', 'Etiqueta de entrega generada', 'En espera de retiro'],
    tipo: 'completado',
  },
];

const pedidoMock = {
  id: 'PED-1004',
  cliente: 'Laura Sánchez',
  alergias: ['Gluten', 'Lactosa'],
  fechaCompromiso: '28 Oct 2025, 3:00 PM',
  estado: 'Listo para Entrega',
  productos: [
    { nombre: 'Arroz Integral', cantidad: 3, lote: 'LOT-2025-045' },
    { nombre: 'Quinoa Orgánica', cantidad: 2, lote: 'LOT-2025-038' },
    { nombre: 'Aceite de Coco', cantidad: 1, lote: 'LOT-2025-052' },
  ],
};

export function TrazabilidadPedido({ pedidoId, onNavigate }: TrazabilidadPedidoProps) {
  const getIconForEstado = (estado: string) => {
    switch (estado) {
      case 'Recibido':
        return Clock;
      case 'Asignado':
        return User;
      case 'En Preparación':
        return Package;
      case 'Preparación Finalizada':
        return CheckCircle2;
      case 'Control de Calidad':
        return ClipboardCheck;
      case 'Listo para Entrega':
        return Truck;
      default:
        return CheckCircle2;
    }
  };

  const getColorForTipo = (tipo: EventoTrazabilidad['tipo']) => {
    switch (tipo) {
      case 'completado':
        return {
          bg: 'bg-green-100',
          border: 'border-green-300',
          text: 'text-green-800',
          icon: 'text-green-600',
          line: 'bg-green-300',
        };
      case 'faltante':
        return {
          bg: 'bg-orange-100',
          border: 'border-orange-300',
          text: 'text-orange-800',
          icon: 'text-orange-600',
          line: 'bg-orange-300',
        };
      case 'proceso':
        return {
          bg: 'bg-blue-100',
          border: 'border-blue-300',
          text: 'text-blue-800',
          icon: 'text-blue-600',
          line: 'bg-blue-300',
        };
    }
  };

  return (
    <div className="max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={() => onNavigate('preparacion-pedidos')}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Volver
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl text-gray-900 mb-1">Trazabilidad Completa - {pedidoMock.id}</h1>
          <p className="text-gray-600">
            Cliente: {pedidoMock.cliente} · Estado: {pedidoMock.estado}
          </p>
        </div>
        <Badge className="bg-green-100 text-green-800 border-green-300">
          {pedidoMock.estado}
        </Badge>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Columna principal - Línea de tiempo */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="w-5 h-5" />
                Línea de Tiempo del Pedido
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {eventosMock.map((evento, index) => {
                  const Icon = getIconForEstado(evento.estado);
                  const colors = getColorForTipo(evento.tipo);
                  const isLast = index === eventosMock.length - 1;

                  return (
                    <div key={evento.id} className="flex gap-4">
                      {/* Icono y línea vertical */}
                      <div className="flex flex-col items-center">
                        <div
                          className={`w-12 h-12 rounded-full ${colors.bg} border-2 ${colors.border} flex items-center justify-center shrink-0 z-10`}
                        >
                          <Icon className={`w-6 h-6 ${colors.icon}`} />
                        </div>
                        {!isLast && <div className={`w-0.5 h-full ${colors.line} mt-2`} />}
                      </div>

                      {/* Contenido del evento */}
                      <div className="flex-1 pb-8">
                        <div
                          className={`p-4 rounded-lg border ${colors.border} ${colors.bg} ${
                            evento.tipo === 'completado' ? 'bg-opacity-50' : ''
                          }`}
                        >
                          {/* Header del evento */}
                          <div className="flex items-start justify-between mb-2">
                            <div>
                              <h3 className={`${colors.text} mb-1`}>{evento.estado}</h3>
                              <p className="text-sm text-gray-700">{evento.descripcion}</p>
                            </div>
                            <div className="text-right text-xs text-gray-600">
                              <p>{evento.fecha}</p>
                              <p>{evento.hora}</p>
                            </div>
                          </div>

                          {/* Usuario y rol */}
                          <div className="flex items-center gap-2 mb-3">
                            <div className="w-6 h-6 rounded-full bg-white flex items-center justify-center">
                              <User className="w-4 h-4 text-gray-600" />
                            </div>
                            <p className="text-sm text-gray-700">
                              <span className="font-medium">{evento.usuario}</span> · {evento.rol}
                            </p>
                          </div>

                          {/* Detalles */}
                          {evento.detalles && evento.detalles.length > 0 && (
                            <div className="bg-white bg-opacity-70 rounded p-3 space-y-1">
                              {evento.detalles.map((detalle, idx) => (
                                <p key={idx} className="text-xs text-gray-700">
                                  • {detalle}
                                </p>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Columna lateral - Resumen */}
        <div className="space-y-6">
          {/* Resumen del pedido */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Resumen del Pedido</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm text-gray-600">Cliente</p>
                <p className="text-gray-900">{pedidoMock.cliente}</p>
              </div>

              {pedidoMock.alergias.length > 0 && (
                <div>
                  <p className="text-sm text-gray-600 mb-1">Alergias</p>
                  <div className="flex flex-wrap gap-1">
                    {pedidoMock.alergias.map((alergia) => (
                      <Badge
                        key={alergia}
                        variant="outline"
                        className="border-red-300 text-red-700 bg-red-50"
                      >
                        {alergia}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p className="text-sm text-gray-600">Fecha Compromiso</p>
                <p className="text-gray-900">{pedidoMock.fechaCompromiso}</p>
              </div>

              <div>
                <p className="text-sm text-gray-600">Estado Actual</p>
                <Badge className="bg-green-100 text-green-800 border-green-300 mt-1">
                  {pedidoMock.estado}
                </Badge>
              </div>
            </CardContent>
          </Card>

          {/* Productos */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Productos</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {pedidoMock.productos.map((producto, idx) => (
                  <div key={idx} className="p-3 bg-gray-50 rounded-lg">
                    <p className="text-sm text-gray-900">{producto.nombre}</p>
                    <div className="flex justify-between text-xs text-gray-600 mt-1">
                      <span>Cantidad: {producto.cantidad}</span>
                      <span>Lote: {producto.lote}</span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Estadísticas de tiempo */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Tiempos de Proceso</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between items-center p-2 bg-blue-50 rounded">
                <span className="text-sm text-gray-600">Asignación</span>
                <span className="text-sm text-gray-900">45 min</span>
              </div>
              <div className="flex justify-between items-center p-2 bg-purple-50 rounded">
                <span className="text-sm text-gray-600">Preparación</span>
                <span className="text-sm text-gray-900">3 horas</span>
              </div>
              <div className="flex justify-between items-center p-2 bg-green-50 rounded">
                <span className="text-sm text-gray-600">Control Calidad</span>
                <span className="text-sm text-gray-900">45 min</span>
              </div>
              <div className="flex justify-between items-center p-2 bg-gray-100 rounded border-t-2 border-gray-300">
                <span className="text-sm text-gray-900 font-medium">Tiempo Total</span>
                <span className="text-sm text-gray-900 font-medium">5h 15min</span>
              </div>
            </CardContent>
          </Card>

          {/* Información adicional */}
          <Card className="border-l-4 border-l-green-600">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm text-gray-900 mb-1">Pedido Completado</p>
                  <p className="text-xs text-gray-600">
                    El pedido ha pasado por todas las etapas de verificación y está listo para ser entregado al cliente.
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
