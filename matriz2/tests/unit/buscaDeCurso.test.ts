import { describe, expect, it } from "vitest";
import { buscarCursos } from "@/lib/buscaDeCurso";

const CURSOS = [
  "TECNICO EM ELETROMECANICA",
  "TECNICO EM ELETROTECNICA",
  "TECNICO EM ELETRONICA",
  "TECNICO EM INFORMATICA",
  "TECNICO EM MECANICA",
  "ENGENHARIA MECANICA",
  "TECNICO EM REFRIGERACAO E CLIMATIZACAO",
];
const buscar = (t: string) => buscarCursos(CURSOS, t, (c) => c);

describe("buscarCursos", () => {
  it("ignora acento e maiúscula", () => {
    expect(buscar("Técnico em Eletromecânica")[0]).toBe("TECNICO EM ELETROMECANICA");
  });

  it("tolera erro de digitação", () => {
    expect(buscar("Técnico em Eltromecânica")[0]).toBe("TECNICO EM ELETROMECANICA");
    expect(buscar("refrigeraçao")[0]).toBe("TECNICO EM REFRIGERACAO E CLIMATIZACAO");
  });

  it("aceita só o começo e as palavras em qualquer ordem", () => {
    expect([...buscar("eletro")].sort()).toEqual(["TECNICO EM ELETROMECANICA", "TECNICO EM ELETRONICA", "TECNICO EM ELETROTECNICA"]);
    expect(buscar("climatização técnico")).toEqual(["TECNICO EM REFRIGERACAO E CLIMATIZACAO"]);
  });

  it("acha a palavra no meio do nome", () => {
    expect(buscar("mecanica")).toContain("TECNICO EM ELETROMECANICA");
    expect(buscar("mecanica").slice(0, 2).sort()).toEqual(["ENGENHARIA MECANICA", "TECNICO EM MECANICA"]);
  });

  it("vazio devolve tudo em ordem alfabética; sem nada parecido devolve vazio", () => {
    expect(buscar("")).toHaveLength(CURSOS.length);
    expect(buscar("")[0]).toBe("ENGENHARIA MECANICA");
    expect(buscar("medicina")).toEqual([]);
  });
});
