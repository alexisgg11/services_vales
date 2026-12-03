import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { versionInstalada } from "./version";

const RUTA = "/api/publico/instalador-windows";
const DESCARGA = RUTA + "/descargar";

export function DescargarWindows({
  soloIcono = false,
}: {
  soloIcono?: boolean;
}) {
  const instalada = versionInstalada(navigator.userAgent);
  const { data: disponible } = useQuery({
    queryKey: ["instalador-windows"],
    queryFn: ({ signal }) => api<boolean>(RUTA, undefined, signal),
    enabled: !instalada,
    staleTime: 60_000,
  });
  if (instalada || !disponible) return null;

  const etiqueta = "Descargar para Windows";
  return (
    <Button
      asChild
      variant={soloIcono ? "ghost" : "outline"}
      size={soloIcono ? "icon" : "default"}
      className={soloIcono ? undefined : "mt-3 min-h-11 w-full"}
    >
      <a
        href={DESCARGA}
        aria-label={etiqueta}
        title={soloIcono ? etiqueta : undefined}
      >
        <Download aria-hidden="true" />
        {!soloIcono && etiqueta}
      </a>
    </Button>
  );
}

export function DescargarActualizacion() {
  return (
    <Button asChild className="min-h-11">
      <a href={DESCARGA}>
        <Download aria-hidden="true" />
        Descargar actualización
      </a>
    </Button>
  );
}
