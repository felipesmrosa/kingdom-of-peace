/**
 * Fila que só deixa uma operação rodar por vez e descarta as que ficaram velhas.
 * Serve pro aviso de descanso: quando você toca em ±15s várias vezes seguidas, cada toque
 * reagenda o aviso, e um reagendamento só pode começar depois que o anterior terminou
 * (senão o aviso antigo não é cancelado e toca no horário velho).
 */
export function createSerialScheduler<T>(run: (arg: T) => Promise<void>, cancel: () => Promise<void>) {
  let chain: Promise<void> = Promise.resolve();
  let latest = 0;

  return {
    /** Agenda com o valor mais novo; chamadas anteriores ainda na fila são ignoradas. */
    schedule(arg: T): Promise<void> {
      const mine = ++latest;
      chain = chain.then(async () => {
        if (mine !== latest) return;
        await run(arg);
      });
      return chain;
    },
    /** Cancela depois de tudo que já está andando, e ignora o que ainda não começou. */
    cancel(): Promise<void> {
      latest++;
      chain = chain.then(() => cancel());
      return chain;
    },
  };
}
