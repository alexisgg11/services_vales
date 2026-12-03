import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { DescargarActualizacion } from "./DescargarWindows";
import { esVersionMasReciente, versionInstalada } from "./version";
import "./actualizacion-windows.css";

export function AvisoActualizacionWindows({
  omitida,
  onCerrar,
}: {
  omitida?: string;
  onCerrar: (version: string) => void;
}) {
  const instalada = versionInstalada(navigator.userAgent);
  const { data } = useQuery({
    queryKey: ["version-instalador-windows"],
    queryFn: ({ signal }) =>
      api<{ version: string | null }>(
        "/api/publico/instalador-windows/version",
        undefined,
        signal,
      ),
    enabled: !!instalada,
    refetchOnWindowFocus: false,
    staleTime: 60_000,
  });
  const version = data?.version;
  if (
    !instalada ||
    !version ||
    omitida === version ||
    !esVersionMasReciente(version, instalada)
  )
    return null;

  return (
    <aside
      className="actualizacion-windows"
      aria-label="Actualización de Windows"
    >
      <div className="actualizacion-windows-texto" role="status">
        <strong>Actualización de Windows disponible</strong>
        <small>Versión {version}</small>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="actualizacion-windows-cerrar"
        aria-label="Cerrar aviso de actualización"
        onClick={() => onCerrar(version)}
      >
        <X aria-hidden="true" />
      </Button>
      <div className="actualizacion-windows-accion">
        <DescargarActualizacion />
      </div>
    </aside>
  );
}
