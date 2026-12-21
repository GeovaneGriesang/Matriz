import { temAcessoPleno } from "@/lib/permissoes";
import Link from "next/link";
import { InstitutoFederalMark } from "./InstitutoFederalMark";
import { ThemeToggle } from "./ThemeToggle";
import { SiteAbas, SiteNav } from "./SiteNav";
import { FerramentasDeSaida } from "@/components/FerramentasDeSaida";
import { TABLE_MAX_WIDTH } from "@/lib/layoutWidths";
import { getAdminSession } from "@/server/auth/session";
import { logoutAction } from "@/server/actions/adminAuth";
import { carregarAjustesDeTelas } from "@/server/queries/ajustesDeTelas";
import { quantosAvisosNovos } from "@/server/avisos/avisos";
import { RoboAzul } from "@/components/icons/RoboAzul";
import { SeletorVerComo, VoltarDoVerComo } from "./VerComo";
import { descreverVerComo, gravarVerComo } from "@/lib/verComo";

const LINK_CLASS = "text-sm text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100";

/**
 * As telas de Consulta/Comparativo/Evasão/Simulador/Dados importados exigem login
 * desde 2026-09-05 (vêm de exportações da MDO, não podem ficar públicas — ver
 * comentário no topo de `schema.prisma`). Por isso esta navegação só aparece para
 * quem tem acesso pleno (admin ou super-admin); anônimo e usuário `PADRAO` veem só
 * a marca e um convite para entrar, sem anunciar telas que não vão conseguir abrir.
 */
export async function SiteHeader() {
  const usuario = await getAdminSession();
  const acessoPleno = usuario && temAcessoPleno(usuario.papel);
  // O super-admin vê todas as telas, então não precisa ler os ajustes.
  const ajustes = acessoPleno && usuario.papel !== "SUPER_ADMIN" ? await carregarAjustesDeTelas() : [];
  const avisosNovos = acessoPleno ? await quantosAvisosNovos(usuario) : 0;

  return (
    <header className="top-0 z-30 md:sticky print:static border-b border-neutral-200 bg-white px-4 py-3 sm:px-6 dark:border-neutral-800 dark:bg-neutral-950">
      <div className={`mx-auto flex ${TABLE_MAX_WIDTH} flex-wrap items-center gap-3`}>
        <Link href="/" className="flex items-center gap-3">
          <InstitutoFederalMark size={32} />
          <span className="flex flex-col">
            <span className="text-sm font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">Matriz Orçamentária RFEPCT</span>
            <span className="text-[11px] leading-tight text-neutral-500 dark:text-neutral-400">(Rede Federal de Educação Profissional, Científica e Tecnológica)</span>
          </span>
        </Link>
        {acessoPleno && (
          <div className="print:hidden">
            <SiteNav papel={usuario.papel} ajustes={ajustes} campus={usuario.campus} />
          </div>
        )}
        {usuario && !acessoPleno && (
          <nav className="print:hidden">
            <Link href="/admin/inicio" className={LINK_CLASS}>
              Painel
            </Link>
          </nav>
        )}
        {!usuario && (
          <nav className="print:hidden">
            <Link href="/admin/login" className={LINK_CLASS}>
              Entrar
            </Link>
          </nav>
        )}
        {usuario && (
          <div className="ml-auto flex items-center gap-3 text-sm print:hidden">
            {(usuario.papel === "SUPER_ADMIN" || usuario.vendoComo) && (
              <SeletorVerComo atual={usuario.vendoComo ? gravarVerComo(usuario.vendoComo.simulado) : ""} />
            )}
            {acessoPleno && (
              <Link
                href="/avisos"
                className="relative inline-flex items-center rounded-md p-1 hover:bg-blue-50 dark:hover:bg-blue-950"
                title={avisosNovos > 0 ? `Avisos do sistema: ${avisosNovos} novo(s)` : "Avisos do sistema: o que foi atualizado"}
              >
                <RoboAzul titulo="Avisos do sistema" />
                {avisosNovos > 0 && (
                  <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-blue-600 px-1 text-center text-[10px] font-bold leading-4 text-white">{avisosNovos > 99 ? "99+" : avisosNovos}</span>
                )}
              </Link>
            )}
            <Link
              href="/admin/conta"
              className="text-neutral-500 underline decoration-dotted hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
              title={`${usuario.email} · ver minha conta`}
            >
              {usuario.nome}
            </Link>
            <form action={logoutAction}>
              <button
                type="submit"
                className="rounded-md border border-neutral-300 px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                Sair
              </button>
            </form>
          </div>
        )}
        <div className="print:hidden">
          <ThemeToggle />
        </div>
      </div>
      {usuario?.vendoComo && (
        <div className={`mx-auto mt-3 flex ${TABLE_MAX_WIDTH} flex-wrap items-center gap-2 rounded-md bg-orange-100 px-3 py-1.5 text-sm text-orange-950 ring-1 ring-inset ring-orange-300 print:hidden dark:bg-orange-950/60 dark:text-orange-100 dark:ring-orange-800`}>
          <span>
            <strong>Ver como:</strong> você está vendo o sistema como <strong>{descreverVerComo(usuario.vendoComo.simulado, usuario.vendoComo.campusReal)}</strong>.
            Menu, telas e bloqueios são os desse perfil; nenhuma conta foi alterada, e o que você gravar agora vale com as permissões desse perfil.
          </span>
          <VoltarDoVerComo />
        </div>
      )}
      {usuario && (
        <div className={`mx-auto mt-2 flex ${TABLE_MAX_WIDTH} flex-wrap items-center justify-between gap-x-6 gap-y-2`}>
          {acessoPleno ? (
            <div className="print:hidden">
              <SiteAbas papel={usuario.papel} ajustes={ajustes} campus={usuario.campus} />
            </div>
          ) : null}
          <FerramentasDeSaida />
        </div>
      )}
    </header>
  );
}
