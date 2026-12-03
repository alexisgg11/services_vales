import { useId, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Link } from "lucide-react";
import { Field, Search } from "@/components/formularios/campos";
import { ValesList } from "@/components/vales/lista-vales";
import { Button } from "@/components/ui/button";
import { Busy, ErrorText } from "@/components/ui/feedback";
import { Input } from "@/components/ui/input";
import { api, cents, money, today } from "@/lib/api";
import { invalidarDetalles, useRefresh } from "@/lib/consultas";
import type { Factura, Vale } from "@/lib/types";
import {
  CamposReferenciaFactura,
  type ReferenciaFactura,
} from "./CamposReferenciaFactura";
import {
  ConfirmarAsociacion,
  type AsociacionPendiente,
} from "./ConfirmarAsociacion";
import { HistorialFacturas } from "./HistorialFacturas";

interface DatosGrifo {
  pendientes: string[];
  facturas: Factura[];
}

export function AsociarFacturaGrifo({
  vales,
  onOpen,
}: {
  vales: Vale[];
  onOpen: (vale: Vale) => void;
}) {
  const formId = useId();
  const cache = useQueryClient();
  const refrescar = useRefresh();
  const datos = useQuery({
    queryKey: ["facturas-grifo"],
    queryFn: ({ signal }) =>
      api<DatosGrifo>("/api/v1/facturacion/grifo", undefined, signal),
  });
  const [seleccion, setSeleccion] = useState<string[]>([]);
  const [filtro, setFiltro] = useState("");
  const [referencia, setReferencia] = useState<ReferenciaFactura>({
    serie: "",
    numero: "",
  });
  const { serie, numero } = referencia;
  const [fecha, setFecha] = useState(today);
  const [revision, setRevision] = useState<AsociacionPendiente>();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<unknown>();
  const [guardada, setGuardada] = useState("");

  if (datos.isPending) return <Busy />;
  if (datos.isError && !datos.data) return <ErrorText error={datos.error} />;

  const elegibles = new Set(datos.data?.pendientes);
  const pendientes = vales.filter(
    (v) => elegibles.has(v.id_vale) && !v.codigo_factura,
  );
  const lote = pendientes.filter((v) => seleccion.includes(v.id_vale));
  const total =
    lote.reduce((suma, vale) => suma + cents(vale.importe ?? 0), 0) / 100;
  const consulta = filtro.trim().toLowerCase();
  const visibles = pendientes.filter((v) =>
    [v.codigo_vale, v.trabajador, v.ticket].some((valor) =>
      valor?.toLowerCase().includes(consulta),
    ),
  );
  const completo = !!lote.length && !!serie && !!numero && !!fecha;

  function alternar(vale: Vale) {
    setSeleccion((actual) =>
      actual.includes(vale.id_vale)
        ? actual.filter((id) => id !== vale.id_vale)
        : [...actual, vale.id_vale],
    );
  }

  async function guardar() {
    if (!revision || ocupado) return;
    setError(undefined);
    setOcupado(true);
    try {
      const factura = await api<{ numero_completo: string }>(
        "/api/v1/facturacion/grifo",
        {
          vales: revision.vales.map((v) => v.id_vale),
          solicitud: revision.solicitud,
          fecha: revision.factura.fecha_emision,
          serie: revision.factura.serie,
          numero: revision.factura.numero,
        },
      );
      setGuardada(factura.numero_completo);
      setSeleccion([]);
      setReferencia({ serie: "", numero: "" });
      setRevision(undefined);
      void invalidarDetalles(cache, revision.vales);
      await refrescar(["contexto"], ["facturas-grifo"], ["consulta-facturas"]);
    } catch (err) {
      setError(err);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="stack">
      {guardada && (
        <p className="success-line" role="status">
          <CheckCircle2 aria-hidden="true" /> Factura {guardada} asociada.
        </p>
      )}
      <ErrorText error={datos.error} />
      <div className="factura-edicion">
        <section className="panel stack factura-lista">
          <div className="factura-lista-encabezado">
            <h2>Vales atendidos</h2>
            <HistorialFacturas
              facturas={datos.data?.facturas ?? []}
              vales={vales}
              onOpen={onOpen}
            />
          </div>
          <Search value={filtro} onChange={setFiltro} />
          <ValesList
            vales={visibles}
            onOpen={onOpen}
            onSelect={alternar}
            selected={seleccion}
            seleccionMovil={{ activa: true, mantener: alternar }}
            vista="facturacion"
            emptyMessage={
              consulta
                ? "Ningún vale coincide con la búsqueda."
                : "No hay vales con ticket pendientes de facturar."
            }
          />
        </section>
        <aside className="factura-editor">
          <form
            id={formId}
            className="panel stack factura-formulario"
            onSubmit={(e) => {
              e.preventDefault();
              if (!completo || !lote[0]) return;
              setError(undefined);
              setRevision({
                factura: {
                  serie,
                  numero,
                  fecha_emision: fecha,
                  cod_proveedor: lote[0].cod_proveedor,
                },
                grifo: lote[0].grifo,
                vales: lote,
                total,
                solicitud: crypto.randomUUID(),
              });
            }}
          >
            <h2>Datos de la factura</h2>
            <CamposReferenciaFactura
              valor={referencia}
              onChange={setReferencia}
              paraAsociar
            />
            <Field label="Fecha de factura">
              <Input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                max={today()}
                required
              />
            </Field>
          </form>
          <div className="panel factura-resumen">
            <div aria-live="polite">
              <small>
                {lote.length}{" "}
                {lote.length === 1
                  ? "vale seleccionado"
                  : "vales seleccionados"}
              </small>
              <strong>{money(total)}</strong>
            </div>
            <Button type="submit" form={formId} disabled={!completo || ocupado}>
              <Link aria-hidden="true" /> Asociar factura
            </Button>
          </div>
        </aside>
      </div>

      {revision && (
        <ConfirmarAsociacion
          asociacion={revision}
          ocupado={ocupado}
          error={error}
          onOpenVale={onOpen}
          onCancelar={() => setRevision(undefined)}
          onConfirmar={guardar}
        />
      )}
    </div>
  );
}
