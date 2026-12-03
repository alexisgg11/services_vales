package com.servicesvales.modulos.facturacion.dominio;

import com.servicesvales.compartido.dominio.LoteVales;
import java.time.LocalDate;
import java.util.UUID;

public record AsociacionFactura(
  LoteVales lote,
  UUID solicitud,
  LocalDate fecha,
  String serie,
  String numero
) {}
