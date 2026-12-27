import { now } from '../state.ts';
import type { TryOnRow } from '../types.ts';

const dayOf = (at: number) => new Date(at).toISOString().slice(0, 10);

export function stats(log: readonly TryOnRow[], days: number) {
  const series = Array.from({ length: days }, (_, i) => {
    const date = dayOf(Date.now() - (days - 1 - i) * 86_400_000);
    const jobs = log.filter((t) => t.created_at.startsWith(date));
    const count = (test: (t: (typeof jobs)[number]) => boolean) => jobs.filter(test).length;
    const failed = count((t) => t.status === 'failed');
    const timed_out = count((t) => t.failure_code === 'TIMED_OUT');
    return {
      date,
      started: jobs.length,
      ready: count((t) => t.status === 'ready' || t.status === 'expired'),
      failed,
      timed_out,
      pending: count((t) => t.status === 'pending'),
      simulated: 0,
      credits_spent: jobs.length,
      credits_returned: failed - timed_out,
      credits_used: jobs.length - failed + timed_out,
    };
  });
  const sum = (key: Exclude<keyof (typeof series)[number], 'date'>) => series.reduce((n, d) => n + d[key], 0);
  const inRange = log.filter((t) => t.created_at >= series[0]!.date);
  const done = inRange.filter((t) => t.status !== 'failed').map((t) => t.duration_seconds ?? 0);
  const failures_by_code: Record<string, number> = {};
  for (const { failure_code: code } of inRange) if (code) failures_by_code[code] = (failures_by_code[code] ?? 0) + 1;
  return {
    days,
    generated_at: now(),
    series,
    totals: Object.fromEntries(
      (['started', 'ready', 'failed', 'timed_out', 'credits_spent', 'credits_returned', 'credits_used'] as const).map((k) => [
        k,
        sum(k),
      ]),
    ),
    failures_by_code,
    speed: {
      finished: done.length,
      average_seconds: done.length > 0 ? done.reduce((a, b) => a + b, 0) / done.length : null,
      within_target_share: done.length > 0 ? done.filter((s) => s <= 45).length / done.length : null,
      target_seconds: 45,
    },
    today: { global_used: series.at(-1)!.started, global_limit: 35, mode: 'simulated' },
  };
}
