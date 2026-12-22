import Link from "next/link";
import type { Papel } from "@prisma/client";
import type { UsuarioLogado } from "@/server/auth/session";

const RANQUE: Record<Papel, number> = { PADRAO: 0, ADMIN: 1, SUPER_ADMIN: 2 };

/**
 * Cabeçalho comum às telas administrativas: navegação entre as telas (algumas
 * exigem admin ou super-admin, outras só super-admin) e o link para "Minha
 * conta". Existe para não repetir essa barra em cada página.
 */
export function AdminHeader({ usuario, atual }: { usuario: UsuarioLogado; atual: string }) {
  const links: { href: string; rotulo: string; minimo: Papel }[] = [
    { href: "/admin/orcamento", rotulo: "Correção manual", minimo: "ADMIN" },
    { href: "/admin/valores-recebidos", rotulo: "Valores recebidos", minimo: "ADMIN" },
    { href: "/admin/usuarios", rotulo: "Usuários", minimo: "ADMIN" },
    { href: "/admin/telas-por-perfil", rotulo: "Telas por perfil", minimo: "SUPER_ADMIN" },
    { href: "/admin/auditoria", rotulo: "Auditoria", minimo: "SUPER_ADMIN" },
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 dark:border-neutral-800">
        <nav aria-label="Administração" className="flex flex-wrap items-center gap-x-1">
          {links
            .filter((l) => RANQUE[usuario.papel] >= RANQUE[l.minimo])
            .map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={atual === l.href ? "page" : undefined}
                className={`-mb-px border-b-[3px] px-3 py-1.5 text-sm ${
                  atual === l.href
                    ? "border-if-green font-semibold text-neutral-900 dark:text-neutral-100"
                    : "border-transparent text-neutral-600 hover:border-neutral-300 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
                }`}
              >
                {l.rotulo}
              </Link>
            ))}
        </nav>
        {/* Nome e "Sair" já aparecem no cabeçalho principal (`SiteHeader`, em toda
            página, não só nas administrativas): repetir aqui era duplicado. Só
            "Minha conta" fica, por ser um link que não existe lá em cima. */}
        <Link href="/admin/conta" className="pb-1.5 text-sm text-neutral-600 underline hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100">
          Minha conta
        </Link>
      </div>
    </div>
  );
}
