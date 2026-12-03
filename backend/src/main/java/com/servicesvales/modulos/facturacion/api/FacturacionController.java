package com.servicesvales.modulos.facturacion.api;

import com.servicesvales.modulos.facturacion.aplicacion.FacturacionService;
import java.security.Principal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.JsonNode;

@RestController
public class FacturacionController {

  private final FacturacionService service;

  public FacturacionController(FacturacionService service) {
    this.service = service;
  }

  @GetMapping("/api/v1/facturacion/facturas")
  public JsonNode buscar(
    Principal p,
    @RequestParam String referencia,
    @RequestParam(required = false) String proveedor
  ) {
    return service.buscar(p.getName(), referencia, proveedor);
  }
}
