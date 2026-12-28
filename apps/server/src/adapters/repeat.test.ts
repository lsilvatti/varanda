import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { repeat } from "./repeat.ts";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

test("keeps running after a failure, follows a new delay at once, and stops", async () => {
  let delay = 60_000;
  const task = vi.fn(async () => {});
  task.mockRejectedValueOnce(new Error("failed"));
  const onError = vi.fn();
  const repetition = repeat({ task, readDelay: async () => delay, onError });

  await vi.advanceTimersByTimeAsync(60_000);
  expect(task).toHaveBeenCalledTimes(2);
  expect(onError).toHaveBeenCalledTimes(1);

  delay = 10_000;
  await repetition.restartWait();
  await vi.advanceTimersByTimeAsync(10_000);
  expect(task).toHaveBeenCalledTimes(3);

  repetition.stop();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(task).toHaveBeenCalledTimes(3);
});
