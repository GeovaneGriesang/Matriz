/**
 * Valor de um aluno por dia letivo: o que ele rende no ano dividido pelos 200 dias letivos, o mínimo da LDB (Lei 9.394/1996,
 * art. 24, I). Serve só para leitura: a MDO paga por carga horária e por dias de calendário do ciclo, não por dia letivo.
 */
export const DIAS_LETIVOS_NO_ANO = 200;

export function porDiaLetivo(valorNoAno: number): number {
  return valorNoAno / DIAS_LETIVOS_NO_ANO;
}

export const EXPLICACAO_DIA_LETIVO =
  "Por dia letivo é o valor de um aluno no ano dividido pelos 200 dias letivos que a LDB exige (art. 24). É só uma forma de ler o número: a matriz paga pela carga horária e pelos dias do ciclo no ano, não por dia de aula.";
