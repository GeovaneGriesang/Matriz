import { describe, expect, it } from "vitest";
import { administracaoVisivel, areasDoCabecalho, itemAtivo } from "@/lib/menu";

describe("área Administração no menu", () => {
  it("o perfil padrão não vê a área", () => {
    expect(administracaoVisivel("PADRAO")).toBeNull();
    expect(areasDoCabecalho("PADRAO").some((g) => g.id === "administracao")).toBe(false);
  });

  it("o administrador vê as telas que não são só do super-admin", () => {
    const hrefs = administracaoVisivel("ADMIN")!.itens.map((i) => i.href);
    expect(hrefs).toEqual(["/admin/orcamento", "/admin/valores-recebidos", "/admin/usuarios", "/admin/conta"]);
  });

  it("o super-admin vê todas, e a área é a última do cabeçalho", () => {
    const hrefs = administracaoVisivel("SUPER_ADMIN")!.itens.map((i) => i.href);
    expect(hrefs).toContain("/admin/telas-por-perfil");
    expect(hrefs).toContain("/admin/auditoria");
    const areas = areasDoCabecalho("SUPER_ADMIN");
    expect(areas[areas.length - 1]!.id).toBe("administracao");
  });

  it("reconhece a tela aberta de administração", () => {
    expect(itemAtivo("/admin/usuarios")?.rotulo).toBe("Usuários");
  });
});
