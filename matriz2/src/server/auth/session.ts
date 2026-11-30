import { podeVerTelaDoCampus } from "@/lib/campusDoUsuario";
import { lerVerComo, VER_COMO_COOKIE_NAME, type VerComo } from "@/lib/verComo";
import { podeGerirUsuarios, podeVerValores, temAcessoPleno } from "@/lib/permissoes";
import { randomBytes, createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import type { Papel } from "@prisma/client";
import { prisma } from "@/server/db/prisma";

/**
 * Sessão de administrador guardada no BANCO, não num cookie autocontido (o desenho
 * anterior desta sessão, com HMAC assinado). A diferença importa: um cookie
 * autocontido prova que foi emitido por nós, mas não pode ser revogado antes de
 * expirar, nem listado, nem auditado, e o sistema precisa exatamente dessas três
 * coisas (sessões, auditoria, usuário e senha de verdade).
 *
 * O cookie carrega um token opaco de 32 bytes aleatórios. O banco guarda só o HASH
 * SHA-256 desse token, nunca o token em si: se o banco vazar, ninguém consegue
 * logar com o que está na tabela `Sessao`, precisa do valor original que só existe
 * no cookie do navegador de quem já está logado.
 */
const SESSION_COOKIE_NAME = "matriz2_admin_session";
const SESSION_DURATION_MS = 8 * 60 * 60 * 1000;

export const ADMIN_SESSION_COOKIE_NAME = SESSION_COOKIE_NAME;
export const ADMIN_SESSION_MAX_AGE_SECONDS = SESSION_DURATION_MS / 1000;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Cria a sessão no banco e devolve o token cru, para gravar no cookie. */
export async function criarSessao(usuarioId: number, ip?: string, userAgent?: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await prisma.sessao.create({
    data: {
      usuarioId,
      tokenHash: hashToken(token),
      expiraEm: new Date(Date.now() + SESSION_DURATION_MS),
      ip,
      userAgent,
    },
  });
  return token;
}

/**
 * Cria a sessão e já grava o cookie, lendo IP e user-agent da própria requisição.
 * Usada tanto pelo login comum quanto por `definirSenhaAction` (primeiro acesso e
 * recuperação também logam a pessoa direto, sem pedir a senha de novo).
 */
export async function abrirSessaoParaUsuario(usuarioId: number): Promise<void> {
  const cabecalhos = await headers();
  const ip = cabecalhos.get("x-forwarded-for")?.split(",")[0]?.trim();
  const userAgent = cabecalhos.get("user-agent") ?? undefined;
  const token = await criarSessao(usuarioId, ip, userAgent);

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_SESSION_MAX_AGE_SECONDS,
  });
}

export interface UsuarioLogado {
  id: number;
  email: string;
  nome: string;
  papel: Papel;
  precisaTrocarSenha: boolean;
  /** O nome do câmpus a que a pessoa pertence (ex.: "CAMPUS VENÂNCIO AIRES"), ou null. Abre as telas próprias do câmpus. */
  campus: string | null;
  /**
   * Presente quando um super-admin está usando "Ver como": `papel` e `campus` acima já são os da simulação (o que o resto do sistema
   * usa para menu, telas e bloqueios) e aqui ficam os verdadeiros, para a faixa do topo e para voltar.
   */
  vendoComo?: { simulado: VerComo; papelReal: Papel; campusReal: string | null };
}

/**
 * Server Components/Layouts: o usuário da sessão válida, ou `null`. Sessões
 * expiradas não são apagadas aqui (só filtradas) — quem limpa é o próprio login,
 * que remove as expiradas do mesmo usuário antes de criar uma nova.
 */
export async function getAdminSession(): Promise<UsuarioLogado | null> {
  const real = await getSessaoReal();
  if (!real || real.papel !== "SUPER_ADMIN") return real;
  // "Ver como": só o super-admin de verdade usa, e o cookie só muda o que ele vê, nunca dá mais acesso do que ele já tem.
  const simulado = lerVerComo((await cookies()).get(VER_COMO_COOKIE_NAME)?.value);
  if (!simulado) return real;
  return {
    ...real,
    papel: simulado.papel,
    campus: simulado.campus === "proprio" ? real.campus : simulado.campus,
    vendoComo: { simulado, papelReal: real.papel, campusReal: real.campus },
  };
}

/** A sessão como ela é, sem o "Ver como": para as ações que ligam e desligam a simulação. */
export async function getSessaoReal(): Promise<UsuarioLogado | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const sessao = await prisma.sessao.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      usuario: {
        select: { id: true, email: true, nome: true, papel: true, ativo: true, precisaTrocarSenha: true, unidade: { select: { nome: true } } },
      },
    },
  });
  if (!sessao || sessao.expiraEm <= new Date() || !sessao.usuario.ativo) return null;

  return {
    id: sessao.usuario.id,
    email: sessao.usuario.email,
    nome: sessao.usuario.nome,
    papel: sessao.usuario.papel,
    precisaTrocarSenha: sessao.usuario.precisaTrocarSenha,
    campus: sessao.usuario.unidade?.nome ?? null,
  };
}

/** Apaga a sessão do banco (não só o cookie) — é o que torna o token inútil de imediato. */
export async function apagarSessaoAtual(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    await prisma.sessao.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
}

/** Route Handlers: retorna uma resposta 401 se não autenticado, ou `null` se ok. */
export async function requireAdminSessionOrResponse(): Promise<NextResponse | null> {
  const usuario = await getAdminSession();
  if (!usuario) {
    return NextResponse.json({ errorMessage: "Não autenticado." }, { status: 401 });
  }
  return null;
}

/**
 * Layouts de páginas admin: redireciona para o login se não houver sessão válida.
 * Com sessão válida mas senha gerada (criação de conta ou reset por um super-admin),
 * força a ida para `/admin/conta` antes de deixar entrar em qualquer outra tela — a
 * própria página de troca de senha é a única exceção, para não virar um loop.
 */
export async function requireAdminOrRedirect(nextPath: string): Promise<UsuarioLogado> {
  const usuario = await getAdminSession();
  if (!usuario) {
    redirect(`/admin/login?next=${encodeURIComponent(nextPath)}`);
  }
  if (usuario.precisaTrocarSenha && nextPath !== "/admin/conta") {
    redirect("/admin/conta?trocaObrigatoria=1");
  }
  return usuario;
}

/** Páginas só de super-admin (gestão de usuários, auditoria). */
export async function requireSuperAdminOrRedirect(nextPath: string): Promise<UsuarioLogado> {
  const usuario = await requireAdminOrRedirect(nextPath);
  if (usuario.papel !== "SUPER_ADMIN") {
    redirect("/admin/orcamento");
  }
  return usuario;
}

/** Tela Usuários: administrador e super-admin (o administrador só age sobre contas de perfil padrão). */
export async function requireGestorDeUsuariosOrRedirect(nextPath: string): Promise<UsuarioLogado> {
  const usuario = await requireAdminOrRedirect(nextPath);
  if (!podeGerirUsuarios(usuario.papel)) {
    redirect("/admin/inicio");
  }
  return usuario;
}

/**
 * Telas que vêm de dados da MDO (Consulta, Comparativo, Evasão, Simulador, Dados
 * importados, Correção manual): decisão de 2026-09-05, exigem admin ou super-admin.
 * Usuário `PADRAO` existe, mas por enquanto não enxerga nenhuma delas — ver
 * `/admin/inicio` e o comentário no topo de `schema.prisma`.
 */
export async function requireAcessoPlenoOrRedirect(nextPath: string): Promise<UsuarioLogado> {
  const usuario = await requireAdminOrRedirect(nextPath);
  if (!temAcessoPleno(usuario.papel)) {
    redirect("/admin/inicio");
  }
  return usuario;
}

/** Telas de Valores recebidos e Correção manual: o administrador vê (sem alterar); o usuário PADRAO não entra. */
export async function requireInformarValoresOrRedirect(nextPath: string): Promise<UsuarioLogado> {
  const usuario = await requireAdminOrRedirect(nextPath);
  if (!podeVerValores(usuario.papel)) {
    redirect("/admin/inicio");
  }
  return usuario;
}

/**
 * Telas de um câmpus (ex.: o orçamento do município de Venâncio Aires): abrem só para quem pertence ao câmpus, definido no cadastro
 * de usuários, e para o super-admin. Ao contrário das demais telas, o bloqueio vale também pelo endereço, não só no menu.
 */
export async function requireTelaDoCampusOrRedirect(nextPath: string, campus: string): Promise<UsuarioLogado> {
  const usuario = await requireAdminOrRedirect(nextPath);
  if (!podeVerTelaDoCampus(usuario.papel, usuario.campus, campus)) {
    redirect("/");
  }
  return usuario;
}
