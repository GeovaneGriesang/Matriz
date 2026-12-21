import type { ReactNode } from "react";

/**
 * A explicação de uma tela, num quadro fechado: uma frase no topo, depois o resultado, e o resto aqui (revisão de 2026-11-04). O sistema continua didático: a
 * explicação e o exemplo estão a um clique, sem empurrar os números para baixo.
 */
export function ComoLerEstaTela({ children, titulo = "? Como ler" }: { children: ReactNode; titulo?: string }) {
  return (
    <details className="text-sm">
      <summary className="cursor-pointer list-none text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100">{titulo}</summary>
      <div className="mt-2 flex flex-col gap-2 text-neutral-600 dark:text-neutral-400">{children}</div>
    </details>
  );
}
