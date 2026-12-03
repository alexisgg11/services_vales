import { BadgeCheck, CalendarDays, Fuel } from "lucide-react";
import { datosValeConsumido, ValeCard } from "@/components/vales/TarjetaVale";
import { date, money } from "@/lib/api";
import type { Factura, Vale } from "@/lib/types";

export function DatosFactura({
  factura,
  grifo,
}: {
  factura: Pick<Factura, "cod_proveedor" | "fecha_emision">;
  grifo: string;
}) {
  return (
    <dl className="factura-datos">
      <div>
        <Fuel aria-hidden="true" />
        <dt>Grifo</dt>
        <dd>{grifo}</dd>
      </div>
      <div>
        <BadgeCheck aria-hidden="true" />
        <dt>RUC</dt>
        <dd>{factura.cod_proveedor}</dd>
      </div>
      <div>
        <CalendarDays aria-hidden="true" />
        <dt>Fecha de emisión</dt>
        <dd>{date(factura.fecha_emision)}</dd>
      </div>
    </dl>
  );
}

export function TotalAsociacion({
  titulo,
  importe,
}: {
  titulo: string;
  importe: number;
}) {
  return (
    <div className="factura-total">
      <span>{titulo}</span>
      <strong>{money(importe)}</strong>
    </div>
  );
}

export function ValesFactura({
  vales,
  onOpen,
  expand = false,
}: {
  vales: readonly Vale[];
  onOpen: (vale: Vale) => void;
  expand?: boolean;
}) {
  return (
    <ul className="factura-lote">
      {vales.map((vale) => (
        <li key={vale.id_vale}>
          <ValeCard
            vale={vale}
            expand={expand}
            onOpen={onOpen}
            datos={datosValeConsumido(vale)}
          />
        </li>
      ))}
    </ul>
  );
}
