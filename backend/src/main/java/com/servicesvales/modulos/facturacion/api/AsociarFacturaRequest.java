package com.servicesvales.modulos.facturacion.api;

import com.servicesvales.compartido.dominio.LoteVales;
import com.servicesvales.modulos.facturacion.dominio.AsociacionFactura;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record AsociarFacturaRequest(
  List<Long> vales,
  UUID solicitud,
  LocalDate fecha,
  String serie,
  String numero
) {
  public AsociacionFactura aModelo() {
    return new AsociacionFactura(
      new LoteVales(vales),
      solicitud,
      fecha,
      serie,
      numero
    );
  }
}
