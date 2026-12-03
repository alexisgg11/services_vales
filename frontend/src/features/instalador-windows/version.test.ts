import { describe, expect, it } from "vitest";
import { esVersionMasReciente, versionInstalada } from "./version";

describe("Actualizaciones del cliente Windows", () => {
  it("distingue el cliente de un navegador de Windows", () => {
    const navegador = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edg/145.0";
    expect(versionInstalada(navegador)).toBeUndefined();
    expect(versionInstalada(navegador + " ValesWindows/1.0.1")).toBe("1.0.1");
    expect(
      versionInstalada(navegador + " ValesWindows/1.0.1-beta"),
    ).toBeUndefined();
  });

  it.each([
    ["1.0.2", "1.0.1", true],
    ["1.10.0", "1.9.8", true],
    ["2.0.0", "1.9.9", true],
    ["1.0.1", "1.0.1", false],
    ["1.0.1", "1.0.2", false],
    ["1.0.2-beta", "1.0.1", false],
  ])("compara %s con %s", (disponible, instalada, resultado) => {
    expect(esVersionMasReciente(disponible, instalada)).toBe(resultado);
  });
});
