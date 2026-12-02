"use client";

import { useEffect, useState, type InputHTMLAttributes } from "react";

/**
 * Campo de número que deixa apagar e digitar à vontade, com vírgula ou ponto. O valor só passa adiante quando o texto é um número dentro dos limites; enquanto a
 * pessoa digita (campo vazio, "0," ou um número ainda fora do limite), o texto fica como está. Ao sair do campo, um texto que não serve
 * volta ao último valor aceito, e um número fora dos limites é trazido para o limite mais próximo.
 */
export function CampoNumero({
  valor,
  aoMudar,
  min,
  max,
  inteiro = false,
  vazioAceito = false,
  ...resto
}: {
  valor: number | undefined;
  aoMudar: (v: number | undefined) => void;
  min: number;
  max: number;
  /** Arredonda para inteiro (anos, alunos). */
  inteiro?: boolean;
  /** O campo vazio é uma resposta válida (passa `undefined`). */
  vazioAceito?: boolean;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "min" | "max" | "type" | "inputMode">) {
  const [texto, setTexto] = useState(mostrar(valor));

  // Quando o valor muda por fora (outro campo recalculou, cenário carregado), o texto acompanha.
  useEffect(() => {
    setTexto((t) => (lerNumero(t) === valor || (valor === undefined && t.trim() === "") ? t : mostrar(valor)));
  }, [valor]);

  function interpretar(t: string): number | undefined | null {
    if (t.trim() === "") return vazioAceito ? undefined : null;
    const n = lerNumero(t);
    if (n === undefined) return null;
    return inteiro ? Math.round(n) : n;
  }

  return (
    <input
      {...resto}
      type="text"
      inputMode={inteiro ? "numeric" : "decimal"}
      autoComplete="off"
      value={texto}
      onChange={(e) => {
        setTexto(e.target.value);
        const n = interpretar(e.target.value);
        if (n === undefined) aoMudar(undefined);
        else if (n !== null && n >= min && n <= max) aoMudar(n);
      }}
      onBlur={(e) => {
        const n = interpretar(texto);
        if (n === null) setTexto(mostrar(valor));
        else if (n !== undefined && (n < min || n > max)) {
          const limitado = Math.min(max, Math.max(min, n));
          aoMudar(limitado);
          setTexto(mostrar(limitado));
        }
        resto.onBlur?.(e);
      }}
    />
  );
}

/** Com vírgula, como se escreve em português. */
function mostrar(v: number | undefined): string {
  return v === undefined ? "" : String(v).replace(".", ",");
}

function lerNumero(t: string): number | undefined {
  const n = Number(t.trim().replace(",", "."));
  return t.trim() !== "" && Number.isFinite(n) ? n : undefined;
}
