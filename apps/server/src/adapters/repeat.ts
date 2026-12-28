const fallbackDelay = 60_000;

type Options = {
  task: () => Promise<void>;
  /** Read before each wait, in milliseconds. */
  readDelay: () => Promise<number>;
  onError: (error: unknown) => void;
};

/** Runs the task now and then again after each delay. A failure never ends the repetition. */
export function repeat({ task, readDelay, onError }: Options) {
  let timer: NodeJS.Timeout | undefined;
  let isStopped = false;

  function report(error: unknown) {
    if (!isStopped) onError(error);
  }

  async function run() {
    await task().catch(report);
    await scheduleNext();
  }

  async function scheduleNext() {
    const delay = await readDelay().catch((error) => {
      report(error);
      return fallbackDelay;
    });
    clearTimeout(timer);
    if (!isStopped) timer = setTimeout(run, delay);
  }

  void run();

  return {
    /** Starts the current wait over, for when the delay has changed. */
    restartWait: scheduleNext,
    stop() {
      isStopped = true;
      clearTimeout(timer);
    },
  };
}
