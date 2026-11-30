import type { Papel } from "@prisma/client";
import { CAMPUS_VENANCIO_AIRES } from "@/lib/campusDoUsuario";

/**
 * "Ver como": o super-admin enxerga o sistema com o perfil (Administrador ou Padrão) e o câmpus de outra pessoa, para conferir menu,
 * telas e bloqueios sem precisar de uma segunda conta. Fica num cookie à parte da sessão e só é lido quando quem está logado é
 * super-admin de verdade (ver `getAdminSession`).
 */
export const VER_COMO_COOKIE_NAME = "matriz2_ver_como";

/** "proprio" mantém o câmpus do cadastro do super-admin; null é alguém sem câmpus de tela própria (outro câmpus ou Reitoria). */
export type CampusSimulado = "proprio" | typeof CAMPUS_VENANCIO_AIRES | null;

export interface VerComo {
  papel: Papel;
  campus: CampusSimulado;
}

const PAPEIS: Papel[] = ["SUPER_ADMIN", "ADMIN", "PADRAO"];

/** Valor do cookie: "<papel>|<va|outro|proprio>". */
export function gravarVerComo(v: VerComo): string {
  return `${v.papel}|${v.campus === CAMPUS_VENANCIO_AIRES ? "va" : v.campus === null ? "outro" : "proprio"}`;
}

export function lerVerComo(valor: string | undefined): VerComo | null {
  if (!valor) return null;
  const [papel, campus] = valor.split("|");
  if (!PAPEIS.includes(papel as Papel)) return null;
  const c: CampusSimulado | undefined = campus === "va" ? CAMPUS_VENANCIO_AIRES : campus === "outro" ? null : campus === "proprio" ? "proprio" : undefined;
  if (c === undefined) return null;
  // Super-admin com o próprio câmpus é simplesmente a visão normal.
  if (papel === "SUPER_ADMIN" && c === "proprio") return null;
  return { papel: papel as Papel, campus: c };
}

const ROTULO_PAPEL: Record<Papel, string> = { SUPER_ADMIN: "Super-admin", ADMIN: "Administrador", PADRAO: "Padrão" };

export function descreverVerComo(v: VerComo, campusReal: string | null): string {
  const campus =
    v.campus === CAMPUS_VENANCIO_AIRES ? "do câmpus Venâncio Aires" : v.campus === null ? "de outro câmpus (não Venâncio Aires)" : campusReal ? "com o seu câmpus do cadastro" : "sem câmpus";
  return `${ROTULO_PAPEL[v.papel]}, ${campus}`;
}
