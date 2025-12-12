import {
  Home,
  ShoppingCart,
  Package,
  Users,
  ShoppingBag,
  ClipboardCheck,
  BarChart3,
  Truck,
  Bell,
  BookMarked,
  LogOut,
} from "lucide-react";
import { cn } from "./ui/utils";
import { useAuth } from "../hooks/useAuth";
import { toast } from "sonner";
import { Button } from "./ui/button";
import Logo from "@/assets/logo.svg";

interface NavigationSidebarProps {
  currentView: string;
  onNavigate: (view: string) => void;
  userRole?: "logistica" | "sac" | "bodeguero" | null;
}

export function NavigationSidebar({ currentView, onNavigate, userRole = null, }: NavigationSidebarProps) {
  const { signOut, user, nombreCompleto } = useAuth();

  const handleSignOut = async () => {
    try {
      await signOut();
      toast.success("Sesión cerrada exitosamente");
    } catch (error) {
      toast.error("Error al cerrar sesión");
    }
  };

  // Menús según rol
  const menuLogistica = [
    { id: "preparacion-pedidos", label: "Pedidos", icon: Truck },
    { id: "inventario", label: "Inventario", icon: Package },
    { id: "clientes", label: "Clientes", icon: Users },
  ];

  const menuSAC = [
    { id: "bandeja-sac", label: "SAC - Faltantes", icon: Bell },
    { id: "inventario", label: "Inventario", icon: Package },
    { id: "clientes", label: "Clientes", icon: Users },
  ];

  const menuBodeguero = [
    { id: "preparacion-pedidos", label: "Mis Pedidos", icon: Truck },
  ];
  let menuItems: { id: string; label: string; icon: any }[] = [];
  if (userRole === "logistica") menuItems = menuLogistica;
  else if (userRole === "sac") menuItems = menuSAC;
  else if (userRole === "bodeguero") menuItems = menuBodeguero;

  return (
    <div className="w-64 bg-white border-r border-gray-200 h-screen fixed left-0 top-0 flex flex-col">
      {/* Logo (ocupa el espacio que antes tenía logo + texto) */}
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center justify-center">
          <div className="w-full flex items-center justify-center">
            <img
              src={Logo}
              alt="Logo"
              className="w-36 h-auto max-w-full object-contain"
            />
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-1">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;

          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all",
                isActive
                  ? "bg-green-50 text-green-700"
                  : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
              )}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* User Info */}
      <div className="p-4 border-t border-gray-200">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center">
            <span className="text-gray-600">
              {user?.email?.substring(0, 2).toUpperCase() || "U"}
            </span>
          </div>
          <div className="flex-1">
            <p className="text-sm text-gray-900">
              {nombreCompleto || user?.email?.split("@")[0] || "Usuario"}
            </p>
            <p className="text-xs text-gray-500">
              {userRole === null
                ? "No autenticado"
                : userRole === "sac"
                ? "Área SAC"
                : userRole === "bodeguero"
                ? "Bodeguero"
                : "Enc. Logística"}
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleSignOut}
          className="w-full flex items-center justify-center gap-2 text-gray-600 hover:text-red-600 hover:border-red-300"
        >
          <LogOut className="w-4 h-4" />
          Cerrar Sesión
        </Button>
      </div>
    </div>
  );
}
