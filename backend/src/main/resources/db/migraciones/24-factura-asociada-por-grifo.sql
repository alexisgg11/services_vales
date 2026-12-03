BEGIN;
SET LOCAL lock_timeout = '15s';

CREATE INDEX factura_busqueda_referencia_idx
    ON vales.factura (upper(serie), ltrim(upper(numero), '0'), cod_proveedor);

CREATE OR REPLACE FUNCTION vales.ticket_facturado(p_vale vales.vales)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, vales, pg_temp AS $$
    SELECT (p_vale).codigo_factura IS NOT NULL
        OR EXISTS (
            SELECT 1 FROM emision_factura_vale WHERE id_vale = (p_vale).id_vale
        )
        OR EXISTS (
            SELECT 1 FROM factura_ticket t JOIN factura f USING (codigo_factura)
            WHERE t.cod_proveedor = (p_vale).cod_proveedor AND t.ticket = (p_vale).ticket
              AND f.asociado_por IS NOT NULL
        );
$$;

CREATE FUNCTION vales.asociar_factura_grifo(
    p_actor integer, p_ids bigint[], p_solicitud uuid, p_fecha date, p_serie text, p_numero text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, vales, pg_temp AS $$
DECLARE
    grifo text;
    zona text;
    serie_factura text := upper(btrim(p_serie));
    numero_factura text := btrim(p_numero);
    lista bigint[];
    anterior emision_factura;
    documento factura;
    monto numeric;
BEGIN
    SELECT r.cod_proveedor, r.cod_zonal INTO grifo, zona
    FROM usuario_rol r
    WHERE r.id_usuario = p_actor AND r.codigo_rol = 'GRIFO'
      AND tiene_rol(p_actor, 'GRIFO', r.cod_zonal, r.cod_proveedor);
    IF grifo IS NULL THEN
        RAISE EXCEPTION 'Solo el grifo puede asociar sus facturas.' USING ERRCODE = '42501';
    END IF;
    IF coalesce(serie_factura, '') !~ '^F[A-Z0-9]{3}$' THEN
        RAISE EXCEPTION 'Ingresa una serie de cuatro caracteres que empiece con F.' USING ERRCODE = '22023';
    END IF;
    IF coalesce(numero_factura, '') !~ '^[0-9]{1,8}$' OR ltrim(numero_factura, '0') = '' THEN
        RAISE EXCEPTION 'Ingresa un número de factura positivo de hasta ocho dígitos.' USING ERRCODE = '22023';
    END IF;
    IF p_solicitud IS NULL OR coalesce(cardinality(p_ids), 0) NOT BETWEEN 1 AND 500 THEN
        RAISE EXCEPTION 'Selecciona entre 1 y 500 vales con ticket.' USING ERRCODE = '22023';
    END IF;
    IF p_fecha IS NULL OR NOT isfinite(p_fecha) OR p_fecha > (now() AT TIME ZONE 'America/Lima')::date THEN
        RAISE EXCEPTION 'Ingresa una fecha de emisión de factura válida.' USING ERRCODE = '22023';
    END IF;
    SELECT array_agg(id ORDER BY id) INTO lista FROM unnest(p_ids) AS ids(id);

    -- El proveedor serializa la validación de la referencia externa y los reintentos.
    PERFORM 1 FROM proveedor WHERE cod_proveedor = grifo FOR UPDATE;
    SELECT * INTO anterior FROM emision_factura WHERE solicitud = p_solicitud;
    IF FOUND THEN
        SELECT * INTO documento FROM factura WHERE codigo_factura = anterior.codigo_factura;
        IF anterior.emitido_por <> p_actor OR anterior.vales IS DISTINCT FROM lista
            OR anterior.fecha IS DISTINCT FROM p_fecha OR documento.cod_proveedor <> grifo
            OR documento.serie <> serie_factura OR documento.numero <> numero_factura
            OR documento.asociado_por IS DISTINCT FROM p_actor THEN
            RAISE EXCEPTION 'La solicitud ya se utilizó con otros datos.' USING ERRCODE = '22023';
        END IF;
        RETURN jsonb_build_object('numero_completo', documento.serie || '-' || documento.numero);
    END IF;

    IF EXISTS (
        SELECT 1 FROM factura f
        WHERE f.cod_proveedor = grifo AND upper(f.serie) = serie_factura
          AND ltrim(upper(f.numero), '0') = ltrim(numero_factura, '0')
    ) THEN
        RAISE EXCEPTION 'Esta serie y número ya están registrados para tu grifo.' USING ERRCODE = 'P0001';
    END IF;

    PERFORM 1 FROM bloquear_vales(lista);
    IF EXISTS (
        SELECT 1 FROM vales v
        WHERE v.id_vale = ANY(lista)
          AND (v.cod_proveedor <> grifo OR v.cod_zonal <> zona OR v.estado_vale <> 3
               OR v.ticket IS NULL OR v.fecha_consumo > p_fecha OR ticket_facturado(v))
    ) THEN
        RAISE EXCEPTION 'Elige vales atendidos de tu grifo y zonal, con ticket pendiente de facturar y con fecha hasta la de la factura.'
            USING ERRCODE = '22023';
    END IF;

    SELECT sum(importe) INTO monto FROM vales WHERE id_vale = ANY(lista);
    INSERT INTO factura (cod_proveedor, serie, numero, fecha_emision, total, asociado_por, fecha_asociacion)
    VALUES (grifo, serie_factura, numero_factura, p_fecha, monto, p_actor, clock_timestamp())
    RETURNING * INTO documento;

    INSERT INTO emision_factura (codigo_factura, solicitud, emitido_por, vales, fecha)
    VALUES (documento.codigo_factura, p_solicitud, p_actor, lista, p_fecha);
    INSERT INTO emision_factura_vale (id_vale, codigo_factura)
    SELECT id, documento.codigo_factura FROM unnest(lista) AS ids(id);
    INSERT INTO factura_ticket (codigo_factura, cod_proveedor, ticket)
    SELECT documento.codigo_factura, grifo, ticket FROM vales WHERE id_vale = ANY(lista);
    UPDATE vales SET codigo_factura = documento.codigo_factura WHERE id_vale = ANY(lista);
    INSERT INTO historial_vale (id_vale, id_usuario, accion, fecha, detalle)
    SELECT id, p_actor, 'FACTURA', documento.fecha_asociacion,
        jsonb_build_object('codigo_factura', documento.codigo_factura, 'origen', 'GRIFO')
    FROM unnest(lista) AS ids(id);

    RETURN jsonb_build_object('numero_completo', documento.serie || '-' || documento.numero);
END;
$$;

CREATE OR REPLACE FUNCTION vales.facturacion_grifo(p_actor integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, vales, pg_temp AS $$
DECLARE
    grifo text;
    zona text;
BEGIN
    SELECT r.cod_proveedor, r.cod_zonal INTO grifo, zona
    FROM usuario_rol r
    WHERE r.id_usuario = p_actor AND r.codigo_rol = 'GRIFO'
      AND tiene_rol(p_actor, 'GRIFO', r.cod_zonal, r.cod_proveedor);
    IF grifo IS NULL THEN
        RAISE EXCEPTION 'Solo el grifo puede consultar sus facturas.' USING ERRCODE = '42501';
    END IF;

    RETURN jsonb_build_object(
        'pendientes', coalesce((
            SELECT jsonb_agg(v.id_vale::text ORDER BY v.fecha_consumo DESC, v.id_vale DESC)
            FROM vales v
            WHERE v.cod_proveedor = grifo AND v.cod_zonal = zona AND v.estado_vale = 3
              AND v.ticket IS NOT NULL AND NOT ticket_facturado(v)
        ), '[]'),
        'facturas', coalesce((
            SELECT jsonb_agg(to_jsonb(f) || jsonb_build_object(
                'codigo_factura', f.codigo_factura::text,
                'tickets', coalesce((SELECT jsonb_agg(v.ticket ORDER BY v.ticket)
                    FROM vales v WHERE v.codigo_factura = f.codigo_factura), '[]')
            ) ORDER BY f.fecha_emision DESC, f.codigo_factura DESC)
            FROM factura f WHERE f.cod_proveedor = grifo AND f.asociado_por IS NOT NULL
        ), '[]')
    );
END;
$$;

CREATE FUNCTION vales.buscar_facturas(p_actor integer, p_referencia text, p_proveedor text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, vales, pg_temp AS $$
DECLARE
    referencia text := upper(btrim(p_referencia));
    proveedor_busqueda text := nullif(btrim(p_proveedor), '');
BEGIN
    IF NOT tiene_funcion(p_actor, 'CONTABILIDAD') THEN
        RAISE EXCEPTION 'Solo Contabilidad puede buscar facturas.' USING ERRCODE = '42501';
    END IF;
    IF coalesce(referencia, '') !~ '^[A-Z0-9]{1,8}[[:space:]]*-[[:space:]]*[A-Z0-9]{1,15}$' THEN
        RAISE EXCEPTION 'Ingresa la serie y el número separados por guion, por ejemplo F001-00002.' USING ERRCODE = '22023';
    END IF;
    IF proveedor_busqueda IS NOT NULL AND proveedor_busqueda !~ '^[0-9]{11}$' THEN
        RAISE EXCEPTION 'Selecciona un grifo válido.' USING ERRCODE = '22023';
    END IF;

    RETURN coalesce((
        SELECT jsonb_agg(to_jsonb(f) || jsonb_build_object(
            'codigo_factura', f.codigo_factura::text,
            'grifo', p.razon_social,
            'vales', coalesce((
                SELECT jsonb_agg(
                    consultar_pdf_vale(p_actor, v.cod_zonal, v.codigo_vale) ||
                    jsonb_build_object(
                        'id_vale', v.id_vale::text, 'codigo_factura', f.codigo_factura::text,
                        'factura_numero', f.serie || '-' || f.numero
                    ) ORDER BY v.fecha_consumo DESC, v.id_vale DESC
                )
                FROM vales v WHERE v.codigo_factura = f.codigo_factura
            ), '[]')
        ) ORDER BY p.razon_social, f.fecha_emision DESC, f.codigo_factura DESC)
        FROM factura f JOIN proveedor p USING (cod_proveedor)
        WHERE upper(f.serie) = btrim(split_part(referencia, '-', 1))
          AND ltrim(upper(f.numero), '0') = ltrim(btrim(split_part(referencia, '-', 2)), '0')
          AND (proveedor_busqueda IS NULL OR f.cod_proveedor = proveedor_busqueda)
    ), '[]');
END;
$$;

CREATE OR REPLACE FUNCTION vales.contexto_aplicacion(p_actor integer)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, vales, pg_temp AS $$
    SELECT jsonb_build_object(
        'actor', u.id_usuario,
        'nombre', concat_ws(' ', p.nombre, p.ap_paterno, p.ap_materno),
        'roles', coalesce((
            SELECT jsonb_agg(to_jsonb(ur) - 'id_usuario' ORDER BY ur.codigo_rol)
            FROM usuario_rol ur WHERE ur.id_usuario = u.id_usuario
        ), '[]'::jsonb),
        'trabajador', jsonb_build_object(
            'dni', p.dni, 'zonal', t.cod_zonal, 'localidad', t.cod_localidad,
            'unidad', t.cod_uni_organizativa, 'centro', t.cod_centro_costo
        ),
        'zonales', (SELECT jsonb_agg(to_jsonb(z) ORDER BY z.nom_zona) FROM zonal z),
        'localidades', (SELECT jsonb_agg(to_jsonb(l) ORDER BY l.nom_localidad) FROM localidad l),
        'proveedores', (SELECT jsonb_agg(to_jsonb(g) ORDER BY g.razon_social) FROM proveedor g),
        'suministros', (SELECT jsonb_agg(to_jsonb(s) ORDER BY s.descripcion) FROM suministro s),
        'maquinaria', catalogo_unidades_emision(p_actor),
        'unidad', (SELECT descripcion FROM unidad_organizativa WHERE cod_uni_organizativa = t.cod_uni_organizativa),
        'centros', (
            SELECT jsonb_agg(to_jsonb(c) ORDER BY c.descripcion)
            FROM asignacion_costo a JOIN centro_costo c USING (cod_centro_costo)
            WHERE a.cod_uni_organizativa = t.cod_uni_organizativa
        ),
        'contratos', CASE WHEN EXISTS (SELECT 1 FROM usuario_rol ur
            WHERE ur.id_usuario = p_actor AND ur.codigo_rol = 'OPERATIVO') THEN (
            SELECT jsonb_agg(jsonb_build_object(
                'id', c.cod_contrato, 'proveedor', c.ruc, 'inicio', c.fecha_inicio,
                'fin', c.fecha_fin, 'activo', c.activo, 'saldo', c.monto_disponible, 'precios', (
                    SELECT jsonb_object_agg(s.id_suministro, s.precio_pactado)
                    FROM contrato_suministro s WHERE s.cod_contrato = c.cod_contrato
                )
            ) ORDER BY c.fecha_inicio, c.cod_contrato)
            FROM contrato_vale c
        ) END,
        'tarifas', CASE WHEN EXISTS (SELECT 1 FROM usuario_rol ur
            WHERE ur.id_usuario = p_actor AND ur.codigo_rol = 'OPERATIVO') THEN (
            SELECT jsonb_agg(jsonb_build_object(
                'proveedor', a.cod_proveedor, 'suministro', a.id_suministro,
                'inicio', a.vigente_desde, 'precio', a.precio
            ) ORDER BY a.vigente_desde)
            FROM tarifa a
        ) END
    )
    FROM usuario u JOIN trabajador t USING (id_trabajador) JOIN persona p ON p.dni = t.dni
    WHERE u.id_usuario = p_actor AND u.activo;
$$;

CREATE OR REPLACE FUNCTION vales.consultar_pdf_vale(p_actor integer, p_zonal text, p_codigo text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, vales, pg_temp AS $$
DECLARE
    documento jsonb;
BEGIN
    SELECT to_jsonb(v) || jsonb_build_object(
        'estado', e.descripcion,
        'zonal', z.nom_zona, 'localidad', l.nom_localidad, 'grifo', p.razon_social,
        'suministro', s.descripcion, 'unidad_medida', s.unidad_medida,
        'trabajador', concat_ws(' ', pt.nombre, pt.ap_paterno, pt.ap_materno),
        'dni_trabajador', pt.dni,
        'tercero', t.nombre, 'documento_tercero', t.documento,
        'unidad_organizativa', o.descripcion, 'centro_costo', c.descripcion, 'placa', m.placa,
        'localidad_centro', lc.nom_localidad, 'referencia_ubicacion_centro', c.ubicacion_referencia,
        'zonal_base_unidad', zm.nom_zona,
        'qr_habilitable', true,
        'responsables', (
            SELECT jsonb_agg(jsonb_build_object(
                'accion', h.accion, 'nombre', concat_ws(' ', ph.nombre, ph.ap_paterno, ph.ap_materno),
                'cargo', CASE h.accion
                    WHEN 'EMISION' THEN 'Operativo'
                    WHEN 'AUTORIZACION' THEN 'Jefe zonal'
                    WHEN 'ATENCION' THEN 'Atención del grifo'
                    WHEN 'FACTURA' THEN CASE h.detalle ->> 'origen' WHEN 'GRIFO' THEN 'Grifo' ELSE 'Contabilidad' END
                    WHEN 'ANULACION' THEN 'Operativo' END,
                'fecha', h.fecha
            ) ORDER BY h.id_evento)
            FROM historial_vale h JOIN usuario u USING (id_usuario)
            JOIN trabajador th ON th.id_trabajador = u.id_trabajador
            JOIN persona ph ON ph.dni = th.dni
            WHERE h.id_vale = v.id_vale
        )
    ) INTO documento
    FROM vales v
    JOIN estado_vale e ON e.codigo = v.estado_vale
    JOIN zonal z ON z.id_zona = v.cod_zonal
    JOIN localidad l ON l.id_localidad = v.cod_localidad
    JOIN proveedor p ON p.cod_proveedor = v.cod_proveedor
    JOIN suministro s ON s.id_suministro = v.id_suministro
    JOIN trabajador tr ON tr.id_trabajador = v.id_trabajador
    JOIN persona pt ON pt.dni = tr.dni
    LEFT JOIN unidad_organizativa o ON o.cod_uni_organizativa = v.cod_uni_organizativa
    LEFT JOIN centro_costo c ON c.cod_centro_costo = v.cod_centrocosto
    LEFT JOIN localidad lc ON lc.id_localidad = c.cod_localidad
    LEFT JOIN unidad_maquinaria m ON m.codigo = v.codigo_unidad_movil
    LEFT JOIN zonal zm ON zm.id_zona = m.cod_zonal
    LEFT JOIN tercero t ON t.codigo_tercero = v.codigo_tercero
    WHERE v.cod_zonal = p_zonal AND v.codigo_vale = p_codigo AND puede_ver_vale(p_actor, v);

    IF documento IS NULL THEN
        RAISE EXCEPTION 'El documento no está disponible para este usuario.' USING ERRCODE = '42501';
    END IF;
    RETURN documento;
END;
$$;

REVOKE EXECUTE ON FUNCTION vales.asociar_factura(integer, bigint, bigint[]),
    vales.asociar_factura_desde_vales(integer, bigint, bigint[]),
    vales.emitir_factura_grifo(integer, bigint[], uuid, date),
    vales.listar_facturas_disponibles(integer, text) FROM PUBLIC, vales_app;
REVOKE ALL ON FUNCTION vales.asociar_factura_grifo(integer, bigint[], uuid, date, text, text),
    vales.buscar_facturas(integer, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION vales.asociar_factura_grifo(integer, bigint[], uuid, date, text, text),
    vales.buscar_facturas(integer, text, text) TO vales_app;

COMMIT;
