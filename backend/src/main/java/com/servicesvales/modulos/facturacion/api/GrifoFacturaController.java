package com.servicesvales.modulos.facturacion.api;

import com.servicesvales.modulos.facturacion.aplicacion.FacturacionService;
import java.security.Principal;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;

@RestController
@RequestMapping("/api/v1/facturacion/grifo")
public class GrifoFacturaController {

  private final FacturacionService service;

  public GrifoFacturaController(FacturacionService service) {
    this.service = service;
  }

  @GetMapping
  public JsonNode consultar(Principal p) {
    return service.consultarGrifo(p.getName());
  }

  @PostMapping
  public JsonNode asociar(Principal p, @RequestBody AsociarFacturaRequest r) {
    return service.asociar(p.getName(), r.aModelo());
  }
}
