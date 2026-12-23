import type { Papel } from "@prisma/client";
import { podeVerTelaDoCampus } from "@/lib/campusDoUsuario";
import type { Marca } from "@/components/Marcacoes";

/**
 * O menu do sistema, num lugar só: o cabeçalho (`SiteNav`) e a página inicial leem daqui, para o texto de cada tela não
 * divergir. O cabeçalho mostra uma área por nome e, abaixo, as telas da área aberta como abas.
 * "Mais", e nenhuma tela saiu. Em 2026-11-06, "E se...?" virou "Simulações" e passou a juntar tudo o que se pode alterar para ver como ficaria. Em 2026-11-07, "Posso confiar?" entrou em "Como funciona". Ainda em 2026-11-07, o menu passou a três tipos de tela: Consultas (os números como estão), Simulações (o que se pode alterar) e Informações (como funciona, conferências e dados de origem); "Quanto recebemos?", "Mais" e "Como funciona" deixaram de existir como grupos.
 */

export interface ItemMenu {
  href: string;
  rotulo: string;
  /** Nome curto, para a aba do cabeçalho. */
  curto?: string;
  /** Uma frase, em linguagem de quem não é de TI: o que se faz nesta tela. */
  descricao: string;
  /** Tela que ainda não está pronta: aparece só para o super-admin (ex.: a distribuição entre câmpus, à espera da regra interna). */
  somenteSuperAdmin?: boolean;
  /** Tela técnica: só administradores e super-admin veem no menu. Continua aberta pelo endereço. */
  somenteAdmin?: boolean;
  /** Outros endereços que pertencem a este item (abas da mesma tela): o menu marca o item como ativo neles. */
  abas?: string[];
  /** Marcação da tela, com cor e selo próprios no menu e na página inicial: pedido da DDI, interno do IFSul, estadual ou municipal (ver Marcacoes). */
  marca?: Marca;
  /** Tela de um câmpus (ex.: o orçamento do município de Venâncio Aires): só quem pertence a ele a vê e a abre, além do super-admin. */
  somenteDoCampus?: string;
}

export interface GrupoMenu {
  id: string;
  rotulo: string;
  /** A tela que o nome da área abre no menu (quando o perfil a vê; senão, a primeira visível). */
  entrada: string;
  /** Pergunta que o grupo responde, mostrada na página inicial. */
  pergunta: string;
  /** Não entra nos quadros da página inicial, que mostra só as perguntas principais e a ajuda. */
  foraDoInicio?: boolean;
  itens: ItemMenu[];
}

const GRUPOS: GrupoMenu[] = [
  {
    id: "recebemos",
    rotulo: "Quanto recebemos",
    entrada: "/consulta",
    pergunta: "Quanto cada instituição, câmpus e curso recebe, e o que mudou de um ano para o outro.",
    itens: [
      {
        href: "/consulta",
        rotulo: "Valor por instituição, câmpus e curso",
        curto: "Por câmpus e curso",
        descricao: "Quanto cada instituição, câmpus e curso recebe no bloco Funcionamento, com a conta de cada coluna.",
      },
      {
        href: "/comparativo",
        rotulo: "Comparativo entre anos",
        curto: "Entre anos",
        descricao: "O que mudou de 2026 para 2027, bloco a bloco, com a explicação do que ocorreu.",
      },
      {
        href: "/evasao",
        rotulo: "Perda por evasão",
        descricao: "Quanto cada instituição, câmpus e curso deixa de receber por causa da evasão.",
        somenteAdmin: true,
      },
    ],
  },
  {
    id: "cursos",
    rotulo: "Cursos",
    entrada: "/cursos",
    pergunta: "Quanto vale cada curso e cada aluno, hoje e em um curso novo.",
    itens: [
      {
        href: "/cursos",
        rotulo: "Cursos do câmpus",
        curto: "No câmpus",
        descricao: "Para cada curso do câmpus: alunos, valor no ano, quanto vale um aluno e o mesmo curso nos outros câmpus.",
        abas: ["/consulta/valor-do-aluno"],
      },
      {
        href: "/consulta/curso",
        rotulo: "Quanto vale um curso",
        curto: "Curso novo",
        descricao: "Três abas: quanto vale um curso (peso e carga horária), quanto um curso novo rende ano a ano, e o integrado em 3 ou 4 anos.",
        abas: ["/simulador/novo-curso", "/simulador/curso"],
      },
      {
        href: "/consulta/comparar",
        rotulo: "Comparar cursos entre câmpus",
        curto: "Comparar câmpus",
        descricao: "O mesmo curso em câmpus diferentes, lado a lado.",
      },
    ],
  },
  {
    id: "simular",
    rotulo: "Simular",
    entrada: "/simulador/projecao",
    pergunta: "O que muda com cursos novos, evasão e indicadores.",
    itens: [
      {
        href: "/simulador/projecao",
        rotulo: "Cenários: matrícula e matriz projetadas",
        curto: "Cenários",
        descricao: "Quantos alunos teremos e quanto a matriz repassa nos próximos anos, com as turmas de hoje, os cursos novos e os que deixam de ser ofertados.",
        marca: "ddi",
      },
      {
        href: "/simulador/alternativas",
        rotulo: "Onde o câmpus pode ganhar",
        curto: "Onde ganhar",
        descricao: "Três abas: comparar alternativas (curso novo, FIC, RAP, evasão, vagas), ideias de cursos e horas não pagas, e indicadores e evasão.",
        abas: ["/simulador/oportunidades", "/simulador"],
      },
    ],
  },
  {
    id: "distribuicao",
    rotulo: "Distribuição",
    entrada: "/simulador/distribuicao",
    pergunta: "Como o valor do instituto se divide entre os câmpus.",
    itens: [
      {
        href: "/simulador/distribuicao",
        rotulo: "Distribuição entre câmpus",
        descricao: "A proposta oficial da Reitoria para 2027, câmpus a câmpus, e os anos seguintes com 90%: mude o total, a regra e o número de alunos.",
        marca: "interno",
      },
    ],
  },
  {
    id: "orcamentos",
    rotulo: "Outros orçamentos",
    entrada: "/orcamento-da-uniao",
    pergunta: "União, Estado, município e emendas.",
    itens: [
      {
        href: "/orcamento-da-uniao",
        rotulo: "Orçamento da União (LOA)",
        curto: "União",
        descricao: "O IFSul na LOA e no PLOA, ação por ação, as emendas e a execução por câmpus.",
        somenteAdmin: true,
        marca: "interno",
      },
      {
        href: "/orcamento-do-estado",
        rotulo: "Orçamento do Estado do RS",
        curto: "Estado do RS",
        descricao: "Quanto o Estado arrecada e gasta, por área (educação, saúde, segurança), o projeto de 2027 e a série desde 2015.",
        somenteAdmin: true,
        marca: "estadual",
      },
      {
        href: "/orcamento-municipal",
        rotulo: "Orçamento de Venâncio Aires",
        curto: "Venâncio Aires",
        descricao: "O orçamento do município: o projeto de 2027, o que já foi gasto por área e as emendas impositivas dos vereadores.",
        somenteDoCampus: "CAMPUS VENÂNCIO AIRES",
        marca: "municipal",
      },
      {
        href: "/emendas",
        rotulo: "Emendas na Rede Federal",
        curto: "Emendas",
        descricao: "As emendas apresentadas ao orçamento para os Institutos Federais, CEFETs e Colégio Pedro II, e a prestação de contas das emendas do IFSul por câmpus, desde 2017.",
        somenteAdmin: true,
        abas: ["/emendas", "/emendas/prestacao-de-contas"],
      },
    ],
  },
  {
    id: "dados",
    rotulo: "Dados e conferência",
    entrada: "/situacao-dos-dados",
    pergunta: "De onde vêm os dados e se os números conferem com a fonte oficial.",
    itens: [
      {
        href: "/situacao-dos-dados",
        rotulo: "Situação dos dados",
        descricao: "O que está conferido, o que precisa de revisão e o que é estimativa.",
      },
      {
        href: "/conferencia/quarta-fase",
        rotulo: "Matrícula Total, como na planilha da 4ª fase",
        curto: "Planilha da 4ª fase",
        descricao: "A planilha da 4ª fase da MDO refeita coluna a coluna, turma a turma, e comparada com o arquivo.",
        marca: "ddi",
      },
      {
        href: "/conferencia",
        rotulo: "Conferência de cálculo",
        descricao: "IEA, RAP, IAPL e o Funcionamento dos câmpus de cada instituição, refeitos e comparados com o que a MDO publicou.",
        somenteAdmin: true,
      },
      {
        href: "/pnp",
        rotulo: "PNP: ensino e pessoal",
        descricao: "Matrículas, eficiência, evasão, docentes e técnicos da Plataforma Nilo Peçanha.",
        somenteAdmin: true,
      },
      {
        href: "/pnp/orcamento",
        rotulo: "PNP: orçamento",
        descricao: "Dotação, execução e descentralização como a PNP registra.",
        somenteAdmin: true,
      },
      {
        href: "/dados-importados",
        rotulo: "Dados importados",
        descricao: "Cada arquivo carregado, de que fonte, de que data e quantas linhas.",
        somenteAdmin: true,
      },
      {
        href: "/peso-efetivo",
        rotulo: "Peso por curso",
        descricao: "O peso que a MDO aplicou a cada curso, com a fonte de cada linha.",
        somenteAdmin: true,
      },
    ],
  },
  {
    id: "ajuda",
    rotulo: "Ajuda",
    entrada: "/como-funciona",
    pergunta: "Como a matriz é calculada e para que serve cada tela.",
    itens: [
      {
        href: "/como-funciona",
        rotulo: "Como a matriz é calculada",
        descricao: "O manual: como a matriz reparte o orçamento, bloco a bloco.",
      },
      {
        href: "/como-funciona/telas",
        rotulo: "Guia das telas",
        descricao: "O que cada tela do sistema responde, como usar e que cuidado ter ao ler os números.",
      },
    ],
  },
];

/** Dentro de cada grupo, as telas ficam em ordem alfabética (pedido em 2026-10-29), para achar pelo nome. */
const alfabetica = (a: ItemMenu, b: ItemMenu) => a.rotulo.localeCompare(b.rotulo, "pt-BR", { sensitivity: "base" });

export const GRUPOS_MENU: GrupoMenu[] = GRUPOS.map((g) => ({ ...g, itens: [...g.itens].sort(alfabetica) }));

/** As telas que o super-admin pode dar ou tirar de um perfil. "Início" fica fora: é a porta de entrada e aparece sempre. */
// As telas de câmpus ficam de fora: quem as vê é decidido pelo câmpus da pessoa, no cadastro de usuários.
const TELAS_CONFIGURAVEIS: ItemMenu[] = GRUPOS_MENU.flatMap((g) => g.itens).filter((i) => !i.somenteSuperAdmin && !i.somenteDoCampus);

/** Os perfis cujas telas o super-admin escolhe. O próprio super-admin vê sempre todas, para ninguém perder o acesso à configuração. */
export const PERFIS_CONFIGURAVEIS = ["ADMIN", "PADRAO"] as const;
export type PerfilConfiguravel = (typeof PERFIS_CONFIGURAVEIS)[number];

/** O que o super-admin mudou em relação à pré-configuração. Sem ajuste para uma tela, vale a pré-configuração. */
export interface AjusteDeTela {
  papel: PerfilConfiguravel;
  href: string;
  visivel: boolean;
}

/** A pré-configuração: o que cada perfil vê enquanto o super-admin não mudar nada. */
export function visivelNaPreConfiguracao(item: ItemMenu, papel: PerfilConfiguravel): boolean {
  if (item.somenteSuperAdmin) return false;
  return !item.somenteAdmin || papel === "ADMIN";
}

function telaAparece(item: ItemMenu, papel: Papel, ajustes: AjusteDeTela[], campus?: string | null): boolean {
  if (item.somenteDoCampus) return podeVerTelaDoCampus(papel, campus, item.somenteDoCampus);
  if (papel === "SUPER_ADMIN") return true;
  if (item.somenteSuperAdmin) return false;
  const ajuste = ajustes.find((a) => a.papel === papel && a.href === item.href);
  return ajuste ? ajuste.visivel : visivelNaPreConfiguracao(item, papel);
}

/** Os grupos e itens que cada perfil vê no menu e no Início. As telas continuam abertas pelo endereço; só saem da vista. Grupo sem nenhuma tela some. */
export function gruposVisiveis(papel: Papel | null | undefined, ajustes: AjusteDeTela[] = [], campus?: string | null): GrupoMenu[] {
  const perfil = papel ?? "PADRAO";
  return GRUPOS_MENU.map((g) => ({ ...g, itens: g.itens.filter((i) => telaAparece(i, perfil, ajustes, campus)) })).filter((g) => g.itens.length > 0);
}

/** A chave de uma marcação na tela Telas por perfil. */
export const chaveDaMarcacao = (papel: PerfilConfiguravel, href: string) => `${papel}|${href}`;

/** O que fica marcado na tela, dados os ajustes gravados. */
export function marcacoesAtuais(ajustes: AjusteDeTela[]): string[] {
  return PERFIS_CONFIGURAVEIS.flatMap((papel) => TELAS_CONFIGURAVEIS.filter((i) => telaAparece(i, papel, ajustes)).map((i) => chaveDaMarcacao(papel, i.href)));
}

/** Transforma as marcações da tela no que se grava: só o que difere da pré-configuração. Chave desconhecida é ignorada. */
export function ajustesDasMarcacoes(marcadas: Iterable<string>): AjusteDeTela[] {
  const conjunto = new Set(marcadas);
  return PERFIS_CONFIGURAVEIS.flatMap((papel) =>
    TELAS_CONFIGURAVEIS.flatMap((item) => {
      const visivel = conjunto.has(chaveDaMarcacao(papel, item.href));
      return visivel === visivelNaPreConfiguracao(item, papel) ? [] : [{ papel, href: item.href, visivel }];
    }),
  );
}

/**
 * A área Administração: fica fora de GRUPOS_MENU de propósito, porque não é uma pergunta sobre os números (não entra na página
 * inicial, no Guia das telas nem na escolha de telas por perfil, que tem ficha própria em TELAS_DE_ADMINISTRACAO). Só o cabeçalho a lê.
 * Quem pode abrir cada tela continua sendo decidido pela própria tela; aqui só se decide o que aparece no menu.
 */
export const GRUPO_ADMINISTRACAO: GrupoMenu = {
  id: "administracao",
  rotulo: "Administração",
  entrada: "/admin/orcamento",
  pergunta: "Contas, parâmetros do ciclo, valores recebidos e registros do sistema.",
  foraDoInicio: true,
  itens: [
    { href: "/admin/orcamento", rotulo: "Correção manual", descricao: "Corrigir um parâmetro do ciclo que a MDO não publicou ou publicou errado.", somenteAdmin: true },
    { href: "/admin/valores-recebidos", rotulo: "Valores recebidos", curto: "Valores recebidos", descricao: "O valor que cada câmpus recebeu de fato.", somenteAdmin: true, marca: "interno" },
    { href: "/admin/usuarios", rotulo: "Usuários", descricao: "Quem tem acesso ao sistema e com qual perfil.", somenteAdmin: true },
    { href: "/admin/telas-por-perfil", rotulo: "Telas por perfil", descricao: "Quais telas cada perfil vê no menu.", somenteSuperAdmin: true },
    { href: "/admin/auditoria", rotulo: "Auditoria", descricao: "Quem fez o quê, e quando.", somenteSuperAdmin: true },
    { href: "/admin/conta", rotulo: "Minha conta", descricao: "Trocar a própria senha.", somenteAdmin: true },
  ],
};

/** A área Administração para o perfil: o super-admin vê tudo; o administrador, as telas que não são só do super-admin; os demais, nada. */
export function administracaoVisivel(papel: Papel | null | undefined): GrupoMenu | null {
  if (papel !== "ADMIN" && papel !== "SUPER_ADMIN") return null;
  const itens = GRUPO_ADMINISTRACAO.itens.filter((i) => papel === "SUPER_ADMIN" || !i.somenteSuperAdmin);
  return { ...GRUPO_ADMINISTRACAO, itens };
}

/** Todas as áreas que o cabeçalho mostra para o perfil: as do menu e, no fim, a Administração. */
export function areasDoCabecalho(papel: Papel | null | undefined, ajustes: AjusteDeTela[] = [], campus?: string | null): GrupoMenu[] {
  const admin = administracaoVisivel(papel);
  return admin ? [...gruposVisiveis(papel, ajustes, campus), admin] : gruposVisiveis(papel, ajustes, campus);
}

export const ITEM_INICIO: ItemMenu = { href: "/", rotulo: "Início", descricao: "A visão geral dos anos carregados." };

/** Todos os itens, achatados, para saber qual tela está aberta. */
export const TODOS_OS_ITENS: ItemMenu[] = [ITEM_INICIO, ...GRUPOS_MENU.flatMap((g) => g.itens)];

/**
 * O item da tela aberta: o de endereço mais longo que coincide com o começo do caminho, para `/simulador` não valer
 * quando a tela aberta é `/simulador/curso`.
 */
export function itemAtivo(pathname: string): ItemMenu | null {
  let melhor: ItemMenu | null = null;
  let tamanho = -1;
  for (const item of [...TODOS_OS_ITENS, ...GRUPO_ADMINISTRACAO.itens]) {
    // As abas valem pelo endereço exato (a aba "/simulador" não pode marcar "/simulador/curso").
    if (item.abas?.includes(pathname) && pathname.length > tamanho) {
      melhor = item;
      tamanho = pathname.length;
      continue;
    }
    const coincide = item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(`${item.href}/`);
    if (coincide && item.href.length > tamanho) {
      melhor = item;
      tamanho = item.href.length;
    }
  }
  return melhor;
}
