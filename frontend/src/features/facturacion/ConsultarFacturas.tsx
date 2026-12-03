import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Field } from "@/components/formularios/campos";
import { ValesList } from "@/components/vales/lista-vales";
import { Button } from "@/components/ui/button";
import { Busy, Empty, ErrorText } from "@/components/ui/feedback";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import type { Cuenta, Factura, Vale } from "@/lib/types";
import { DatosFactura, TotalAsociacion } from "./DatosAsociacion";

interface BusquedaFactura {
  referencia: string;
  proveedor: string;
}

interface FacturaConsultada extends Factura {
  grifo: string;
  vales: Vale[];
}

export function ConsultarFacturas({
  proveedores,
  onOpen,
}: {
  proveedores: Cuenta["proveedores"];
  onOpen: (vale: Vale) => void;
}) {
  const [referencia, setReferencia] = useState("");
  const [proveedor, setProveedor] = useState("");
  const [busqueda, setBusqueda] = useState<BusquedaFactura>();
  const facturas = useQuery({
    queryKey: ["consulta-facturas", busqueda],
    enabled: !!busqueda,
    queryFn: ({ signal }) => {
      const params = new URLSearchParams({ referencia: busqueda!.referencia });
      if (busqueda!.proveedor) params.set("proveedor", busqueda!.proveedor);
      return api<FacturaConsultada[]>(
        "/api/v1/facturacion/facturas?" + params,
        undefined,
        signal,
      );
    },
  });

  return (
    <div className="stack factura-consulta">
      <form
        className="panel factura-busqueda"
        onSubmit={(e) => {
          e.preventDefault();
          const numero = referencia.trim().toUpperCase();
          if (!numero) return;
          if (
            busqueda?.referencia === numero &&
            busqueda.proveedor === proveedor
          ) {
            void facturas.refetch();
          } else {
            setBusqueda({ referencia: numero, proveedor });
          }
        }}
      >
        <Field label="Número de factura">
          <Input
            value={referencia}
            onChange={(e) => setReferencia(e.target.value)}
            placeholder="F001-00002"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            required
            maxLength={30}
          />
        </Field>
        <Field label="Grifo">
          <select
            value={proveedor}
            onChange={(e) => setProveedor(e.target.value)}
          >
            <option value="">Todos los grifos</option>
            {proveedores.map((p) => (
              <option key={p.cod_proveedor} value={p.cod_proveedor}>
                {p.razon_social}
              </option>
            ))}
          </select>
        </Field>
        <Button
          className="factura-buscar"
          disabled={!referencia.trim() || facturas.isFetching}
        >
          <Search aria-hidden="true" /> Buscar
        </Button>
      </form>

      {facturas.isFetching && !facturas.data && <Busy />}
      <ErrorText error={facturas.error} />
      {!facturas.isFetching && facturas.data?.length === 0 && (
        <Empty>No se encontró una factura con ese número.</Empty>
      )}
      {facturas.data?.map((factura) => (
        <article className="panel stack" key={factura.codigo_factura}>
          <div className="factura-cabecera">
            <h2>
              {factura.serie}-{factura.numero}
            </h2>
            <TotalAsociacion
              titulo="Total de factura"
              importe={factura.total}
            />
          </div>
          <DatosFactura factura={factura} grifo={factura.grifo} />
          <h3>
            Vales asociados{" "}
            <span className="factura-cantidad">{factura.vales.length}</span>
          </h3>
          <ValesList
            vales={factura.vales}
            onOpen={onOpen}
            vista="facturacion"
            emptyMessage="Esta factura histórica no tiene vales asociados."
          />
        </article>
      ))}
    </div>
  );
}
