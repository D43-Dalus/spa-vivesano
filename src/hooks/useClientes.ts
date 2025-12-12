import { useState, useEffect } from "react";
import { useAuth } from "./useAuth";

// Helper: capitalizar la primera letra de cada palabra
export function capitalizeWords(input: string) {
  if (!input) return input;
  return input
    .toString()
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

// Helper: validar RUT chileno (formato y dígito verificador)
export function validateRut(rut: string) {
  if (!rut || typeof rut !== "string") return false;
  // Normalizar: eliminar puntos, guiones y espacios
  const clean = rut.replace(/[^0-9kK]/g, "").toUpperCase();
  if (clean.length < 2) return false;
  const body = clean.slice(0, -1);
  const dv = clean.slice(-1);

  let sum = 0;
  let multiplier = 2;
  for (let i = body.length - 1; i >= 0; i--) {
    sum += parseInt(body.charAt(i), 10) * multiplier;
    multiplier = multiplier === 7 ? 2 : multiplier + 1;
  }
  const mod = 11 - (sum % 11);
  let dvExpected = "";
  if (mod === 11) dvExpected = "0";
  else if (mod === 10) dvExpected = "K";
  else dvExpected = String(mod);

  return dv.toUpperCase() === dvExpected;
}

// Helper: formato de teléfono para mostrar en front (+56 9 8493 8594)
export function formatPhoneDisplay(raw: string) {
  if (!raw) return "";
  // eliminar todo lo que no sea dígito
  const digits = raw.replace(/[^0-9]/g, "");
  // si comienza con 56 o 569, normalizar
  let core = digits;
  if (core.startsWith("56") && core.length > 8) core = core.slice(2);
  if (core.startsWith("569") && core.length > 8) core = core.slice(1); // keep leading 9
  // ahora core debería comenzar con 9 y tener 8 dígitos
  if (core.length === 8) {
    return `+56 9 ${core.slice(0,4)} ${core.slice(4)}`;
  }
  // si tiene 9 dígitos (ej: 9xxxxxxxx), tomar últimos 8
  if (core.length === 9 && core.startsWith("9")) {
    const body = core.slice(1);
    return `+56 9 ${body.slice(0,4)} ${body.slice(4)}`;
  }
  // fallback: formatear parcialmente
  return raw;
}

// Helper: formato para almacenar en DB (+56984938593)
export function formatPhoneStorage(raw: string) {
  if (!raw) return "";
  const digits = raw.replace(/[^0-9]/g, "");
  // si comienza con 56 y luego 9, asegurar +569...
  if (digits.startsWith("56") && digits.length >= 10) {
    return `+${digits}`;
  }
  if (digits.length === 9 && digits.startsWith("9")) {
    return `+56${digits}`;
  }
  if (digits.length === 8) {
    return `+569${digits}`;
  }
  // fallback: return with + if possible
  return digits.startsWith("+") ? digits : `+${digits}`;
}

export interface Cliente {
  id: string;
  nombre: string;
  apellido: string;
  rut: string;
  email: string;
  telefono: string;
  direccion_principal: string;
  alergias: string[];
  created_at?: string;
}

export function useClientes() {
  const { supabase } = useAuth();
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchClientes = async () => {
    try {
      setIsLoading(true);
      console.debug("[useClientes] Fetching clientes from Supabase...");
      const { data, error } = await supabase
        .from("clientes")
        .select("*")
        .order("nombre", { ascending: true });

      if (error) {
        console.error("[useClientes] Error fetching clientes:", error);
        throw error;
      }
      console.debug(
        "[useClientes] Clientes fetched:",
        data?.length || 0,
        "records"
      );
      // Normalizar alergias para evitar null
      const normalized = (data || []).map((c: any) => ({
        ...c,
        alergias: c.alergias || [],
      }));
      setClientes(normalized);
    } catch (err: any) {
      console.error("[useClientes] Exception:", err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const buscarClientes = async (searchTerm: string) => {
    try {
      console.debug("[useClientes] Searching clientes:", searchTerm);
      const { data, error } = await supabase
        .from("clientes")
        .select("*")
        .or(`nombre.ilike.%${searchTerm}%,apellido.ilike.%${searchTerm}%`)
        .order("nombre", { ascending: true });

      if (error) {
        console.error("[useClientes] Search error:", error);
        throw error;
      }
      console.debug(
        "[useClientes] Search results:",
        data?.length || 0,
        "records"
      );
      const normalized = (data || []).map((c: any) => ({
        ...c,
        alergias: c.alergias || [],
      }));
      return normalized;
    } catch (err: any) {
      console.error("[useClientes] Search exception:", err);
      setError(err.message);
      return [];
    }
  };

  const crearCliente = async (cliente: Omit<Cliente, "id" | "created_at">) => {
    try {
      // Normalizar y validar antes de insertar
      const clienteToInsert = {
        ...cliente,
        nombre: capitalizeWords(cliente.nombre as string),
        apellido: capitalizeWords(cliente.apellido as string),
        alergias: cliente.alergias || [],
      };

      // Validar RUT si viene
      if (clienteToInsert.rut && !validateRut(clienteToInsert.rut)) {
        throw new Error("RUT inválido");
      }

      const { data, error } = await supabase
        .from("clientes")
        .insert([clienteToInsert])
        .select()
        .single();

      if (error) throw error;
      const normalized = { ...data, alergias: data?.alergias || [] };
      await fetchClientes();
      return normalized;
    } catch (err: any) {
      setError(err.message);
      throw err;
    }
  };

  const actualizarCliente = async (
    clienteId: string,
    datos: Partial<Omit<Cliente, "id" | "created_at">>
  ) => {
    try {
      // Normalizar campos
      const datosToUpdate: any = {
        ...datos,
      };
      if (datosToUpdate.nombre) {
        datosToUpdate.nombre = capitalizeWords(datosToUpdate.nombre);
      }
      if (datosToUpdate.apellido) {
        datosToUpdate.apellido = capitalizeWords(datosToUpdate.apellido);
      }
      if (datosToUpdate.alergias === undefined) {
        datosToUpdate.alergias = [];
      }

      if (datosToUpdate.rut && !validateRut(datosToUpdate.rut)) {
        throw new Error("RUT inválido");
      }

      const { data, error } = await supabase
        .from("clientes")
        .update(datosToUpdate)
        .eq("id", clienteId)
        .select()
        .single();

      if (error) throw error;
      await fetchClientes();
      return { ...data, alergias: data?.alergias || [] };
    } catch (err: any) {
      setError(err.message);
      throw err;
    }
  };

  useEffect(() => {
    if (supabase) {
      fetchClientes();
    }
  }, [supabase]);

  return {
    clientes,
    isLoading,
    error,
    fetchClientes,
    buscarClientes,
    crearCliente,
    actualizarCliente,
    formatPhoneDisplay,
    formatPhoneStorage,
  };
}
