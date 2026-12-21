import Link from "next/link";
import { prisma } from "@/server/db/prisma";
import { requireAcessoPlenoOrRedirect } from "@/server/auth/session";
import { destaqueNaFrente, ehCampusDestaque } from "@/lib/destaque";
import { nomeCurtoDoCampus, SeletorDeContexto } from "@/components/SeletorDeContexto";
import { CICLO_QUE_CONTRIBUI } from "@/server/queries/cursosCampus";
import { analisarCiclo, periodoDoCiclo } from "@/lib/mdo/valorAluno";
import { porDiaLetivo } from "@/lib/mdo/diaLetivo";
import { LinhaDeCurso } from "@/app/consulta/valor-do-aluno/LinhaDeCurso";

export const dynamic = "force-dynamic";

interface Busca {
  ano?: string;
  instituicao?: string;
  campus?: string;
}

const reais = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const inteiro = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const n = (v: unknown) => Number(v ?? 0);
const data = (d: Date | null) => (d ? d.toISOString().slice(0, 7).split("-").reverse().join("/") : "-");

export default async function CursosPage({ searchParams }: { searchParams: Promise<Busca> }) {
  const superAdmin = (await requireAcessoPlenoOrRedirect("/cursos")).papel === "SUPER_ADMIN";
  const params = await searchParams;
  const ano = Number(params.ano) || 2027;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-6 py-12">
      <header className="flex flex-col gap-4">
        <h1 className="text-3xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">Cursos</h1>
      </header>
      <DoCampus params={params} ano={ano} superAdmin={superAdmin} />
    </main>
  );
}

function Ajuda({ children }: { children: React.ReactNode }) {
  return (
    <details className="text-sm text-neutral-600 dark:text-neutral-400">
      <summary className="cursor-pointer text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100">? Como ler</summary>
      <div className="mt-2 flex flex-col gap-2">{children}</div>
    </details>
  );
}

const CABECALHO = "border-b border-neutral-300 text-left text-xs text-neutral-500 dark:border-neutral-700";

async function DoCampus({ params, ano, superAdmin }: { params: Busca; ano: number; superAdmin: boolean }) {
  const instituicoes = await prisma.instituicao.findMany({ orderBy: { sigla: "asc" }, select: { id: true, sigla: true, nome: true } }).then((l) => destaqueNaFrente(l, (i) => i.sigla));
  const instituicao = instituicoes.find((i) => i.sigla === (params.instituicao ?? "IFSUL")) ?? instituicoes[0];
  if (!instituicao) return <p className="text-neutral-600">Nenhum dado carregado.</p>;

  const [ciclos, parametros, anos] = await Promise.all([
    prisma.distribuicaoCiclo.findMany({ where: { ano, unidade: { instituicaoId: instituicao.id }, ...CICLO_QUE_CONTRIBUI }, include: { unidade: { select: { id: true, nome: true } } } }),
    prisma.parametrosParticipacao.findUnique({ where: { ano_instituicaoId: { ano, instituicaoId: instituicao.id } } }),
    prisma.distribuicaoCiclo.findMany({ where: { unidade: { instituicaoId: instituicao.id } }, distinct: ["ano"], select: { ano: true }, orderBy: { ano: "desc" } }),
  ]);
  const periodo = parametros ? { inicio: parametros.periodoInicio, fim: parametros.periodoFim } : periodoDoCiclo(ano);

  const unidades = [...new Map(ciclos.map((c) => [c.unidade.id, c.unidade])).values()].sort(
    (a, b) => Number(ehCampusDestaque(b.nome)) - Number(ehCampusDestaque(a.nome)) || a.nome.localeCompare(b.nome, "pt-BR"),
  );
  const campus = unidades.find((u) => u.id === Number(params.campus)) ?? unidades[0];
  const base = (extra: string) => `/cursos?ano=${ano}&instituicao=${encodeURIComponent(instituicao.sigla)}${extra}`;

  // Um grupo por curso em cada câmpus: o mesmo agrupamento serve para a tabela e para a comparação entre câmpus.
  const grupos = new Map<string, { chave: string; rotulo: string; unidadeId: number; alunos: number; valor: number; anoCheioSoma: number; alunosAnoCheio: number; turmas: typeof ciclos }>();
  for (const c of ciclos) {
    const oferta = c.tipoOferta && c.tipoOferta !== "NÃO SE APLICA" ? ` (${c.tipoOferta.toLowerCase()})` : "";
    const chave = `${c.curso}|${c.tipoOferta ?? ""}|${c.repasse}`;
    const id = `${c.unidadeId}|${chave}`;
    const g = grupos.get(id) ?? { chave, rotulo: `${c.curso}${oferta}${c.repasse === "PRESENCIAL" ? "" : `, ${c.repasse.replace("_", " ")}`}`, unidadeId: c.unidadeId, alunos: 0, valor: 0, anoCheioSoma: 0, alunosAnoCheio: 0, turmas: [] };
    const alunos = n(c.qtdAlunosMatriz);
    const analise = analisarCiclo(
      { inicio: c.inicio, termino: c.termino, jubilamento: c.jubilamento, chMinimaMec: c.chMinimaMec, cargaHoraria: c.cargaHoraria, chMatriz: c.chMatriz, peso: c.pesoCursoMatriz ? n(c.pesoCursoMatriz) : null, alunos: c.qtdAlunosMatriz ? alunos : null, matriculaTotal: n(c.matriculaTotal), valorReais: n(c.valorReais), valorMatricula: c.valorAluno ? n(c.valorAluno) : null, agropecuaria: c.agropecuaria },
      periodo,
    );
    g.alunos += alunos;
    g.valor += n(c.valorReais);
    if (analise && alunos > 0) {
      g.anoCheioSoma += analise.valorAnoCheioPorAluno * alunos;
      g.alunosAnoCheio += alunos;
    }
    g.turmas.push(c);
    grupos.set(id, g);
  }
  const todos = [...grupos.values()].filter((g) => g.valor > 0);
  const doCampus = todos.filter((g) => g.unidadeId === campus?.id).sort((a, b) => b.valor - a.valor);
  const total = doCampus.reduce((s, g) => s + g.valor, 0);
  const alunos = doCampus.reduce((s, g) => s + g.alunos, 0);
  const nomeDe = new Map(unidades.map((u) => [u.id, nomeCurtoDoCampus(u.nome)]));
  const porAluno = (g: { valor: number; alunos: number }) => (g.alunos > 0 ? g.valor / g.alunos : 0);

  return (
    <>
      <SeletorDeContexto
        anos={anos.map((a) => ({ ano: a.ano, href: `/cursos?ano=${a.ano}&instituicao=${encodeURIComponent(instituicao.sigla)}${campus ? `&campus=${campus.id}` : ""}` }))}
        anoEscolhido={ano}
        instituicao={{ instituicoes, sigla: instituicao.sigla, urlPorSigla: Object.fromEntries(instituicoes.map((i) => [i.sigla, `/cursos?ano=${ano}&instituicao=${encodeURIComponent(i.sigla)}`])) }}
        campus={campus ? { escolhido: campus.id, opcoes: unidades.map((u) => ({ id: u.id, nome: u.nome, href: base(`&campus=${u.id}`) })) } : undefined}
      />

      {!campus ? (
        <p className="text-neutral-600 dark:text-neutral-400">{instituicao.sigla} não tem turmas carregadas em {ano}.</p>
      ) : (
        <>
          <p className="text-lg text-neutral-700 dark:text-neutral-300">
            <strong className="text-neutral-900 dark:text-neutral-100">{reais.format(total)}</strong> para {inteiro.format(alunos)} alunos em {doCampus.length} cursos.
          </p>

          <div className="tabela-rolavel">
            <table className="w-full text-sm">
              <thead className={CABECALHO}>
                <tr>
                  <th className="px-3 py-2 font-medium">Curso</th>
                  <th className="px-3 py-2 text-right font-medium">Alunos</th>
                  <th className="px-3 py-2 text-right font-medium">Valor no ano</th>
                  <th className="px-3 py-2 text-right font-medium">Um aluno vale</th>
                </tr>
              </thead>
              {doCampus.map((g) => {
                const anoCheio = g.alunosAnoCheio > 0 ? g.anoCheioSoma / g.alunosAnoCheio : 0;
                const noutros = todos.filter((o) => o.chave === g.chave && o.unidadeId !== g.unidadeId && o.alunos > 0).sort((a, b) => porAluno(b) - porAluno(a));
                return (
                  <LinhaDeCurso
                    key={g.chave}
                    rotulo={g.rotulo}
                    colunas={4}
                    manterCelulas
                    celulas={
                      <>
                        <td className="px-3 py-2 text-right tabular-nums">{inteiro.format(g.alunos)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{reais.format(g.valor)}</td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums">{g.alunos > 0 ? reais.format(porAluno(g)) : "-"}</td>
                      </>
                    }
                    detalhe={
                      <div className="flex flex-col gap-4" data-sem-ferramentas>
                        {anoCheio > 0 && (
                          <p className="text-neutral-700 dark:text-neutral-300">
                            Cursando o ano inteiro, um aluno vale <strong>{reais.format(anoCheio)}</strong>, ou <strong>{reais.format(porDiaLetivo(anoCheio))}</strong> por dia letivo.
                          </p>
                        )}
                        <div className="grid gap-6 md:grid-cols-2">
                          <table className="w-full self-start text-xs">
                            <thead className={CABECALHO}>
                              <tr>
                                <th className="py-1.5 pr-3 font-medium">Turma</th>
                                <th className="px-3 py-1.5 text-right font-medium">Alunos</th>
                                <th className="py-1.5 pl-3 text-right font-medium">Valor</th>
                              </tr>
                            </thead>
                            <tbody>
                              {[...g.turmas].sort((a, b) => (a.inicio?.getTime() ?? 0) - (b.inicio?.getTime() ?? 0)).map((t) => (
                                <tr key={t.id}>
                                  <td className="py-1 pr-3">{data(t.inicio)} a {data(t.termino)}</td>
                                  <td className="px-3 py-1 text-right tabular-nums">{inteiro.format(n(t.qtdAlunosMatriz))}</td>
                                  <td className="py-1 pl-3 text-right tabular-nums">{reais.format(n(t.valorReais))}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          {noutros.length > 0 && (
                            <table className="w-full self-start text-xs">
                              <thead className={CABECALHO}>
                                <tr>
                                  <th className="py-1.5 pr-3 font-medium">Mesmo curso em outro câmpus</th>
                                  <th className="px-3 py-1.5 text-right font-medium">Alunos</th>
                                  <th className="py-1.5 pl-3 text-right font-medium">Um aluno vale</th>
                                </tr>
                              </thead>
                              <tbody>
                                {noutros.map((o) => (
                                  <tr key={o.unidadeId}>
                                    <td className="py-1 pr-3">{nomeDe.get(o.unidadeId)}</td>
                                    <td className="px-3 py-1 text-right tabular-nums">{inteiro.format(o.alunos)}</td>
                                    <td className="py-1 pl-3 text-right tabular-nums">{reais.format(porAluno(o))}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          )}
                        </div>
                        {superAdmin && (
                          <Link href={`/consulta/valor-do-aluno?ano=${ano}&instituicao=${encodeURIComponent(instituicao.sigla)}&campus=${campus.id}`} className="self-start text-xs text-neutral-500 underline">
                            Ver a conta fator por fator
                          </Link>
                        )}
                      </div>
                    }
                  />
                );
              })}
            </table>
          </div>

          <Ajuda>
            <p>Um aluno vale: o valor do curso dividido pelos alunos dele neste ano. Turmas que começam ou terminam no meio do ano rendem só os dias que caem nele.</p>
            <p>Por dia letivo: o valor do ano inteiro dividido por 200. A matriz não paga por dia de aula, é só uma forma de ler.</p>
            <p>Os valores são do bloco Funcionamento, antes do Piso Mínimo por câmpus.</p>
          </Ajuda>
        </>
      )}
    </>
  );
}
