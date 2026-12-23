import { createServer, type Server } from 'node:http';
import { afterAll, describe, expect, it } from 'vitest';
import { pullClickHouseLogs } from '../src/ingest/clickhouse.js';
import { pullElasticsearchLogs } from '../src/ingest/elasticsearch.js';
import { pullJaegerTraces } from '../src/ingest/jaeger.js';
import { pullKubernetesEvents } from '../src/ingest/kubernetes.js';
import { pullLokiLogs } from '../src/ingest/loki.js';
import { pullPrometheusMetrics } from '../src/ingest/prometheus.js';
import { MAX_TIMER_MS, timerRefusal } from '../src/util/time.js';

/**
 * Every puller's stated timeout must be a timer, before any request exists.
 *
 * `AbortSignal.timeout(3_000_000_000)` does not wait three billion milliseconds:
 * Node prints `TimeoutOverflowWarning ... Timeout duration was set to 1` and
 * aborts within the millisecond. A zero, negative, `NaN` or infinite value is not
 * a timer either. The CLI accepted any positive integer, so
 * `--timeout-ms 3000000000` reached the fetch and turned a stated wait into an
 * instant failure whose message named the number as if it had been honoured.
 *
 * A direct caller has no CLI in front of it at all, so the rule lives beside the
 * pullers and must hold for every one of the six backends. The server here never
 * answers; a case that reached it would cost the timeout it was given (or, under
 * the defect, one millisecond) and would show up in `hits`.
 */

const servers: Server[] = [];
let hits = 0;

afterAll(async () => {
  await Promise.all(
    servers.map(
      (server) =>
        new Promise<void>((resolve) => {
          server.closeAllConnections();
          server.close(() => resolve());
        }),
    ),
  );
});

async function hangingServer(): Promise<string> {
  const server = createServer(() => {
    hits += 1;
    // Never answer: the client's own timeout has to end the wait.
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('the fixture server did not bind');
  return `http://127.0.0.1:${address.port}`;
}

const BAD = [0, -5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 31] as const;

const WINDOW = { start: 1_700_000_000, end: 1_700_000_060 } as const;

describe('a puller timeout must fit a timer, before any request', () => {
  it.each([
    [
      'Prometheus',
      (baseUrl: string, timeoutMs: number) =>
        pullPrometheusMetrics({ baseUrl, query: 'up', ...WINDOW, step: '15s', timeoutMs }),
    ],
    [
      'Loki',
      (baseUrl: string, timeoutMs: number) =>
        pullLokiLogs({
          baseUrl,
          query: '{app="checkout"}',
          ...WINDOW,
          limit: 100,
          direction: 'backward',
          serviceLabel: 'service_name',
          timeoutMs,
        }),
    ],
    [
      'Jaeger',
      (baseUrl: string, timeoutMs: number) =>
        pullJaegerTraces({ baseUrl, service: 'checkout', ...WINDOW, limit: 20, timeoutMs }),
    ],
    [
      'Elasticsearch',
      (baseUrl: string, timeoutMs: number) =>
        pullElasticsearchLogs({
          baseUrl,
          ...WINDOW,
          index: 'payments-*',
          size: 100,
          timestampFormat: 'iso8601',
          sortDirection: 'asc',
          fields: { timestamp: '@timestamp', message: 'message', service: 'service.name' },
          timeoutMs,
        }),
    ],
    [
      'Kubernetes',
      (baseUrl: string, timeoutMs: number) =>
        pullKubernetesEvents({
          baseUrl,
          service: 'payments',
          token: 'sa-token',
          limit: 50,
          timestampField: 'lastTimestamp',
          timeoutMs,
        }),
    ],
    [
      'ClickHouse',
      (baseUrl: string, timeoutMs: number) =>
        pullClickHouseLogs({
          baseUrl,
          query: 'SELECT ts, service_name, body FROM otel_logs',
          columns: { timestamp: 'ts', message: 'body', service: 'service_name' },
          limit: 100,
          user: 'default',
          timeoutMs,
        }),
    ],
  ])('%s refuses every value that cannot be a timer', async (subject, pull) => {
    const baseUrl = await hangingServer();
    for (const timeoutMs of BAD) {
      const result = await pull(baseUrl, timeoutMs);
      expect(result.ok, `${subject} accepted timeout ${String(timeoutMs)}`).toBe(false);
      if (result.ok) continue;
      if (Number.isFinite(timeoutMs) && timeoutMs > 0) {
        expect(result.error).toContain(`${subject} timeout must fit a timer`);
      } else {
        expect(result.error).toContain(`${subject} timeout must be a positive finite number of milliseconds`);
      }
    }
    expect(hits, 'a refused timeout reached the server').toBe(0);
  });
});

describe('the shared timer rule', () => {
  it('accepts a timer and names the subject in both refusals', () => {
    expect(timerRefusal('Probe', 1)).toBeNull();
    expect(timerRefusal('Probe', MAX_TIMER_MS)).toBeNull();
    expect(timerRefusal('Probe', MAX_TIMER_MS + 1)).toBe(
      `Probe timeout must fit a timer: at most ${String(MAX_TIMER_MS)} ms; got ${String(MAX_TIMER_MS + 1)}`,
    );
    expect(timerRefusal('Probe', 0)).toBe('Probe timeout must be a positive finite number of milliseconds; got 0');
    expect(timerRefusal('Probe', Number.NaN)).toBe(
      'Probe timeout must be a positive finite number of milliseconds; got NaN',
    );
  });
});
