package com.servicesvales.compartido.api;

import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class InstaladorWindowsController {

  private static final String NOMBRE = "Vales-Windows-x64.msi";
  private final Path instalador;
  private final URI publicado;

  public InstaladorWindowsController(
    @Value("${vales.instalador.windows.ruta}") String ruta,
    @Value("${vales.instalador.windows.url:}") String url
  ) {
    this.instalador = Path.of(ruta);
    this.publicado = url.isBlank() ? null : urlSegura(url.strip());
  }

  @GetMapping("/api/publico/instalador-windows")
  public ResponseEntity<Boolean> disponible() {
    return ResponseEntity.ok()
      .cacheControl(CacheControl.noStore())
      .body(publicado != null || existeInstalador());
  }

  @GetMapping("/api/publico/instalador-windows/descargar")
  public ResponseEntity<?> descargar() {
    if (publicado != null) {
      return ResponseEntity.status(HttpStatus.FOUND)
        .cacheControl(CacheControl.noStore())
        .location(publicado)
        .build();
    }
    if (!existeInstalador()) return ResponseEntity.notFound()
      .cacheControl(CacheControl.noStore())
      .build();
    return ResponseEntity.ok()
      .cacheControl(CacheControl.noStore())
      .contentType(MediaType.APPLICATION_OCTET_STREAM)
      .header(
        HttpHeaders.CONTENT_DISPOSITION,
        "attachment; filename=\"" + NOMBRE + "\""
      )
      .body(new FileSystemResource(instalador));
  }

  private boolean existeInstalador() {
    return Files.isRegularFile(instalador) && Files.isReadable(instalador);
  }

  private static URI urlSegura(String url) {
    URI uri = URI.create(url);
    if (
      !"https".equalsIgnoreCase(uri.getScheme()) ||
      uri.getHost() == null ||
      uri.getUserInfo() != null
    ) {
      throw new IllegalArgumentException(
        "VALES_WINDOWS_INSTALLER_URL debe ser una dirección HTTPS sin credenciales."
      );
    }
    return uri;
  }
}
