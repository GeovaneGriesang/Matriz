import Link from "next/link";
import { prisma } from "@/server/db/prisma";
import { requireAcessoPlenoOrRedirect } from "@/server/auth/session";
import { destaqueNaFrente, ehCampusDestaque } from "@/lib/destaque";
import { nomeCurtoDoCampus, SeletorDeContexto } from "@/components/SeletorDeContexto";
import { CICLO_QUE_CONTRIBUI } from "@/server/queries/cursosCampus";
import { chaveDoCatalogo } from "@/server/queries/contextoSimulador";
import { analisarCiclo, periodoDoCiclo } from "@/lib/mdo/valorAluno";
import { valorDoCurso } from "@/lib/mdo/valorDoCurso";
import { porDiaLetivo } from "@/lib/mdo/diaLetivo";
import { LinhaDeCurso } from "@/app/consulta/valor-do-aluno/LinhaDeCurso";

export const dynamic = "force-dynamic";

interface Busca {
  aba?: string;
  ano?: string;
  instituicao?: string;
  campus?: string;
  q?: string;
}

const reais = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const inteiro = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const n = (v: unknown) => Number(v ?? 0);
const data = (d: Date | null) => (d ? d.toISOString().slice(0, 7).split("-").reverse().join("/") : "-");

export default async function CursosPage({ searchParams }: { searchParams: Promise<Busca> }) {
  await requireAcessoPlenoOrRedirect("/cursos");
  const params = await searchParams;
  const aba = params.aba === "catalogo" ? "catalogo" : "campus";
  const ano = Number(params.ano) || 2027;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-6 py-12">
      <header className="flex flex-col gap-4">
        <h1 className="text-3xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">Cursos</h1>
        <nav className="flex gap-6 border-b border-neutral-200 text-sm dark:border-neutral-800">
          <Aba href={`/cursos?ano=${ano}`} ativa={aba === "campus"}>
            No câmpus
          </Aba>
          <Aba href={`/cursos?aba=catalogo&ano=${ano}`} ativa={aba === "catalogo"}>
            Curso novo
          </Aba>
        </nav>
      </header>
      {aba === "campus" ? <DoCampus params={params} ano={ano} /> : <DoCatalogo q={params.q?.trim() ?? ""} ano={ano} />}
    </main>
  );
}

function Aba({ href, ativa, children }: { href: string; ativa: boolean; children: string }) {
  return (
    <Link href={href} aria-current={ativa ? "page" : undefined} className={`-mb-px border-b-2 pb-2 ${ativa ? "border-if-green font-semibold text-neutral-900 dark:text-neutral-100" : "border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100"}`}>
      {children}
    </Link>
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

async function DoCampus({ params, ano }: { params: Busca; ano: number }) {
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
                        <Link href={`/consulta/valor-do-aluno?ano=${ano}&instituicao=${encodeURIComponent(instituicao.sigla)}&campus=${campus.id}`} className="self-start text-xs text-neutral-500 underline">
                          Ver a conta fator por fator
                        </Link>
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

async function DoCatalogo({ q, ano }: { q: string; ano: number }) {
  const referencia = (await prisma.pesoEfetivoCurso.aggregate({ _max: { anoReferencia: true } }))._max.anoReferencia;
  const [linhas, ciclos] =
    q && referencia
      ? await Promise.all([
          prisma.pesoEfetivoCurso.findMany({ where: { anoReferencia: referencia, curso: { contains: q } }, orderBy: [{ ciclosObservados: "desc" }, { curso: "asc" }], take: 40 }),
          prisma.distribuicaoCiclo.findMany({ where: { ano: referencia, repasse: "PRESENCIAL", valorAluno: { gt: 0 }, unidade: { instituicao: { sigla: "IFSUL" } } }, select: { valorAluno: true } }),
        ])
      : [[], []];
  // O valor de uma matrícula presencial mais comum entre as turmas do IFSul.
  const vezes = new Map<number, number>();
  for (const c of ciclos) vezes.set(n(c.valorAluno), (vezes.get(n(c.valorAluno)) ?? 0) + 1);
  const valorMatricula = [...vezes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;

  return (
    <>
      <form method="get" className="flex gap-2">
        <input type="hidden" name="aba" value="catalogo" />
        <input type="hidden" name="ano" value={ano} />
        <input name="q" defaultValue={q} placeholder="Nome do curso, ex.: enfermagem" aria-label="Nome do curso" className="w-full max-w-md rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900" />
        <button type="submit" className="rounded-md bg-if-green px-4 py-2 text-sm font-medium text-white">
          Buscar
        </button>
      </form>

      {q && linhas.length === 0 && <p className="text-sm text-neutral-600 dark:text-neutral-400">Nenhum curso com esse nome.</p>}

      {linhas.length > 0 && (
        <div className="tabela-rolavel">
          <table className="w-full text-sm">
            <thead className={CABECALHO}>
              <tr>
                <th className="px-3 py-2 font-medium">Curso</th>
                <th className="px-3 py-2 font-medium">Tipo</th>
                <th className="px-3 py-2 text-right font-medium">Um aluno, curso inteiro</th>
              </tr>
            </thead>
            {linhas.map((l) => {
              const v = valorDoCurso({ tipoCurso: l.tipoCurso, tipoOferta: l.tipoOferta, chMinimaMec: l.chMinimaMec, pesoEfetivo: n(l.pesoEfetivo), valorMatriculaPresencial: valorMatricula, repasse: "PRESENCIAL" });
              const oferta = l.tipoOferta !== "*" && l.tipoOferta !== "NÃO SE APLICA" ? `, ${l.tipoOferta.toLowerCase()}` : "";
              return (
                <LinhaDeCurso
                  key={l.id}
                  rotulo={l.curso === "*" ? "Qualquer curso FIC fora do catálogo" : l.curso}
                  colunas={3}
                  manterCelulas
                  celulas={
                    <>
                      <td className="px-3 py-2 text-neutral-600 dark:text-neutral-400">{l.tipoCurso}{oferta}</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">{reais.format(v.valorPorAlunoNoCurso)}</td>
                    </>
                  }
                  detalhe={
                    <div className="flex flex-col gap-2 text-neutral-700 dark:text-neutral-300">
                      <p>
                        Peso <strong>{decimal.format(n(l.pesoEfetivo))}</strong>, {inteiro.format(v.chMatriz)} h que valem na matriz (mínima do MEC: {inteiro.format(l.chMinimaMec)} h).
                      </p>
                      <Link href={`/simulador/novo-curso?curso=${encodeURIComponent(chaveDoCatalogo(l))}`} className="self-start font-medium text-if-green underline">
                        Simular a abertura deste curso
                      </Link>
                    </div>
                  }
                />
              );
            })}
          </table>
        </div>
      )}

      <Ajuda>
        <p>Um aluno, curso inteiro: o que a matriz paga, em média, por quem faz o curso presencial do início ao fim, sem evadir.</p>
        <p>É um valor de referência, não o que o câmpus recebe.</p>
      </Ajuda>
    </>
  );
}
