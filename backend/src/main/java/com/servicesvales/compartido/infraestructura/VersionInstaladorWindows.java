package com.servicesvales.compartido.infraestructura;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Component
public class VersionInstaladorWindows {

  public static final String ARCHIVO = "Vales-Windows-x64.msi";
  private static final Pattern RUTA_GITHUB = Pattern.compile(
    "/([a-zA-Z0-9-]+/[a-zA-Z0-9_.-]+)/releases/latest/download/" +
      Pattern.quote(ARCHIVO)
  );
  private static final Pattern VERSION = Pattern.compile(
    "\\d{1,5}\\.\\d{1,5}\\.\\d{1,5}"
  );
  private static final String PREFIJO = "windows-v";
  private final ObjectMapper json;
  private final HttpClient http = HttpClient.newBuilder()
    .connectTimeout(Duration.ofSeconds(2))
    .build();
  private Entrada cache;

  private record Entrada(URI fuente, long vence, String version) {}

  public VersionInstaladorWindows(ObjectMapper json) {
    this.json = json;
  }

  public synchronized String publicada(URI descarga) {
    var ruta = RUTA_GITHUB.matcher(descarga.getRawPath());
    if (
      !"github.com".equalsIgnoreCase(descarga.getHost()) ||
      descarga.getRawQuery() != null ||
      !ruta.matches()
    ) return null;

    var fuente = URI.create(
      "https://api.github.com/repos/" + ruta.group(1) + "/releases/latest"
    );
    long ahora = System.nanoTime();
    if (
      cache != null &&
      cache.fuente().equals(fuente) &&
      cache.vence() - ahora > 0
    ) return cache.version();

    String version = consultar(fuente);
    long ttl = Duration.ofMinutes(version == null ? 1 : 3).toNanos();
    cache = new Entrada(fuente, System.nanoTime() + ttl, version);
    return version;
  }

  private String consultar(URI fuente) {
    var consulta = HttpRequest.newBuilder(fuente)
      .timeout(Duration.ofSeconds(4))
      .header("User-Agent", "ServicesVales")
      .header("Accept", "application/vnd.github+json")
      .build();
    try {
      var respuesta = http.send(consulta, HttpResponse.BodyHandlers.ofString());
      return respuesta.statusCode() == 200
        ? versionConInstalador(json.readTree(respuesta.body()))
        : null;
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      return null;
    } catch (IOException | tools.jackson.core.JacksonException e) {
      return null;
    }
  }

  static String versionConInstalador(JsonNode release) {
    String tag = release.path("tag_name").asText();
    if (
      !tag.startsWith(PREFIJO) ||
      release.path("draft").asBoolean() ||
      release.path("prerelease").asBoolean()
    ) return null;

    String version = validarVersion(tag.substring(PREFIJO.length()));
    if (version == null) return null;
    for (var archivo : release.path("assets")) {
      if (
        ARCHIVO.equals(archivo.path("name").asText()) &&
        "uploaded".equals(archivo.path("state").asText()) &&
        archivo.path("size").asLong() > 0
      ) return version;
    }
    return null;
  }

  public static String validarVersion(String texto) {
    return VERSION.matcher(texto).matches() ? texto : null;
  }
}
