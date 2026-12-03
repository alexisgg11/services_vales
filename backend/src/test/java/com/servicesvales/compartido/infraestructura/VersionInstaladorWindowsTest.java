package com.servicesvales.compartido.infraestructura;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class VersionInstaladorWindowsTest {

  private final JsonMapper json = new JsonMapper();

  @Test
  void reconoceLaVersionCuandoElMsiYaFuePublicado() {
    assertEquals(
      "1.0.2",
      version(
        """
        {"tag_name":"windows-v1.0.2","assets":[
          {"name":"Vales-Windows-x64.msi","state":"uploaded","size":40202240}
        ]}
        """
      )
    );
  }

  @Test
  void omiteUnaPublicacionSinMsiListoParaDescarga() {
    assertNull(
      version(
        """
        {"tag_name":"windows-v1.0.2","assets":[
          {"name":"Vales-Windows-x64.msi","state":"starter","size":0}
        ]}
        """
      )
    );
    assertNull(
      version(
        """
        {"tag_name":"windows-v1.0.2","assets":[]}
        """
      )
    );
  }

  @Test
  void descartaVersionesPreliminares() {
    assertNull(
      version(
        """
        {"tag_name":"windows-v1.0.2","prerelease":true,"assets":[
          {"name":"Vales-Windows-x64.msi","state":"uploaded","size":40202240}
        ]}
        """
      )
    );
  }

  private String version(String respuesta) {
    return VersionInstaladorWindows.versionConInstalador(
      json.readTree(respuesta)
    );
  }
}
