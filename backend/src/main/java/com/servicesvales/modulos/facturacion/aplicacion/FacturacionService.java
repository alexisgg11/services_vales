package com.servicesvales.modulos.facturacion.aplicacion;

import com.servicesvales.modulos.facturacion.dominio.AsociacionFactura;
import com.servicesvales.modulos.facturacion.infraestructura.FacturacionRepository;
import com.servicesvales.modulos.identidad.aplicacion.UsuarioService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;

@Service
public class FacturacionService {

  private final FacturacionRepository facturas;
  private final UsuarioService usuarios;

  public FacturacionService(
    FacturacionRepository facturas,
    UsuarioService usuarios
  ) {
    this.facturas = facturas;
    this.usuarios = usuarios;
  }

  @Transactional(readOnly = true)
  public JsonNode consultarGrifo(String login) {
    return facturas.consultarGrifo(usuarios.identificarActor(login));
  }

  @Transactional
  public JsonNode asociar(String login, AsociacionFactura datos) {
    return facturas.asociar(usuarios.identificarActor(login), datos);
  }

  @Transactional(readOnly = true)
  public JsonNode buscar(String login, String referencia, String proveedor) {
    return facturas.buscar(
      usuarios.identificarActor(login),
      referencia,
      proveedor
    );
  }
}
