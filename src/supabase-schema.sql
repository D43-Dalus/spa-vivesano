CREATE TABLE usuarios (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    nombre_completo VARCHAR(255) NOT NULL,
    rol VARCHAR(50) NOT NULL CHECK (rol IN ('encargado_logistica', 'area_sac', 'admin')),
    activo BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_usuarios_email ON usuarios(email);
CREATE INDEX idx_usuarios_rol ON usuarios(rol);

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_usuarios_updated_at
    BEFORE UPDATE ON usuarios
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TABLE clientes (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    nombre VARCHAR(255) NOT NULL,
    apellido VARCHAR(255) NOT NULL,
    rut VARCHAR(20) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    telefono VARCHAR(50) NOT NULL,
    direccion_principal TEXT,
    alergias TEXT[] DEFAULT '{}'::text[],
    activo BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_clientes_rut ON clientes(rut);
CREATE INDEX idx_clientes_email ON clientes(email);
CREATE INDEX idx_clientes_nombre ON clientes(nombre, apellido);

CREATE TRIGGER update_clientes_updated_at
    BEFORE UPDATE ON clientes
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TABLE productos (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    nombre VARCHAR(255) NOT NULL,
    precio INTEGER NOT NULL,
    tipo_producto VARCHAR(50) NOT NULL CHECK (tipo_producto IN ('snack', 'harina', 'bebidas', 'suplementos', 'alimentos_preparados')),
    tipo_alergia TEXT[] DEFAULT '{}'::text[],
    stock INTEGER NOT NULL DEFAULT 0,
    stock_minimo INTEGER DEFAULT 10,
    condicion_almacenamiento VARCHAR(20) NOT NULL CHECK (condicion_almacenamiento IN ('seco', 'refrigerado', 'congelado')),
    activo BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_productos_nombre ON productos(nombre);
CREATE INDEX idx_productos_tipo ON productos(tipo_producto);
CREATE INDEX idx_productos_condicion ON productos(condicion_almacenamiento);
CREATE INDEX idx_productos_stock_bajo ON productos(stock) WHERE stock <= stock_minimo;

CREATE TRIGGER update_productos_updated_at
    BEFORE UPDATE ON productos
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TABLE pedidos (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    numero_pedido VARCHAR(50) UNIQUE NOT NULL, 
    cliente_id UUID NOT NULL REFERENCES clientes(id),
    usuario_asignado_id UUID REFERENCES usuarios(id),
    
    tipo_entrega VARCHAR(20) NOT NULL CHECK (tipo_entrega IN ('retiro', 'entrega')),
    direccion_entrega TEXT NOT NULL,
    fecha_compromiso DATE NOT NULL,
    
    estado VARCHAR(50) NOT NULL CHECK (estado IN (
        'recepcionado',
        'asignado',
        'en_preparacion',
        'espera_decision_cliente',
        'listo_entrega',
        'listo_retiro',
        'completado',
        'cancelado'
    )),
    prioridad VARCHAR(20) DEFAULT 'media' CHECK (prioridad IN ('alta', 'media', 'baja')),
    
    notas TEXT,
    motivo_cancelacion TEXT,
    
    necesita_gel_refrigerante BOOLEAN DEFAULT false,
    necesita_bolsa_frio BOOLEAN DEFAULT false,
    necesita_bolsa_calor BOOLEAN DEFAULT false,
    
    total INTEGER NOT NULL DEFAULT 0, 
    

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    completado_at TIMESTAMP WITH TIME ZONE,
    cancelado_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_pedidos_cliente ON pedidos(cliente_id);
CREATE INDEX idx_pedidos_usuario ON pedidos(usuario_asignado_id);
CREATE INDEX idx_pedidos_estado ON pedidos(estado);
CREATE INDEX idx_pedidos_fecha ON pedidos(fecha_compromiso);
CREATE INDEX idx_pedidos_numero ON pedidos(numero_pedido);

CREATE TRIGGER update_pedidos_updated_at
    BEFORE UPDATE ON pedidos
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- RLS: permitir que bodegueros sólo lean pedidos que les han sido asignados (estado_asignacion = 'activa')
-- Esto evita que clientes o roles de bodeguero vean todos los pedidos si hay un bug cliente-side.
CREATE POLICY "Bodegueros solo leen pedidos asignados" ON public.pedidos
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.pedido_asignaciones pa
            WHERE pa.pedido_id = public.pedidos.id
                AND pa.usuario_id = auth.uid()
                AND pa.estado_asignacion = 'activa'
        )
    );

-- Permitir a encargados/admins leer todo (mejor explícito para evitar bloqueos)
CREATE POLICY "Encargados y admin leen pedidos" ON public.pedidos
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.usuarios u
            WHERE u.id = auth.uid()
                AND u.rol IN ('encargado_logistica','admin')
        )
    );

-- Políticas para la tabla pedido_asignaciones
-- Sólo usuarios con rol de encargado_logistica o admin pueden INSERTAR asignaciones
CREATE POLICY "Crear asignacion por encargados o admin" ON public.pedido_asignaciones
    FOR INSERT
    USING (
        EXISTS (
            SELECT 1 FROM public.usuarios u
            WHERE u.id = auth.uid()
                AND u.rol IN ('encargado_logistica','admin')
        )
    );

-- Lectura de asignaciones: encargados/admins pueden leer todo; un usuario puede leer sus propias asignaciones
CREATE POLICY "Leer asignaciones propias o por encargados" ON public.pedido_asignaciones
    FOR SELECT
    USING (
        (EXISTS (
            SELECT 1 FROM public.usuarios u
            WHERE u.id = auth.uid()
                AND u.rol IN ('encargado_logistica','admin')
        ))
        OR (usuario_id = auth.uid())
    );

-- Actualizar/cancelar asignaciones: sólo encargados/admins
CREATE POLICY "Modificar asignaciones por encargados o admin" ON public.pedido_asignaciones
    FOR UPDATE, DELETE
    USING (
        EXISTS (
            SELECT 1 FROM public.usuarios u
            WHERE u.id = auth.uid()
                AND u.rol IN ('encargado_logistica','admin')
        )
    );

-- Comentario: aplica estas políticas en tu instancia Supabase (p. ej. SQL editor).
-- Revisa cuidadosamente con usuarios de prueba antes de habilitar en producción.

CREATE TABLE pedido_items (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    pedido_id UUID NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
    producto_id UUID NOT NULL REFERENCES productos(id),
    cantidad INTEGER NOT NULL CHECK (cantidad > 0),
    precio_unitario INTEGER NOT NULL, 
    subtotal INTEGER NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_pedido_items_pedido ON pedido_items(pedido_id);
CREATE INDEX idx_pedido_items_producto ON pedido_items(producto_id);

CREATE TABLE pedido_historial_estados (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    pedido_id UUID NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
    estado_anterior VARCHAR(50),
    estado_nuevo VARCHAR(50) NOT NULL,
    usuario_id UUID REFERENCES usuarios(id),
    notas TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_historial_pedido ON pedido_historial_estados(pedido_id);
CREATE INDEX idx_historial_fecha ON pedido_historial_estados(created_at);

CREATE TABLE reservas (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    cliente_id UUID NOT NULL REFERENCES clientes(id),
    producto_id UUID NOT NULL REFERENCES productos(id),
    cantidad INTEGER NOT NULL,
    estado VARCHAR(20) DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'notificado', 'completado', 'cancelado')),
    notificado_en TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE public.pedido_asignaciones (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  pedido_id uuid NOT NULL,
  usuario_id uuid NOT NULL,
  estado_asignacion varchar NOT NULL CHECK (
    estado_asignacion IN ('activa', 'finalizada', 'cancelada')
  ),
  asignado_at timestamptz NOT NULL DEFAULT now(),
  finalizada_at timestamptz,
  notas text,
  CONSTRAINT pedido_asignaciones_pkey PRIMARY KEY (id),
  CONSTRAINT pedido_asignaciones_pedido_id_fkey
    FOREIGN KEY (pedido_id) REFERENCES public.pedidos(id),
  CONSTRAINT pedido_asignaciones_usuario_id_fkey
    FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id)
);


CREATE UNIQUE INDEX idx_pedido_asignaciones_pedido_activa
ON public.pedido_asignaciones (pedido_id)
WHERE estado_asignacion = 'activa';


CREATE INDEX idx_reservas_cliente ON reservas(cliente_id);
CREATE INDEX idx_reservas_producto ON reservas(producto_id);
CREATE INDEX idx_reservas_estado ON reservas(estado);

CREATE TRIGGER update_reservas_updated_at
    BEFORE UPDATE ON reservas
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TABLE movimientos_inventario (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    producto_id UUID NOT NULL REFERENCES productos(id),
    tipo_movimiento VARCHAR(20) NOT NULL CHECK (tipo_movimiento IN ('entrada', 'salida', 'ajuste')),
    cantidad INTEGER NOT NULL,
    stock_anterior INTEGER NOT NULL,
    stock_nuevo INTEGER NOT NULL,
    motivo VARCHAR(100) NOT NULL,
    referencia_id UUID,
    usuario_id UUID REFERENCES usuarios(id),
    notas TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_movimientos_producto ON movimientos_inventario(producto_id);
CREATE INDEX idx_movimientos_fecha ON movimientos_inventario(created_at);
CREATE INDEX idx_movimientos_tipo ON movimientos_inventario(tipo_movimiento);

CREATE TABLE faltantes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id uuid NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  producto_id uuid NOT NULL REFERENCES productos(id),
  cantidad_solicitada integer NOT NULL,
  cantidad_faltante integer NOT NULL,
  causa text NOT NULL,
  estado text NOT NULL DEFAULT 'pendiente'
    CHECK (estado IN ('pendiente','contactando_cliente','esperando_decision','resuelto')),
  decision_cliente text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE materiales_preparacion (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    nombre VARCHAR(255) NOT NULL,
    tipo VARCHAR(50) NOT NULL CHECK (tipo IN ('refrigerante', 'bolsa_frio', 'bolsa_calor')),
    stock INTEGER NOT NULL DEFAULT 0,
    stock_minimo INTEGER DEFAULT 5,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TRIGGER update_materiales_updated_at
    BEFORE UPDATE ON materiales_preparacion
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE OR REPLACE FUNCTION registrar_cambio_estado_pedido()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.estado IS DISTINCT FROM NEW.estado THEN
        INSERT INTO pedido_historial_estados (pedido_id, estado_anterior, estado_nuevo)
        VALUES (NEW.id, OLD.estado, NEW.estado);
        
        IF NEW.estado = 'completado' THEN
            NEW.completado_at = NOW();
        ELSIF NEW.estado = 'cancelado' THEN
            NEW.cancelado_at = NOW();
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_registrar_cambio_estado
    BEFORE UPDATE ON pedidos
    FOR EACH ROW
    EXECUTE FUNCTION registrar_cambio_estado_pedido();

CREATE OR REPLACE FUNCTION descontar_stock_pedido()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE productos 
    SET stock = stock - NEW.cantidad
    WHERE id = NEW.producto_id;
    
    INSERT INTO movimientos_inventario (
        producto_id, 
        tipo_movimiento, 
        cantidad, 
        stock_anterior, 
        stock_nuevo,
        motivo,
        referencia_id
    )
    SELECT 
        NEW.producto_id,
        'salida',
        NEW.cantidad,
        stock + NEW.cantidad,
        stock,
        'pedido',
        NEW.pedido_id
    FROM productos
    WHERE id = NEW.producto_id;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_descontar_stock
    AFTER INSERT ON pedido_items
    FOR EACH ROW
    EXECUTE FUNCTION descontar_stock_pedido();

CREATE OR REPLACE FUNCTION reponer_stock_cancelacion()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.estado = 'cancelado' AND OLD.estado != 'cancelado' THEN
        UPDATE productos p
        SET stock = stock + pi.cantidad
        FROM pedido_items pi
        WHERE pi.pedido_id = NEW.id AND pi.producto_id = p.id;
        
        INSERT INTO movimientos_inventario (
            producto_id, 
            tipo_movimiento, 
            cantidad, 
            stock_anterior, 
            stock_nuevo,
            motivo,
            referencia_id
        )
        SELECT 
            pi.producto_id,
            'entrada',
            pi.cantidad,
            p.stock - pi.cantidad,
            p.stock,
            'cancelacion_pedido',
            NEW.id
        FROM pedido_items pi
        JOIN productos p ON p.id = pi.producto_id
        WHERE pi.pedido_id = NEW.id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_reponer_stock_cancelacion
    AFTER UPDATE ON pedidos
    FOR EACH ROW
    EXECUTE FUNCTION reponer_stock_cancelacion();

CREATE OR REPLACE FUNCTION notificar_reservas_stock()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.stock > OLD.stock AND NEW.stock > 0 THEN
        UPDATE reservas
        SET estado = 'notificado',
            notificado_en = NOW()
        WHERE producto_id = NEW.id 
        AND estado = 'pendiente'
        AND cantidad <= NEW.stock;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_notificar_reservas
    AFTER UPDATE ON productos
    FOR EACH ROW
    EXECUTE FUNCTION notificar_reservas_stock();

CREATE VIEW productos_stock_bajo AS
SELECT 
    p.id,
    p.nombre,
    p.stock,
    p.stock_minimo,
    p.tipo_producto,
    p.condicion_almacenamiento,
    (p.stock_minimo - p.stock) as unidades_faltantes
FROM productos p
WHERE p.stock <= p.stock_minimo AND p.activo = true;

CREATE VIEW pedidos_completos AS
SELECT 
    p.id,
    p.numero_pedido,
    p.estado,
    p.prioridad,
    p.fecha_compromiso,
    p.total,
    c.nombre || ' ' || c.apellido as cliente_nombre,
    c.email as cliente_email,
    c.telefono as cliente_telefono,
    c.alergias as cliente_alergias,
    u.nombre_completo as usuario_asignado,
    p.tipo_entrega,
    p.direccion_entrega,
    p.notas,
    p.created_at
FROM pedidos p
JOIN clientes c ON c.id = p.cliente_id
LEFT JOIN usuarios u ON u.id = p.usuario_asignado_id;

CREATE VIEW reservas_pendientes AS
SELECT 
    r.id,
    r.cantidad,
    r.created_at,
    c.nombre || ' ' || c.apellido as cliente_nombre,
    c.email as cliente_email,
    c.telefono as cliente_telefono,
    p.nombre as producto_nombre,
    p.stock as stock_actual
FROM reservas r
JOIN clientes c ON c.id = r.cliente_id
JOIN productos p ON p.id = r.producto_id
WHERE r.estado = 'pendiente';

INSERT INTO productos (nombre, precio, tipo_producto, tipo_alergia, stock, stock_minimo, condicion_almacenamiento) VALUES
('Arroz Integral', 5990, 'harina', ARRAY[]::TEXT[], 150, 20, 'seco'),
('Quinoa Orgánica', 12990, 'harina', ARRAY[]::TEXT[], 7, 15, 'seco'),
('Aceite de Oliva', 18990, 'alimentos_preparados', ARRAY[]::TEXT[], 5, 10, 'seco'),
('Almendras sin sal', 22990, 'snack', ARRAY['frutos_secos'], 8, 10, 'seco'),
('Pasta sin Gluten', 8990, 'harina', ARRAY[]::TEXT[], 45, 20, 'seco'),
('Leche de Almendras', 6990, 'bebidas', ARRAY['frutos_secos'], 3, 15, 'refrigerado'),
('Yogurt Griego', 4990, 'alimentos_preparados', ARRAY['lactosa'], 25, 10, 'refrigerado'),
('Proteína Vegana', 35990, 'suplementos', ARRAY['soya'], 12, 5, 'seco'),
('Pan sin Gluten', 7990, 'harina', ARRAY[]::TEXT[], 0, 15, 'seco'),
('Hamburguesas Vegetales', 15990, 'alimentos_preparados', ARRAY['soya'], 18, 10, 'congelado'),
('Aceite de Coco', 14990, 'alimentos_preparados', ARRAY[]::TEXT[], 28, 10, 'seco');

INSERT INTO materiales_preparacion (nombre, tipo, stock, stock_minimo) VALUES
('Gel refrigerante', 'refrigerante', 25, 10),
('Bolsa térmica frío', 'bolsa_frio', 8, 5),
('Bolsa térmica calor', 'bolsa_calor', 15, 5);

