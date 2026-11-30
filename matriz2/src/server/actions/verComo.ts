"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { getSessaoReal, ADMIN_SESSION_MAX_AGE_SECONDS } from "@/server/auth/session";
import { registrarAuditoria } from "@/server/auth/auditoria";
import { gravarVerComo, lerVerComo, VER_COMO_COOKIE_NAME } from "@/lib/verComo";

/**
 * Liga ou desliga o "Ver como" (só super-admin de verdade). Valor vazio volta à visão normal. Muda só o que o próprio super-admin
 * vê; nenhuma conta é alterada.
 */
export async function definirVerComoAction(valor: string): Promise<{ ok: boolean; errorMessage?: string }> {
  const real = await getSessaoReal();
  if (!real || real.papel !== "SUPER_ADMIN") return { ok: false, errorMessage: "Só o super-admin usa o Ver como." };
  const cookieStore = await cookies();
  const simulado = lerVerComo(valor);
  if (!simulado) {
    cookieStore.delete(VER_COMO_COOKIE_NAME);
    await registrarAuditoria(real.id, "ver_como_desligar");
  } else {
    cookieStore.set(VER_COMO_COOKIE_NAME, gravarVerComo(simulado), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: ADMIN_SESSION_MAX_AGE_SECONDS,
    });
    await registrarAuditoria(real.id, "ver_como_ligar", { papel: simulado.papel, campus: simulado.campus });
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
