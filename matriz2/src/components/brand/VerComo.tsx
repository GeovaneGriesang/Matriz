"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { definirVerComoAction } from "@/server/actions/verComo";

/** As combinações oferecidas: perfil × ser ou não do câmpus Venâncio Aires (o único câmpus com tela própria hoje). */
const OPCOES = [
  { valor: "", rotulo: "Super-admin (normal)" },
  { valor: "ADMIN|va", rotulo: "Administrador, de Venâncio Aires" },
  { valor: "ADMIN|outro", rotulo: "Administrador, de outro câmpus" },
  { valor: "PADRAO|va", rotulo: "Padrão, de Venâncio Aires" },
  { valor: "PADRAO|outro", rotulo: "Padrão, de outro câmpus" },
];

/** O seletor "Ver como", só para o super-admin. Ao trocar, volta para o Início, porque a tela aberta pode não existir no outro perfil. */
export function SeletorVerComo({ atual }: { atual: string }) {
  const router = useRouter();
  const [mudando, setMudando] = useState(false);
  return (
    <label className="flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-400" title="Ver o sistema como outro perfil e câmpus veem, sem mudar nenhuma conta">
      Ver como
      <select
        value={atual}
        disabled={mudando}
        onChange={async (e) => {
          setMudando(true);
          await definirVerComoAction(e.target.value);
          setMudando(false);
          router.push("/");
          router.refresh();
        }}
        className="rounded border border-neutral-300 bg-white px-1.5 py-1 text-xs text-neutral-800 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
      >
        {OPCOES.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.rotulo}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Botão da faixa do topo para sair da simulação. */
export function VoltarDoVerComo() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await definirVerComoAction("");
        router.refresh();
      }}
      className="rounded border border-orange-400 bg-white px-2 py-0.5 text-xs font-semibold text-orange-900 hover:bg-orange-100 dark:bg-orange-950 dark:text-orange-100"
    >
      Voltar a ver como super-admin
    </button>
  );
}
