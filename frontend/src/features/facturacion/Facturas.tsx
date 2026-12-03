import { useData } from "@/lib/consultas";
import type { Vale } from "@/lib/types";
import { AsociarFacturaGrifo } from "./AsociarFacturaGrifo";
import { ConsultarFacturas } from "./ConsultarFacturas";
import "./facturacion.css";

export default function Facturas({ onOpen }: { onOpen: (vale: Vale) => void }) {
  const { data } = useData();
  if (!data) return null;

  return data.cuenta.roles.some((r) => r.codigo_rol === "CONTABILIDAD") ? (
    <ConsultarFacturas proveedores={data.cuenta.proveedores} onOpen={onOpen} />
  ) : (
    <AsociarFacturaGrifo vales={data.vales} onOpen={onOpen} />
  );
}
