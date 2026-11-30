/**
 * A busca de curso por parte do nome, para quem não sabe o nome exato: sem diferença de acento nem de maiúscula, as palavras em
 * qualquer ordem, cada uma podendo ser só o começo ("eletro" acha ELETROMECANICA) e com tolerância a erro de digitação
 * ("eltromecanica" acha ELETROMECANICA). Palavras de ligação ("em", "de", "e") não contam.
 */

const LIGACAO = new Set(["em", "de", "da", "do", "das", "dos", "e", "a", "o", "para", "na", "no"]);

export function normalizarBusca(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function palavras(s: string): string[] {
  return normalizarBusca(s)
    .split(" ")
    .filter((p) => p && !LIGACAO.has(p));
}

/** Distância de edição (inserir, apagar ou trocar uma letra), parando cedo quando passa do limite. */
function distancia(a: string, b: string, limite: number): number {
  if (Math.abs(a.length - b.length) > limite) return limite + 1;
  let anterior = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const atual = [i];
    let menor = i;
    for (let j = 1; j <= b.length; j++) {
      atual[j] = Math.min(anterior[j]! + 1, atual[j - 1]! + 1, anterior[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      menor = Math.min(menor, atual[j]!);
    }
    if (menor > limite) return limite + 1;
    anterior = atual;
  }
  return anterior[b.length]!;
}

/** Quanto uma palavra digitada se afasta da melhor palavra do nome: 0 igual ou começo, 1 no meio, 2 ou mais com erro; null se nenhuma serve. */
function custoDaPalavra(digitada: string, doNome: string[]): number | null {
  let melhor: number | null = null;
  const tolerancia = digitada.length >= 8 ? 2 : digitada.length >= 4 ? 1 : 0;
  for (const p of doNome) {
    let c: number | null = null;
    if (p.startsWith(digitada)) c = 0;
    else if (digitada.length >= 3 && p.includes(digitada)) c = 1;
    else if (tolerancia > 0) {
      // Erro de digitação: compara com a palavra inteira e com o começo dela do mesmo tamanho (quem ainda está digitando).
      const d = Math.min(distancia(digitada, p, tolerancia), distancia(digitada, p.slice(0, digitada.length), tolerancia));
      if (d <= tolerancia) c = 1 + d;
    }
    if (c !== null && (melhor === null || c < melhor)) melhor = c;
  }
  return melhor;
}

/**
 * Os itens cujo nome casa com o texto digitado, do mais parecido ao menos. Texto vazio devolve todos, em ordem alfabética.
 * `nome` diz que texto de cada item entra na busca.
 */
export function buscarCursos<T>(itens: readonly T[], texto: string, nome: (it: T) => string): T[] {
  const digitadas = palavras(texto);
  const comNome = itens.map((it) => ({ it, n: nome(it) }));
  if (digitadas.length === 0) return comNome.sort((a, b) => a.n.localeCompare(b.n, "pt-BR")).map((x) => x.it);
  const achados: Array<{ it: T; custo: number; n: string }> = [];
  for (const { it, n } of comNome) {
    const doNome = palavras(n);
    let custo = 0;
    for (const d of digitadas) {
      const c = custoDaPalavra(d, doNome);
      if (c === null) {
        custo = -1;
        break;
      }
      custo += c;
    }
    if (custo >= 0) achados.push({ it, custo, n });
  }
  return achados.sort((a, b) => a.custo - b.custo || a.n.length - b.n.length || a.n.localeCompare(b.n, "pt-BR")).map((x) => x.it);
}
