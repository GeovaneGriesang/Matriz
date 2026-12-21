import Link from "next/link";
import { PainelConfianca } from "@/components/Confianca";
import { ComoLerEstaTela } from "@/components/ComoLerEstaTela";
import { prisma } from "@/server/db/prisma";
import { TABLE_MAX_WIDTH } from "@/lib/layoutWidths";
import { PainelProcedencia } from "@/components/Procedencia";
import { ComparativoTabela } from "./ComparativoTabela";
import { OpcaoInformados } from "./OpcaoInformados";
import type { LinhaComparativoCampus, ReitoriaDoComparativo } from "./ComparativoTabelaCampus";
import { ExplicacaoBlocos, type ExemploBlocos } from "./ExplicacaoBlocos";
import { requireAcessoPlenoOrRedirect } from "@/server/auth/session";
import { ehCampusDestaque } from "@/lib/destaque";

export const dynamic = "force-dynamic";

const reais = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const doisDecimais = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const DESTAQUE = "IFSUL";

const CAMPOS_POR_CAMPUS = { unidadeId: true, vlMatrFinal: true, aePresencial: true, aeEad: true, aeRip: true } as const;

/** Os dois blocos que a MDO distribui por câmpus: Funcionamento (com o Piso Mínimo) e Assistência Estudantil (presencial, EAD e RIP). */
function blocosDoCampus(c: { vlMatrFinal: unknown; aePresencial: unknown; aeEad: unknown; aeRip: unknown }) {
  const n = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));
  return { funcionamento: n(c.vlMatrFinal), assistencia: n(c.aePresencial) + n(c.aeEad) + n(c.aeRip) };
}

interface Linha {
  sigla: string;
  nome: string;
  a: number;
  b: number;
  variacao: number;
  participacaoA: number | null;
  participacaoB: number | null;
  posicaoB: number | null;
}

export default async function ComparativoPage({
  searchParams,
}: {
  searchParams: Promise<{ bloco?: string; informados?: string }>;
}) {
  await requireAcessoPlenoOrRedirect("/comparativo");
  const params = await searchParams;
  // Por padrão os valores calculados mais, para o IFSul, o que os câmpus de fato receberam; `informados=0` mostra só os calculados.
  const comInformados = params.informados !== "0";
  const bloco = (["matriculas", "iqe", "ae", "totalSpo"] as const).includes(params.bloco as never)
    ? (params.bloco as "matriculas" | "iqe" | "ae" | "totalSpo")
    : "totalSpo";

  const registros = await prisma.comparativoInstitucional.findMany({
    include: { instituicao: { select: { sigla: true, nome: true } } },
    orderBy: { ano: "asc" },
  });

  if (registros.length === 0) {
    return (
      <main className={`mx-auto ${TABLE_MAX_WIDTH} px-6 py-16 lg:px-12`}>
        <h1 className="text-2xl font-semibold">Comparativo entre anos</h1>
        <p className="mt-3 text-neutral-600 dark:text-neutral-400">
          Depende dos relatórios da pasta &quot;03 - Indicadores&quot; da MDO, que ainda não foram carregados.
        </p>
      </main>
    );
  }

  const anos = Array.from(new Set(registros.map((r) => r.ano))).sort();
  const anoA = anos[0]!;
  const anoB = anos[anos.length - 1]!;

  const porSigla = new Map<string, { nome: string; [ano: number]: (typeof registros)[number] }>();
  for (const r of registros) {
    const atual = porSigla.get(r.instituicao.sigla) ?? { nome: r.instituicao.nome };
    atual[r.ano] = r;
    porSigla.set(r.instituicao.sigla, atual);
  }

  const linhas: Linha[] = Array.from(porSigla.entries())
    .map(([sigla, d]) => {
      const ra = d[anoA];
      const rb = d[anoB];
      const a = Number(ra?.[bloco] ?? 0);
      const b = Number(rb?.[bloco] ?? 0);
      return {
        sigla,
        nome: d.nome,
        a,
        b,
        variacao: a > 0 ? (b / a - 1) * 100 : Number.NaN,
        participacaoA: ra?.participacaoPercentual ? Number(ra.participacaoPercentual) : null,
        participacaoB: rb?.participacaoPercentual ? Number(rb.participacaoPercentual) : null,
        posicaoB: rb?.posicaoRede ?? null,
      };
    })
    .sort((x, y) => y.b - x.b);

  const totalA = linhas.reduce((s, l) => s + l.a, 0);
  const totalB = linhas.reduce((s, l) => s + l.b, 0);
  const variacaoRede = totalA > 0 ? (totalB / totalA - 1) * 100 : 0;
  const destaque = linhas.find((l) => l.sigla === DESTAQUE);

  const fonte = await prisma.fonteDados.findFirst({
    where: { cicloOrcamento: anoB, arquivo: { contains: "comparativo" } },
    orderBy: { carregadoEm: "desc" },
  });

  // Câmpus de TODAS as instituições, para o "+/-" em frente a cada uma (nível 1 do
  // acordeão). Usa `DistribuicaoCampus` (a mesma fonte que a Consulta passou a
  // usar), NÃO o relatório de comparativo que desce a câmpus: esse relatório troca
  // o valor entre câmpus "irmãos" de nome parecido (ver comentário de
  // `ComparativoInstitucional` no schema), então nunca foi carregado. `vlMatrFinal`
  // (5ª fase, já com o Piso Mínimo aplicado), não a soma dos cursos da 6ª fase: essa
  // soma vem ANTES do piso, e para um câmpus elegível fica bem abaixo do que ele de
  // fato recebe (confirmado em produção: R$ 72 mil somando os cursos contra R$ 700
  // mil reais). Por vir de outra fonte, o Total por câmpus pode não bater ao
  // centavo com o Total da instituição acima. Carregado para a rede inteira de uma
  // vez (não só a instituição escolhida): expandir uma linha é instantâneo, sem
  // recarregar a página.
  const [porCampusA, porCampusB, recebidos] = await Promise.all([
    prisma.distribuicaoCampus.findMany({ where: { ano: anoA }, select: CAMPOS_POR_CAMPUS }),
    prisma.distribuicaoCampus.findMany({ where: { ano: anoB }, select: CAMPOS_POR_CAMPUS }),
    // O informado: o que cada campus de fato recebeu, digitado em Valores recebidos.
    comInformados
      ? prisma.valorRecebidoCampus.findMany({ where: { ano: { in: [anoA, anoB] } }, select: { ano: true, unidadeId: true, valorRecebido: true } })
      : Promise.resolve([] as { ano: number; unidadeId: number; valorRecebido: unknown }[]),
  ]);
  const informadoPorAnoEId = new Map(recebidos.map((r) => [`${r.ano}::${r.unidadeId}`, Number(r.valorRecebido)]));
  const unidadeIdsComCampus = Array.from(new Set([...porCampusA, ...porCampusB].map((c) => c.unidadeId)));
  const unidadesComCampus = await prisma.unidade.findMany({
    where: { id: { in: unidadeIdsComCampus } },
    select: { id: true, nome: true, instituicao: { select: { sigla: true } } },
  });
  const unidadePorId = new Map(unidadesComCampus.map((u) => [u.id, u]));
  // Por câmpus a MDO só distribui o Funcionamento (vlMatrFinal, já com o Piso Mínimo) e a Assistência Estudantil (presencial, EAD e RIP).
  // Qualidade e Eficiência e Reitoria ficam com a instituição: não há valor desses blocos por câmpus.
  const brutoA = new Map(porCampusA.map((c) => [c.unidadeId, blocosDoCampus(c)]));
  const brutoB = new Map(porCampusB.map((c) => [c.unidadeId, blocosDoCampus(c)]));
  const valorNoBloco = (v: { funcionamento: number; assistencia: number } | undefined) =>
    !v ? 0 : bloco === "matriculas" ? v.funcionamento : bloco === "ae" ? v.assistencia : bloco === "totalSpo" ? v.funcionamento + v.assistencia : 0;
  const aPorId = new Map([...brutoA].map(([id, v]) => [id, valorNoBloco(v)]));
  const bPorId = new Map([...brutoB].map(([id, v]) => [id, valorNoBloco(v)]));
  // O informado (o que o câmpus de fato recebeu) se compara com o Funcionamento da matriz; nos outros blocos ele não se aplica.
  const informadoNoBloco = comInformados && bloco === "matriculas";

  const camposPorSigla: Record<string, LinhaComparativoCampus[]> = {};
  for (const id of unidadeIdsComCampus) {
    const unidade = unidadePorId.get(id);
    if (!unidade) continue;
    const a = aPorId.get(id) ?? 0;
    const b = bPorId.get(id) ?? 0;
    const sigla = unidade.instituicao.sigla;
    (camposPorSigla[sigla] ??= []).push({
      unidadeId: id,
      nome: unidade.nome,
      a,
      b,
      variacao: a > 0 ? (b / a - 1) * 100 : Number.NaN,
      informadoA: informadoNoBloco ? (informadoPorAnoEId.get(`${anoA}::${id}`) ?? null) : null,
      informadoB: informadoNoBloco ? (informadoPorAnoEId.get(`${anoB}::${id}`) ?? null) : null,
    });
  }
  for (const campi of Object.values(camposPorSigla)) {
    campi.sort((x, y) => y.b - x.b);
  }

  // A Reitoria entra como mais uma linha na lista de câmpus: o calculado é o que a instituição tem no bloco e não vai a nenhum câmpus, e o
  // informado (só no Funcionamento do IFSul) é o que ela de fato recebeu, cadastrado em Valores recebidos.
  const reitorias = await prisma.unidade.findMany({ where: { tipo: "REITORIA" }, select: { id: true, instituicao: { select: { sigla: true } } } });
  const reitoriaPorSigla: Record<string, ReitoriaDoComparativo> = {};
  for (const r of reitorias) {
    reitoriaPorSigla[r.instituicao.sigla] = {
      unidadeId: r.id,
      informadoA: informadoNoBloco ? (informadoPorAnoEId.get(`${anoA}::${r.id}`) ?? null) : null,
      informadoB: informadoNoBloco ? (informadoPorAnoEId.get(`${anoB}::${r.id}`) ?? null) : null,
    };
  }

  // O exemplo do quadro explicativo, com os números do IFSul no ciclo mais recente.
  const regIfsul = porSigla.get(DESTAQUE)?.[anoB];
  const campiIfsul = unidadesComCampus.filter((u) => u.instituicao.sigla === DESTAQUE).map((u) => ({ nome: u.nome, v: brutoB.get(u.id) }));
  const somaFuncCampi = campiIfsul.reduce((s, c) => s + (c.v?.funcionamento ?? 0), 0);
  const somaAeCampi = campiIfsul.reduce((s, c) => s + (c.v?.assistencia ?? 0), 0);
  const exemploCampus = campiIfsul.find((c) => ehCampusDestaque(c.nome)) ?? campiIfsul[0];
  const exemplo: ExemploBlocos | null = regIfsul
    ? {
        sigla: DESTAQUE,
        ano: anoB,
        funcionamento: Number(regIfsul.matriculas ?? 0),
        qualidade: Number(regIfsul.iqe ?? 0),
        assistencia: Number(regIfsul.ae ?? 0),
        total: Number(regIfsul.totalSpo ?? 0),
        funcionamentoCampi: somaFuncCampi,
        assistenciaCampi: somaAeCampi,
        quantosCampi: campiIfsul.length,
        campus: exemploCampus?.v ? { nome: exemploCampus.nome, funcionamento: exemploCampus.v.funcionamento, assistencia: exemploCampus.v.assistencia } : null,
      }
    : null;

  const BLOCOS = [
    { chave: "totalSpo", rotulo: "Total" },
    { chave: "matriculas", rotulo: "Funcionamento" },
    { chave: "iqe", rotulo: "Qualidade e Eficiência" },
    { chave: "ae", rotulo: "Assistência Estudantil" },
  ] as const;

  return (
    <main className={`mx-auto flex ${TABLE_MAX_WIDTH} flex-col gap-6 px-6 py-12 lg:px-12`}>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">
          Comparativo {anoA} e {anoB}
        </h1>
        <ComoLerEstaTela>
        <p className="text-neutral-600 dark:text-neutral-400">
          O que cada instituição recebeu em cada ano e o que mudou. Clique no <strong>+</strong> de uma instituição para ver os câmpus e a Reitoria, e no + de um câmpus para ver as turmas.
        </p>
      </ComoLerEstaTela>
      </div>

      <ComoLerEstaTela>
        <p>É a pergunta que a MDO não responde numa tela só, porque lá cada ano se consulta separado. Escolha o bloco (Total, Funcionamento, Qualidade e Eficiência ou Assistência Estudantil): as tabelas passam a mostrar só aquele bloco.</p>
        <p>
          Os valores por câmpus vêm da 5ª fase (a mesma fonte da Consulta), e não do relatório comparativo que desce a câmpus, porque esse relatório atribui valores à unidade errada (no IFSul, o Câmpus Pelotas aparece com o valor do Pelotas Visconde da Graça).
        </p>
        {informadoNoBloco && (
          <p>
            Na lista de câmpus do IFSul, cada ano tem dois valores: o <strong>calculado</strong> (o que a matriz diz que o câmpus recebe) e o <strong>informado</strong> (o que ele de fato recebeu, cadastrado em Valores recebidos). Ao lado deles estão as cinco variações: calculado {anoA} para informado {anoA}; calculado {anoA} para calculado {anoB}; informado {anoA} para calculado {anoB}; informado {anoA} para informado {anoB}; e calculado {anoB} para informado {anoB}. Onde falta o informado, a variação fica vazia.
          </p>
        )}
        <p>A cor da variação compara cada instituição com a variação da rede, não com zero: crescer menos que a rede significa perder fatia, mesmo com o valor em reais subindo.</p>
      </ComoLerEstaTela>

      <PainelConfianca ids={["comparativo-institucional", ...(comInformados ? (["valor-informado"] as const) : []), "piso-2026", "mooc-2027", "explicacao-variacao"]} />

      <OpcaoInformados marcado={comInformados} bloco={bloco} />

      <div className="flex flex-wrap gap-1">
        {BLOCOS.map((b) => (
          <Link
            key={b.chave}
            href={`/comparativo?bloco=${b.chave}${comInformados ? "" : "&informados=0"}`}
            className={`rounded px-3 py-1.5 text-sm font-medium ${
              b.chave === bloco
                ? "bg-if-green text-white"
                : "border border-neutral-300 text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
            }`}
          >
            {b.rotulo}
          </Link>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Cartao rotulo={`Rede em ${anoA}`} valor={reais.format(totalA)} />
        <Cartao rotulo={`Rede em ${anoB}`} valor={reais.format(totalB)} />
        <Cartao
          rotulo="Variação da rede"
          valor={`${variacaoRede >= 0 ? "+" : ""}${doisDecimais.format(variacaoRede)}%`}
          destaque={variacaoRede >= 0 ? "text-if-green" : "text-if-red dark:text-red-400"}
        />
        {destaque && (
          <Cartao
            rotulo={`Variação do ${DESTAQUE}`}
            valor={`${destaque.variacao >= 0 ? "+" : ""}${doisDecimais.format(destaque.variacao)}%`}
            destaque={destaque.variacao >= variacaoRede ? "text-if-green" : "text-if-red dark:text-red-400"}
            nota={
              destaque.variacao >= variacaoRede
                ? "acima da variação da rede"
                : "abaixo da variação da rede"
            }
          />
        )}
      </div>

      <div className="tabela-rolavel rounded-lg border border-neutral-200 dark:border-neutral-800">
        <ComparativoTabela
          linhas={linhas}
          anoA={anoA}
          anoB={anoB}
          bloco={bloco}
          variacaoRede={variacaoRede}
          destaqueSigla={DESTAQUE}
          totalA={totalA}
          totalB={totalB}
          camposPorSigla={camposPorSigla}
          reitoriaPorSigla={reitoriaPorSigla}
          comInformadoIfsul={informadoNoBloco}
        />
      </div>

      <ExplicacaoBlocos bloco={bloco} exemplo={exemplo} />

      {fonte && <PainelProcedencia fonte={fonte} />}
    </main>
  );
}

function Cartao({ rotulo, valor, destaque, nota }: { rotulo: string; valor: string; destaque?: string; nota?: string }) {
  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
      <div className="text-xs font-medium uppercase tracking-wide text-neutral-500">{rotulo}</div>
      <div className={`mt-1 text-2xl font-semibold tabular-nums ${destaque ?? "text-neutral-900 dark:text-neutral-100"}`}>
        {valor}
      </div>
      {nota && <div className="mt-0.5 text-xs text-neutral-500">{nota}</div>}
    </div>
  );
}
