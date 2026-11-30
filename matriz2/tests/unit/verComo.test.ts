import { describe, expect, it } from "vitest";
import { gravarVerComo, lerVerComo } from "@/lib/verComo";
import { CAMPUS_VENANCIO_AIRES, podeVerTelaDoCampus } from "@/lib/campusDoUsuario";

describe("Ver como", () => {
  it("grava e lê as combinações de perfil e câmpus", () => {
    for (const v of ["ADMIN|va", "ADMIN|outro", "PADRAO|va", "PADRAO|outro"]) expect(gravarVerComo(lerVerComo(v)!)).toBe(v);
    expect(lerVerComo("PADRAO|va")).toEqual({ papel: "PADRAO", campus: CAMPUS_VENANCIO_AIRES });
    expect(lerVerComo("ADMIN|outro")).toEqual({ papel: "ADMIN", campus: null });
  });

  it("valor vazio, estranho ou a visão normal não ligam a simulação", () => {
    expect(lerVerComo(undefined)).toBeNull();
    expect(lerVerComo("")).toBeNull();
    expect(lerVerComo("DONO|va")).toBeNull();
    expect(lerVerComo("ADMIN|pelotas")).toBeNull();
    expect(lerVerComo("SUPER_ADMIN|proprio")).toBeNull();
  });

  it("o câmpus simulado decide a tela do município, como para quem é de fato do câmpus", () => {
    const va = lerVerComo("PADRAO|va")!;
    const outro = lerVerComo("PADRAO|outro")!;
    expect(podeVerTelaDoCampus(va.papel, va.campus as string, CAMPUS_VENANCIO_AIRES)).toBe(true);
    expect(podeVerTelaDoCampus(outro.papel, outro.campus as string | null, CAMPUS_VENANCIO_AIRES)).toBe(false);
  });
});
