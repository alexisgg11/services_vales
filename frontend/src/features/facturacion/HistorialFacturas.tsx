import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Receipt } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Empty } from "@/components/ui/feedback";
import { date, money } from "@/lib/api";
import type { Factura, Vale } from "@/lib/types";
import { TotalAsociacion, ValesFactura } from "./DatosAsociacion";

export function HistorialFacturas({
  facturas,
  vales,
  onOpen,
}: {
  facturas: readonly Factura[];
  vales: readonly Vale[];
  onOpen: (vale: Vale) => void;
}) {
  const [codigo, setCodigo] = useState<string>();
  const titulo = useRef<HTMLHeadingElement>(null);
  const factura = facturas.find((f) => f.codigo_factura === codigo);
  const asociados = factura
    ? vales.filter((vale) => vale.codigo_factura === factura.codigo_factura)
    : [];

  useEffect(() => {
    titulo.current?.focus({ preventScroll: true });
  }, [codigo]);

  return (
    <Dialog onOpenChange={(abierto) => !abierto && setCodigo(undefined)}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline">
          <Receipt aria-hidden="true" />
          Facturas registradas
        </Button>
      </DialogTrigger>
      <DialogContent className="factura-dialogo factura-historial-dialogo">
        <DialogHeader className="factura-dialogo-cabecera">
          <DialogTitle ref={titulo} tabIndex={-1}>
            {factura
              ? `Factura ${factura.serie}-${factura.numero}`
              : "Facturas registradas"}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {factura
              ? "Importe, fecha y vales asociados a la factura."
              : "Elige una factura para consultar sus vales asociados."}
          </DialogDescription>
        </DialogHeader>
        <div className="factura-dialogo-cuerpo" key={codigo ?? "facturas"}>
          {factura ? (
            <>
              <section className="factura-historial-resumen">
                <div className="factura-total">
                  <span>Fecha de emisión</span>
                  <time dateTime={factura.fecha_emision}>
                    {date(factura.fecha_emision)}
                  </time>
                </div>
                <TotalAsociacion
                  titulo="Total de factura"
                  importe={factura.total}
                />
              </section>
              <div className="factura-confirmacion-vales">
                <h3>Vales asociados</h3>
                <Badge variant="secondary">{asociados.length}</Badge>
              </div>
              {asociados.length ? (
                <ValesFactura vales={asociados} onOpen={onOpen} />
              ) : (
                <Empty>
                  No hay vales asociados disponibles para esta factura.
                </Empty>
              )}
            </>
          ) : facturas.length ? (
            <div className="list-surface">
              <table className="factura-tabla-historial">
                <thead>
                  <tr>
                    <th scope="col">Factura</th>
                    <th scope="col">Fecha de emisión</th>
                    <th scope="col" className="numeric">
                      Importe
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {facturas.map((f) => (
                    <tr
                      key={f.codigo_factura}
                      onClick={() => setCodigo(f.codigo_factura)}
                    >
                      <td>
                        <button type="button" className="code-link">
                          {f.serie}-{f.numero}
                        </button>
                      </td>
                      <td>{date(f.fecha_emision)}</td>
                      <td className="numeric">{money(f.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>Aún no hay facturas registradas.</Empty>
          )}
        </div>
        {factura && (
          <DialogFooter className="factura-dialogo-pie">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCodigo(undefined)}
            >
              <ArrowLeft aria-hidden="true" /> Volver a facturas
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
