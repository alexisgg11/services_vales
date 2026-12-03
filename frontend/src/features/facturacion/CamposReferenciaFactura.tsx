import type { ClipboardEvent } from "react";
import { Field } from "@/components/formularios/campos";
import { Input } from "@/components/ui/input";
import type { Factura } from "@/lib/types";

export type ReferenciaFactura = Pick<Factura, "serie" | "numero">;

export function CamposReferenciaFactura({
  valor,
  onChange,
  paraAsociar = false,
}: {
  valor: ReferenciaFactura;
  onChange: (value: ReferenciaFactura) => void;
  paraAsociar?: boolean;
}) {
  const patronSerie = paraAsociar ? "F[A-Z0-9]{3}" : "[A-Z0-9]{1,8}";
  const patronNumero = paraAsociar ? "(?!0+$)[0-9]{1,8}" : "[A-Z0-9]{1,15}";

  function pegarReferencia(evento: ClipboardEvent<HTMLInputElement>) {
    const texto = evento.clipboardData.getData("text").trim().toUpperCase();
    const partes = /^([A-Z0-9]+)\s*[-‐‑‒–—−]\s*([A-Z0-9]+)$/u.exec(texto);
    if (!partes) return;

    const [, serie, numero] = partes;
    if (
      !new RegExp(`^${patronSerie}$`).test(serie) ||
      !new RegExp(`^${patronNumero}$`).test(numero)
    )
      return;

    evento.preventDefault();
    onChange({ serie, numero });
  }

  return (
    <div className="factura-referencia">
      <Field label="Serie">
        <Input
          value={valor.serie}
          onChange={(e) =>
            onChange({ ...valor, serie: e.target.value.toUpperCase() })
          }
          onPaste={pegarReferencia}
          placeholder="F001"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          maxLength={paraAsociar ? 4 : 8}
          pattern={patronSerie}
          title={
            paraAsociar ? "Usa F seguida de tres letras o números." : undefined
          }
          required
        />
      </Field>
      <span aria-hidden="true">-</span>
      <Field label="Número">
        <Input
          value={valor.numero}
          onChange={(e) =>
            onChange({ ...valor, numero: e.target.value.toUpperCase() })
          }
          onPaste={pegarReferencia}
          placeholder="00002"
          inputMode={paraAsociar ? "numeric" : undefined}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          maxLength={paraAsociar ? 8 : 15}
          pattern={patronNumero}
          title={
            paraAsociar
              ? "Ingresa un número positivo de hasta ocho dígitos."
              : undefined
          }
          required
        />
      </Field>
    </div>
  );
}
