import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { describe, expect, it } from 'vitest';
import { requestSignal } from '../src/llm/timeout.js';
import { createOpenAiCompatibleProvider } from '../src/llm/openai-compat.js';
import { createAnthropicProvider } from '../src/llm/anthropic.js';
import { createLlmProvider, LLM_PROVIDER_IDS, LLM_PROVIDER_ENV_VARS } from '../src/llm/registry.js';

/**
 * A request states its patience, and a hung endpoint cannot hold the step until
 * the job ceiling (O-149, finding 677).
 *
 * Until this round every adapter sent `max_tokens` -- a ceiling on what a call may
 * cost -- and no timeout, so an endpoint that accepted the connection and never
 * answered held the step to the workflow's own bound. The defect is not a missing
 * constant: no run in this repository has ever measured a slow-but-valid
 * completion, so baking a number in would be the very gate that fails the
 * harmless case this repository refused twice. The mechanism is therefore
 * caller-stated: one `timeoutMs` field in the provider-agnostic options shape,
 * forwarded identically to every adapter, defaulting to no signal so today's
 * behaviour is preserved until an operator states a measured value.
 *
 * Tests are real: the hang is a local HTTP server that never answers, the signal
 * is a real `AbortSignal`, and no mocking framework is involved.
 */

const openAiOptions = {
  apiKey: 'secret-key',
  model: 'm',
  baseUrl: 'https://example.test/v1',
  name: 'X',
};

const okResponse = (body: unknown): Response =>
  ({ ok: true, status: 200, text: async () => JSON.stringify(body) }) as Response;

describe('requestSignal · patience is caller-stated, never baked in', () => {
  it('returns no signal when the caller states no timeout', () => {
    expect(requestSignal(undefined)).toBeUndefined();
  });

  it('builds a real AbortSignal that fires after the stated patience', async () => {
    const signal = requestSignal(25);
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal?.aborted).toBe(false);
    await new Promise<void>((resolve) => setTimeout(resolve, 60));
    expect(signal?.aborted).toBe(true);
  });

  it('refuses zero, a negative number, NaN and infinity rather than aborting instantly', () => {
    for (const bad of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => requestSignal(bad)).toThrow(/positive finite number of milliseconds/);
    }
  });

  it('refuses a patience beyond what a timer holds, rather than aborting at once', () => {
    // Measured: `AbortSignal.timeout(3_000_000_000)` does not wait. Node prints
    // `TimeoutOverflowWarning: ... does not fit into a 32-bit signed integer.
    // Timeout duration was set to 1` and the signal fires within the same
    // millisecond -- the instant abort on a healthy request this module exists
    // to refuse. 2147483647 (2^31 - 1) is the largest delay a timer holds, and
    // it is a fact about the platform, which is why the bound is written here
    // as the platform's number and not through an export of ours.
    for (const bad of [2 ** 31, 3_000_000_000, Number.MAX_SAFE_INTEGER]) {
      expect(() => requestSignal(bad)).toThrow(/at most 2147483647 ms/);
    }
  });

  it('accepts the largest delay a timer holds, and it does not fire at once', () => {
    const signal = requestSignal(2 ** 31 - 1);
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal?.aborted).toBe(false);
  });
});

describe('the adapters attach the signal to fetch when a timeout is stated', () => {
  it('the OpenAI-compatible core carries the signal on the wire', async () => {
    const seen: RequestInit[] = [];
    const provider = createOpenAiCompatibleProvider({
      ...openAiOptions,
      timeoutMs: 5000,
      fetchImpl: (async (_url: string, init: RequestInit) => {
        seen.push(init);
        return okResponse({ choices: [{ message: { content: 'answer' } }] });
      }) as unknown as typeof fetch,
    });
    await provider.generate('hello');
    expect(seen).toHaveLength(1);
    expect(seen[0]?.signal).toBeInstanceOf(AbortSignal);
  });

  it('the OpenAI-compatible core carries no signal when none is stated', async () => {
    const seen: RequestInit[] = [];
    const provider = createOpenAiCompatibleProvider({
      ...openAiOptions,
      fetchImpl: (async (_url: string, init: RequestInit) => {
        seen.push(init);
        return okResponse({ choices: [{ message: { content: 'answer' } }] });
      }) as unknown as typeof fetch,
    });
    await provider.generate('hello');
    expect(seen[0]?.signal).toBeUndefined();
  });

  it('Anthropic carries the signal on the wire', async () => {
    const seen: RequestInit[] = [];
    const provider = createAnthropicProvider({
      apiKey: 'k',
      baseUrl: 'https://example.test',
      timeoutMs: 5000,
      fetchImpl: (async (_url: string, init: RequestInit) => {
        seen.push(init);
        return okResponse({ content: [{ type: 'text', text: 'answer' }] });
      }) as unknown as typeof fetch,
    });
    await provider.generate('hello');
    expect(seen[0]?.signal).toBeInstanceOf(AbortSignal);
  });

  it('the registry forwards one timeout to every provider identically', async () => {
    for (const id of LLM_PROVIDER_IDS) {
      const seen: RequestInit[] = [];
      const built = createLlmProvider(id, {
        apiKey: 'k',
        baseUrl: 'https://example.test',
        timeoutMs: 5000,
        fetchImpl: (async (_url: string, init: RequestInit) => {
          seen.push(init);
          return okResponse({
            choices: [{ message: { content: 'answer' } }],
            content: [{ type: 'text', text: 'answer' }],
          });
        }) as unknown as typeof fetch,
      });
      expect(built.ok, `provider ${id} should build with a stated timeout`).toBe(true);
      if (built.ok) {
        await built.provider.generate('hello');
        expect(seen[0]?.signal, `${id} must carry the signal`).toBeInstanceOf(AbortSignal);
      }
    }
  });
});

describe('the registry refuses a patience the wire would refuse', () => {
  it('refuses a non-positive, non-finite or unholdable timeout at build, before any request', () => {
    // The rule has one reader: the registry asks the same function the signal is
    // built by, so a value that would abort the first request cannot be accepted
    // at construction and paid for as a "transport failure" on every sample.
    for (const id of LLM_PROVIDER_IDS) {
      for (const bad of [Number.NaN, 0, -5, Number.POSITIVE_INFINITY, 2 ** 31]) {
        const built = createLlmProvider(id, { apiKey: 'k', timeoutMs: bad });
        expect(built.ok, `provider ${id} must refuse ${String(bad)}`).toBe(false);
        if (!built.ok) expect(built.error).toMatch(/LLM timeout must/);
      }
    }
  });

  it('still builds every provider for a timeout a timer holds', () => {
    for (const id of LLM_PROVIDER_IDS) {
      const built = createLlmProvider(id, { apiKey: 'k', timeoutMs: 2 ** 31 - 1 });
      expect(built.ok, `provider ${id} must accept the largest patience`).toBe(true);
    }
  });
});

describe('a hung endpoint is cut off at the stated patience', () => {
  it('a local server that never answers is aborted, rather than holding the call open', async () => {
    const server: Server = createServer(() => {
      // Accept the connection and never write a response.
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    try {
      const provider = createOpenAiCompatibleProvider({
        ...openAiOptions,
        baseUrl: `http://127.0.0.1:${port}`,
        timeoutMs: 40,
      });
      const started = Date.now();
      await expect(provider.generate('hello')).rejects.toThrow();
      expect(Date.now() - started).toBeLessThan(3000);
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});

describe('the neutral timeout variable is owned by the registry', () => {
  it('names one variable, not a vendor-specific one', () => {
    expect(LLM_PROVIDER_ENV_VARS.timeoutMs).toBe('RCA_BENCH_LLM_TIMEOUT_MS');
  });
});
