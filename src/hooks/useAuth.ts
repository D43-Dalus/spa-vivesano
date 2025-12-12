import { useState, useEffect, useContext, createContext, ReactNode, createElement, useMemo, useCallback } from "react";
import { createClient, Session, User } from "@supabase/supabase-js";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// Supabase client initialized once at module load.

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

export interface AuthState {
  user: User | null;
  session: Session | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  userRole: "logistica" | "sac" | "bodeguero" | null;
  nombreCompleto: string | null;
}

// Shared singleton state so multiple useAuth() callers don't re-run init logic
let sharedAuthState: AuthState | null = null;
const sharedSubscribers = new Set<(s: AuthState) => void>();
let initPromise: Promise<void> | null = null;
let sharedSubscriptionUnsubscribe: (() => void) | null = null;

const notifyShared = (s: AuthState) => {
  sharedAuthState = s;
  for (const cb of sharedSubscribers) cb(s);
};

const signInWithCredentialChecks = async (email: string, password: string) => {
  const normalizedEmail = email.trim().toLowerCase();

  try {
    const { data: existingUser, error: lookupError } = await supabase
      .from("usuarios")
      .select("id")
      .eq("email", normalizedEmail)
      .maybeSingle();

    if (lookupError) {
      console.error("[useAuth] Error verificando email:", lookupError);
      throw lookupError;
    }

    if (!existingUser) {
      const notFoundError = new Error("Credenciales inválidas. Intente nuevamente.");
      notFoundError.name = "AuthEmailNotFound";
      throw notFoundError;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });

    if (error) {
      const message = (error.message || "").toLowerCase();
      if (error.status === 400 || message.includes("invalid")) {
        const credentialError = new Error("Credenciales inválidas. Intente nuevamente.");
        credentialError.name = "AuthInvalidPassword";
        throw credentialError;
      }
      throw error;
    }

    return data;
  } catch (err) {
    console.error("[useAuth] Error en signIn:", err);
    throw err;
  }
};

// Move role lookup to module scope so provider or hook can reuse it
const getUserRole = async (email: string): Promise<{ role: "logistica" | "sac" | "bodeguero" | null; nombreCompleto: string | null } | null> => {
  try {
    console.debug("[useAuth] Buscando rol para email:", email);

    const { data, error } = await supabase
      .from("usuarios")
      .select("rol, nombre_completo")
      .eq("email", email)
      .maybeSingle();

    if (error) {
      console.error("[useAuth] Error consultando usuarios:", error);
      return null;
    }

    if (!data) {
      console.log("[useAuth] Usuario no encontrado en tabla");
      return null;
    }

    console.debug("[useAuth] Rol obtenido de DB:", data.rol);

    // Mapear los roles de la BD a los roles de la UI
    let mappedRole: "logistica" | "sac" | "bodeguero" | null = null;
    if (data.rol === "area_sac") mappedRole = "sac";
    else if (data.rol === "encargado_logistica") mappedRole = "logistica";
    else if (data.rol === "bodeguero") mappedRole = "bodeguero";

    return { role: mappedRole, nombreCompleto: data.nombre_completo || null };
  } catch (err) {
    console.error("[useAuth] Excepción obteniendo rol:", err);
    return null;
  }
};

// Shared initializer that ensures only one init runs across instances
const startSharedInit = async () => {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    try {
      console.log("[useAuth] (shared) Obteniendo sesión actual...");
      const {
        data: { session },
      } = await supabase.auth.getSession();

      let role: "logistica" | "sac" | "bodeguero" | null = null;
      let nombreCompleto: string | null = null;
      if (session?.user?.email) {
        const result = await getUserRole(session.user.email);
        if (result && typeof result === 'object') {
          role = result.role;
          nombreCompleto = result.nombreCompleto;
        }
      }

      const initial: AuthState = {
        user: session?.user ?? null,
        session,
        isAuthenticated: !!session,
        isLoading: false,
        userRole: role,
        nombreCompleto,
      };

      notifyShared(initial);

      const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
        console.debug("[useAuth] (shared) Auth state changed, evento:", _event);
        let role: "logistica" | "sac" | "bodeguero" | null = null;
        let nombreCompleto: string | null = null;
        if (session?.user?.email) {
          const result = await getUserRole(session.user.email);
          if (result && typeof result === 'object') {
            role = result.role;
            nombreCompleto = result.nombreCompleto;
          }
        }
        const next: AuthState = {
          user: session?.user ?? null,
          session,
          isAuthenticated: !!session,
          isLoading: false,
          userRole: role,
          nombreCompleto,
        };
        notifyShared(next);
      });

      sharedSubscriptionUnsubscribe = () => subscription.unsubscribe();
    } catch (error) {
      console.error("[useAuth] (shared) Error en initAuth:", error);
      const failed: AuthState = {
        user: null,
        session: null,
        isAuthenticated: false,
        isLoading: false,
        userRole: null,
        nombreCompleto: null,
      };
      notifyShared(failed);
    }
  })();
  return initPromise;
};

// React Context to allow using an AuthProvider
type AuthContextValue = AuthState & {
  signIn: (email: string, password: string) => Promise<any>;
  signOut: () => Promise<void>;
  signUp: (email: string, password: string, role: "logistica" | "sac" | "bodeguero") => Promise<any>;
  supabase: any;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(sharedAuthState ?? {
    user: null,
    session: null,
    isAuthenticated: false,
    isLoading: true,
    userRole: null,
    nombreCompleto: null,
  });

  useEffect(() => {
    sharedSubscribers.add(setState);
    startSharedInit();
    return () => {
      sharedSubscribers.delete(setState);
      if (sharedSubscribers.size === 0 && sharedSubscriptionUnsubscribe) {
        try {
          sharedSubscriptionUnsubscribe();
        } catch (e) {}
        sharedSubscriptionUnsubscribe = null;
        initPromise = null;
      }
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    return signInWithCredentialChecks(email, password);
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    // Reset shared state
    const cleared: AuthState = {
      user: null,
      session: null,
      isAuthenticated: false,
      isLoading: false,
      userRole: null,
      nombreCompleto: null,
    };
    notifyShared(cleared);
  }, []);

  const signUp = useCallback(async (email: string, password: string, role: "logistica" | "sac" | "bodeguero") => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { role } },
    });
    if (error) throw error;
    return data;
  }, []);

  const contextValue = useMemo(
    () => ({ ...state, signIn, signOut, signUp, supabase }),
    [state, signIn, signOut, signUp]
  );

  return createElement(AuthContext.Provider, { value: contextValue }, children);
}
export function useAuth() {
  // If an AuthProvider is used, prefer consuming the context
  const ctx = useContext(AuthContext);
  if (ctx) return ctx;

  // Otherwise fallback to shared singleton subscription behavior
  const [authState, setAuthState] = useState<AuthState>(
    sharedAuthState ?? {
      user: null,
      session: null,
      isAuthenticated: false,
      isLoading: true,
      userRole: null,
      nombreCompleto: null,
    }
  );

  useEffect(() => {
    sharedSubscribers.add(setAuthState);
    startSharedInit();
    return () => {
      sharedSubscribers.delete(setAuthState);
      if (sharedSubscribers.size === 0 && sharedSubscriptionUnsubscribe) {
        try {
          sharedSubscriptionUnsubscribe();
        } catch (e) {
          // ignore
        }
        sharedSubscriptionUnsubscribe = null;
        initPromise = null;
      }
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    return signInWithCredentialChecks(email, password);
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error("[useAuth] Error al cerrar sesión:", error);
      throw error;
    }
    // Resetear el estado compartido para todos los subscribers
    notifyShared({
      user: null,
      session: null,
      isAuthenticated: false,
      isLoading: false,
      userRole: null,
      nombreCompleto: null,
    });
  }, []);

  const signUp = useCallback(async (
    email: string,
    password: string,
    role: "logistica" | "sac" | "bodeguero"
  ) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          role,
        },
      },
    });

    if (error) throw error;
    return data;
  }, []);

  return useMemo(() => ({
    ...authState,
    signIn,
    signOut,
    signUp,
    supabase,
  }), [authState, signIn, signOut, signUp]);
}
