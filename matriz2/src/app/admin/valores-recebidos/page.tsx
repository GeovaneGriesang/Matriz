import { prisma } from "@/server/db/prisma";
import { AvisoDaMarca } from "@/components/Marcacoes";
import { requireInformarValoresOrRedirect } from "@/server/auth/session";
import { podeInformarValores } from "@/lib/permissoes";
import { TABLE_MAX_WIDTH } from "@/lib/layoutWidths";
import { SIGLA_DESTAQUE, campusDestaqueNaFrente } from "@/lib/destaque";
import { ValoresRecebidosPainel } from "@/components/admin/ValoresRecebidosPainel";

export const dynamic = "force-dynamic";

interface Busca {
  ano?: string;
}

export default async function ValoresRecebidosPage({ searchParams }: { searchParams: Promise<Busca> }) {
  const usuario = await requireInformarValoresOrRedirect("/admin/valores-recebidos");
  const params = await searchParams;

  // União da 6ª fase com a 5ª fase: um valor recebido faz sentido informar mesmo
  // num ciclo que só tem 5ª fase carregada (2026 é assim, ver `carregarProposta.ts`)
  // sem essa união, o ano nem aparecia como opção aqui, embora os câmpus já
  // existissem para escolher.
  const [anosCiclo, anosCampus] = await Promise.all([
    prisma.distribuicaoCiclo.findMany({ distinct: ["ano"], select: { ano: true } }),
    prisma.distribuicaoCampus.findMany({ distinct: ["ano"], select: { ano: true } }),
  ]);
  const anosDisponiveis = Array.from(new Set([...anosCiclo, ...anosCampus].map((a) => a.ano)))
    .sort((a, b) => b - a)
    .map((ano) => ({ ano }));
  const ano = Number(params.ano) || anosDisponiveis[0]?.ano || new Date().getFullYear();

  const [instituicoes, registrados] = await Promise.all([
    // O valor informado (o que o câmpus de fato recebeu) existe só para o IFSul: é a única instituição que o cadastra.
    prisma.instituicao.findMany({
      where: { sigla: SIGLA_DESTAQUE },
      orderBy: { sigla: "asc" },
      select: {
        id: true,
        sigla: true,
        nome: true,
        unidades: { orderBy: { nome: "asc" }, select: { id: true, nome: true, tipo: true } },
      },
    }),
    prisma.valorRecebidoCampus.findMany({
      where: { ano, unidade: { instituicao: { sigla: SIGLA_DESTAQUE } } },
      include: {
        unidade: { select: { nome: true, instituicao: { select: { sigla: true } } } },
        registradoPor: { select: { nome: true } },
      },
      orderBy: { atualizadoEm: "desc" },
    }),
  ]);

  const registrosLinhas = registrados.map((r) => ({
    id: r.id,
    unidadeId: r.unidadeId,
    campus: r.unidade.nome,
    instituicaoSigla: r.unidade.instituicao.sigla,
    valorRecebido: Number(r.valorRecebido),
    observacao: r.observacao,
    registradoPorNome: r.registradoPor.nome,
    atualizadoEm: r.atualizadoEm.toISOString(),
  }));

  return (
    <main className={`mx-auto flex ${TABLE_MAX_WIDTH} flex-col gap-6 px-6 py-12 lg:px-12`}>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">Valores recebidos</h1>
        <AvisoDaMarca marca="interno">Só o IFSul: o cadastro do que cada câmpus do instituto recebeu de fato. As outras instituições não têm esse cadastro.</AvisoDaMarca>
        <p className="text-neutral-600 dark:text-neutral-400">
          O que a matriz da MDO gera para um câmpus (coluna &quot;Gerado pela matriz&quot; na Consulta) é o
          valor de referência, mas nem sempre é o que o Tesouro efetivamente deposita: contingenciamento,
          emenda parlamentar e outras decisões orçamentárias podem mudar o valor real, sem passar pela
          matriz. Informe aqui o valor de fato recebido por câmpus e ano; ele passa a aparecer ao lado do
          gerado na Consulta, sem apagar nem ser apagado pela carga da MDO.
        </p>
        <p className="text-sm text-neutral-500 dark:text-neutral-400">
          O valor informado é só do <strong>IFSul</strong>: as outras instituições não têm esse cadastro, e por isso as colunas &quot;Informado&quot; só aparecem para o IFSul no resto do sistema.
        </p>
      </div>

      <ValoresRecebidosPainel
        somenteLeitura={!podeInformarValores(usuario.papel)}
        ano={ano}
        anosDisponiveis={anosDisponiveis.map((a) => a.ano)}
        instituicoes={instituicoes.map((i) => ({ ...i, unidades: campusDestaqueNaFrente(i.unidades, (u) => u.nome) }))}
        registros={registrosLinhas}
      />
    </main>
  );
}
