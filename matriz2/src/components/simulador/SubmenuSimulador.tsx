"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

interface Aba {
  href: string;
  rotulo: string;
  descricao: string;
}

/**
 * "Onde o câmpus pode ganhar" junta três telas que respondiam à mesma pergunta (decisão de 2026-10-26: menos opções no menu):
 * comparar alternativas, ideias de cursos e horas que a MDO não paga, e indicadores e evasão. Cada aba continua no próprio
 * endereço, então links antigos e simulações salvas valem como antes.
 */
export const ABAS_ONDE_GANHAR: Aba[] = [
  { href: "/simulador/alternativas", rotulo: "Comparar alternativas", descricao: "curso novo, turma FIC, RAP, evasão e vagas, lado a lado" },
  { href: "/simulador/oportunidades", rotulo: "Ideias de cursos e horas não pagas", descricao: "que curso rende mais por vaga e onde há horas acima do teto" },
  { href: "/simulador", rotulo: "Indicadores e evasão", descricao: "quanto muda se a evasão cair ou a RAP e o IAPL mudarem de faixa" },
];

/**
 * "Quanto vale um curso" junta, do mesmo modo (2026-10-27), as três telas sobre um curso só: quanto ele vale, quanto rende
 * ano a ano se for aberto, e o integrado em 3 ou 4 anos. Desde 2026-11-04 o curso e o câmpus escolhidos vão junto de uma aba para a outra.
 */
export const ABAS_UM_CURSO: Aba[] = [
  { href: "/consulta/curso", rotulo: "Quanto vale um curso", descricao: "peso, carga horária mínima e quanto a MDO paga por um aluno que faz o curso inteiro" },
  { href: "/simulador/novo-curso", rotulo: "Curso novo, ano a ano", descricao: "quanto um curso novo rende do primeiro ingresso até todas as turmas em andamento" },
  { href: "/simulador/curso", rotulo: "Integrado: 3 ou 4 anos", descricao: "o repasse e a rotina (horas por dia, turnos, salas e professores) em 3 ou em 4 anos" },
];

/** As abas de dentro de uma tela ("Curso novo" e "Onde ganhar"), abaixo do título. */
export function SubmenuSimulador() {
  const pathname = usePathname();
  const busca = useSearchParams();
  const abas = [ABAS_UM_CURSO, ABAS_ONDE_GANHAR].find((g) => g.some((a) => a.href === pathname));
  if (!abas) return null;
  // Só as abas do mesmo curso levam a escolha junto; nas outras, cada aba tem filtros próprios.
  const levar = new URLSearchParams();
  if (abas === ABAS_UM_CURSO) for (const p of ["ano", "instituicao", "campus", "curso"]) { const v = busca.get(p); if (v) levar.set(p, v); }
  const sufixo = levar.toString() ? `?${levar.toString()}` : "";
  return (
    <div className="flex flex-wrap gap-1">
      {abas.map((a) => {
        const ativa = a.href === pathname;
        return (
          <Link
            key={a.href}
            href={`${a.href}${sufixo}`}
            aria-current={ativa ? "page" : undefined}
            title={a.descricao}
            className={`rounded-md px-3 py-1 text-sm ${ativa ? "bg-neutral-200 font-semibold text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100" : "text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100"}`}
          >
            {a.rotulo}
          </Link>
        );
      })}
    </div>
  );
}
