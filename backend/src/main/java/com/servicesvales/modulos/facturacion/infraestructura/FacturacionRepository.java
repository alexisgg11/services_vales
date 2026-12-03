package com.servicesvales.modulos.facturacion.infraestructura;

import com.servicesvales.modulos.facturacion.dominio.AsociacionFactura;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.SqlArrayValue;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Repository
public class FacturacionRepository {

  private final JdbcClient jdbc;
  private final ObjectMapper json;

  public FacturacionRepository(JdbcClient jdbc, ObjectMapper json) {
    this.jdbc = jdbc;
    this.json = json;
  }

  public JsonNode consultarGrifo(int actor) {
    return json.readTree(
      jdbc
        .sql("SELECT vales.facturacion_grifo(:actor)::text")
        .param("actor", actor)
        .query(String.class)
        .single()
    );
  }

  public JsonNode asociar(int actor, AsociacionFactura datos) {
    return json.readTree(
      jdbc
        .sql(
          "SELECT vales.asociar_factura_grifo(:actor, :ids, :solicitud, :fecha, :serie, :numero)::text"
        )
        .param("actor", actor)
        .param("ids", new SqlArrayValue("bigint", datos.lote().ids().toArray()))
        .param("solicitud", datos.solicitud())
        .param("fecha", datos.fecha())
        .param("serie", datos.serie())
        .param("numero", datos.numero())
        .query(String.class)
        .single()
    );
  }

  public JsonNode buscar(int actor, String referencia, String proveedor) {
    return json.readTree(
      jdbc
        .sql(
          "SELECT vales.buscar_facturas(:actor, :referencia, :proveedor)::text"
        )
        .param("actor", actor)
        .param("referencia", referencia)
        .param("proveedor", proveedor)
        .query(String.class)
        .single()
    );
  }
}
