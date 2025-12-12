import { useState, useEffect } from "react";
import { Login } from "./components/Login";
import { NavigationSidebar } from "./components/NavigationSidebar";
import { NuevoPedido } from "./components/NuevoPedido";
import { DetallePedido } from "./components/DetallePedido";
import { Clientes } from "./components/Clientes";
import { PreparacionPedidos } from "./components/PreparacionPedidos";
import { PedidoAsignado } from "./components/PedidoAsignado";
import { HojaPreparacion } from "./components/HojaPreparacion";
import { TrazabilidadPedido } from "./components/TrazabilidadPedido";
import { BandejaNotificacionesSAC } from "./components/BandejaNotificacionesSAC";
import { GestionarFaltante } from "./components/GestionarFaltante";
import { Inventario } from "./components/Inventario";
import { Toaster } from "./components/ui/sonner";
import { toast } from "sonner";
import { Spinner } from "./components/ui/spinner";
import { useAuth, AuthProvider } from "./hooks/useAuth";
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
} from "./components/ui/empty"


export default function App() {
  const { isAuthenticated, isLoading, userRole, signIn, user } = useAuth();
  const [currentView, setCurrentView] = useState("preparacion-pedidos");
  const [viewData, setViewData] = useState<any>(null);

  const handleLogin = async (email: string, password: string) => {
    try {
      await signIn(email, password);
      toast.success("¡Bienvenido! Has iniciado sesión exitosamente.", {
        duration: 3000,
      });
    } catch (error: any) {
      toast.error(error.message || "Error al iniciar sesión");
      throw error;
    }
  };

  const handleNavigate = (view: string, pedidoIdOrData?: string | any) => {
    setCurrentView(view);
    // Si es string, asumimos que es un pedidoId
    if (typeof pedidoIdOrData === "string") {
      setViewData({ pedidoId: pedidoIdOrData });
    } else {
      setViewData(pedidoIdOrData);
    }
  };

  // Reset view when the authenticated user changes (prevents previous user's screen lingering)
  useEffect(() => {
    // When user signs out or a different user signs in, clear view data and set sensible default
    setViewData(null);
    if (!user) {
      setCurrentView("preparacion-pedidos");
      return;
    }
    // If SAC role, default to bandeja; otherwise logistics default
    if (userRole === "sac") {
      setCurrentView("bandeja-sac");
    } else {
      setCurrentView("preparacion-pedidos");
    }
  }, [user?.id, userRole]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
            <Empty className="w-full">
      <EmptyHeader>
          <Spinner className="size-10 text-green-600 opacity-60" />
        <EmptyTitle className="text-green-600 opacity-60">Cargando</EmptyTitle>
      </EmptyHeader>
    </Empty>

      </div>
    );
  }

  if (!isAuthenticated) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <AuthProvider>
      <div className="min-h-screen bg-gray-50">
        <NavigationSidebar
          currentView={currentView}
          onNavigate={handleNavigate}
          userRole={userRole}
        />

        <div className="ml-64 p-8">
          {currentView === "preparacion-pedidos" && (
            <PreparacionPedidos onNavigate={handleNavigate} />
          )}
        {currentView === "pedidos" && (
          <NuevoPedido onNavigate={handleNavigate} />
        )}
        {currentView === "detalle-pedido" && (
          <DetallePedido
            pedidoId={viewData?.pedidoId}
            onNavigate={handleNavigate}
          />
        )}
        {currentView === "clientes" && <Clientes onNavigate={handleNavigate} />}
        {currentView === "inventario" && <Inventario />}
        {currentView === "pedido-asignado" && (
          <PedidoAsignado
            pedidoId={viewData?.pedidoId}
            onNavigate={handleNavigate}
          />
        )}
        {currentView === "hoja-preparacion" && (
          <HojaPreparacion
            pedidoId={viewData?.pedidoId}
            onNavigate={handleNavigate}
          />
        )}
        {currentView === "trazabilidad-pedido" && (
          <TrazabilidadPedido
            pedidoId={viewData?.pedidoId}
            onNavigate={handleNavigate}
          />
        )}
        {currentView === "bandeja-sac" && (
          <BandejaNotificacionesSAC onNavigate={handleNavigate} />
        )}
        {currentView === "gestionar-faltante" && (
          <GestionarFaltante
            notificacionId={viewData?.notificacionId}
            onNavigate={handleNavigate}
          />
        )}
      </div>
        <Toaster position="top-right" richColors />
      </div>
    </AuthProvider>
  );
}
