"use client";

import { Selo } from "@/components/Marcacoes";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Papel } from "@prisma/client";
import { ITEM_INICIO, areasDoCabecalho, itemAtivo, type AjusteDeTela } from "@/lib/menu";

interface Perfil {
  papel: Papel;
  ajustes: AjusteDeTela[];
  campus: string | null;
}

const areaClasse = (ligado: boolean) =>
  `rounded-md px-2.5 py-1.5 text-sm font-medium ${ligado ? "bg-if-green text-white" : "text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"}`;

/**
 * As áreas do sistema, um clique cada. O texto vem de `lib/menu.ts`, o mesmo da página inicial, e o que cada perfil vê sai de `gruposVisiveis`.
 * As telas de cada área aparecem como abas, em `SiteAbas`.
 */
export function SiteNav({ papel, ajustes, campus }: Perfil) {
  const ativo = itemAtivo(usePathname());
  return (
    <nav className="flex flex-wrap items-center gap-1">
      <Link href={ITEM_INICIO.href} aria-current={ativo?.href === "/" ? "page" : undefined} className={areaClasse(ativo?.href === "/")}>
        {ITEM_INICIO.rotulo}
      </Link>
      {areasDoCabecalho(papel, ajustes, campus).map((g) => {
        const destino = g.itens.find((i) => i.href === g.entrada) ?? g.itens[0]!;
        const aberta = g.itens.some((i) => i.href === ativo?.href);
        return (
          <Link key={g.id} href={destino.href} title={g.pergunta} aria-current={aberta ? "true" : undefined} className={areaClasse(aberta)}>
            {g.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}

/** As telas da área aberta. Área com uma tela só não mostra abas. */
export function SiteAbas({ papel, ajustes, campus }: Perfil) {
  const ativo = itemAtivo(usePathname());
  const area = areasDoCabecalho(papel, ajustes, campus).find((g) => g.itens.some((i) => i.href === ativo?.href));
  if (!area || area.itens.length < 2) return null;
  return (
    <nav aria-label={area.rotulo} className="flex flex-wrap gap-x-1 border-b border-neutral-200 text-sm dark:border-neutral-800">
      {area.itens.map((item) => {
        const esta = item.href === ativo?.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            title={item.descricao}
            aria-current={esta ? "page" : undefined}
            className={`-mb-px border-b-[3px] px-3 py-1.5 ${esta ? "border-if-green font-semibold text-neutral-900 dark:text-neutral-100" : "border-transparent text-neutral-600 hover:border-neutral-300 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"}`}
          >
            {item.curto ?? item.rotulo}
            {item.marca && <Selo marca={item.marca} />}
          </Link>
        );
      })}
    </nav>
  );
}
