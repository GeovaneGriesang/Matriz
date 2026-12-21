import { describe, expect, it } from "vitest";
import { destaqueNaFrente, ehInstituicaoDestaque } from "@/lib/destaque";
import { FICHAS_DAS_TELAS, PERGUNTAS_DO_GUIA } from "@/lib/guiaDasTelas";
import { GRUPOS_MENU, TODOS_OS_ITENS, itemAtivo } from "@/lib/menu";

describe("destaque do IFSul", () => {
  it("reconhece o IFSul em qualquer grafia", () => {
    expect(ehInstituicaoDestaque("IFSUL")).toBe(true);
    expect(ehInstituicaoDestaque("IFSul")).toBe(true);
    expect(ehInstituicaoDestaque("IF-SUL")).toBe(true);
    expect(ehInstituicaoDestaque("IFRS")).toBe(false);
    expect(ehInstituicaoDestaque("IFSULDEMINAS")).toBe(false);
  });

  it("põe o IFSul na frente e mantém a ordem das demais", () => {
    const lista = [{ s: "CEFET-MG" }, { s: "IFAL" }, { s: "IFSUL" }, { s: "IFRS" }];
    expect(destaqueNaFrente(lista, (i) => i.s).map((i) => i.s)).toEqual(["IFSUL", "CEFET-MG", "IFAL", "IFRS"]);
  });
});

describe("menu", () => {
  it("o Guia das telas explica toda tela do menu (só ele mesmo não tem ficha)", () => {
    const semFicha = TODOS_OS_ITENS.map((i) => i.href).filter((h) => !FICHAS_DAS_TELAS[h]);
    expect(semFicha).toEqual(["/como-funciona/telas"]);
    for (const p of PERGUNTAS_DO_GUIA) expect(FICHAS_DAS_TELAS[p.href]).toBeDefined();
  });

  it("não repete endereço entre os itens", () => {
    const enderecos = TODOS_OS_ITENS.map((i) => i.href);
    expect(new Set(enderecos).size).toBe(enderecos.length);
  });

  it("todo item tem uma frase dizendo o que se faz na tela", () => {
    for (const g of GRUPOS_MENU) for (const i of g.itens) expect(i.descricao.length).toBeGreaterThan(20);
  });

  it("o menu tem sete áreas, cada uma abrindo uma tela sua, e o perfil padrão não vê as telas técnicas", async () => {
    const { gruposVisiveis } = await import("@/lib/menu");
    const areas = ["recebemos", "cursos", "simular", "distribuicao", "orcamentos", "dados", "ajuda"];
    expect(GRUPOS_MENU.map((g) => g.id)).toEqual(areas);
    for (const g of GRUPOS_MENU) expect(g.itens.map((i) => i.href)).toContain(g.entrada);
    // Sem tela de outros orçamentos liberada, a área some para o perfil padrão.
    expect(gruposVisiveis("PADRAO").map((g) => g.id)).toEqual(areas.filter((a) => a !== "orcamentos"));
    const itens = (papel: "PADRAO" | "ADMIN" | "SUPER_ADMIN") => gruposVisiveis(papel).flatMap((g) => g.itens.map((i) => i.href));
    expect(itens("PADRAO")).not.toContain("/evasao");
    expect(itens("ADMIN")).toContain("/evasao");
    expect(itens("PADRAO")).toContain("/situacao-dos-dados");
    for (const papel of ["PADRAO", "ADMIN", "SUPER_ADMIN"] as const) expect(itens(papel)).toContain("/simulador/distribuicao");
  });

  it("o orçamento de Venâncio Aires aparece só para quem é do câmpus e para o super-admin", async () => {
    const { gruposVisiveis } = await import("@/lib/menu");
    const ve = (papel: "PADRAO" | "ADMIN" | "SUPER_ADMIN", campus?: string | null) =>
      gruposVisiveis(papel, [], campus).flatMap((g) => g.itens.map((i) => i.href)).includes("/orcamento-municipal");
    expect(ve("PADRAO")).toBe(false);
    expect(ve("ADMIN", "CAMPUS PELOTAS")).toBe(false);
    expect(ve("PADRAO", "CAMPUS VENÂNCIO AIRES")).toBe(true);
    expect(ve("ADMIN", "CAMPUS VENÂNCIO AIRES")).toBe(true);
    expect(ve("SUPER_ADMIN")).toBe(true);
    // Um ajuste de Telas por perfil não abre a tela para quem não é do câmpus.
    expect(gruposVisiveis("PADRAO", [{ papel: "PADRAO", href: "/orcamento-municipal", visivel: true }]).flatMap((g) => g.itens.map((i) => i.href))).not.toContain("/orcamento-municipal");
  });

  it("marca o item de endereço mais longo, não o prefixo", () => {
    expect(itemAtivo("/consulta/valor-do-aluno")?.href).toBe("/cursos");
    // "/simulador/curso" e "/simulador/novo-curso" são abas de "Quanto vale um curso".
    expect(itemAtivo("/simulador/curso")?.href).toBe("/consulta/curso");
    expect(itemAtivo("/simulador/novo-curso")?.href).toBe("/consulta/curso");
    expect(itemAtivo("/consulta/curso")?.href).toBe("/consulta/curso");
    // "/simulador" e "/simulador/oportunidades" são abas de "Onde o câmpus pode ganhar".
    expect(itemAtivo("/simulador")?.href).toBe("/simulador/alternativas");
    expect(itemAtivo("/simulador/oportunidades")?.href).toBe("/simulador/alternativas");
    expect(itemAtivo("/simulador/projecao")?.href).toBe("/simulador/projecao");
    expect(itemAtivo("/consulta")?.href).toBe("/consulta");
    expect(itemAtivo("/")?.href).toBe("/");
    expect(itemAtivo("/admin/inicio")).toBeNull();
  });
});

describe("câmpus em destaque (Venâncio Aires)", () => {
  it("reconhece o Venâncio Aires com ou sem acento e em qualquer caixa", async () => {
    const { ehCampusDestaque } = await import("@/lib/destaque");
    expect(ehCampusDestaque("CAMPUS VENÂNCIO AIRES")).toBe(true);
    expect(ehCampusDestaque("Campus Venancio Aires")).toBe(true);
    expect(ehCampusDestaque("CAMPUS PELOTAS")).toBe(false);
  });

  it("põe o Venâncio Aires na frente e mantém a ordem dos outros câmpus", async () => {
    const { campusDestaqueNaFrente } = await import("@/lib/destaque");
    const lista = [{ n: "CAMPUS BAGÉ" }, { n: "CAMPUS PELOTAS" }, { n: "CAMPUS VENÂNCIO AIRES" }, { n: "CAMPUS CAMAQUÃ" }];
    expect(campusDestaqueNaFrente(lista, (i) => i.n).map((i) => i.n)).toEqual(["CAMPUS VENÂNCIO AIRES", "CAMPUS BAGÉ", "CAMPUS PELOTAS", "CAMPUS CAMAQUÃ"]);
  });
});

describe("ordem do menu", () => {
  it("as telas de cada grupo estão em ordem alfabética", () => {
    for (const g of GRUPOS_MENU) {
      const rotulos = g.itens.map((i) => i.rotulo);
      expect(rotulos).toEqual([...rotulos].sort((a, b) => a.localeCompare(b, "pt-BR", { sensitivity: "base" })));
    }
  });
});
