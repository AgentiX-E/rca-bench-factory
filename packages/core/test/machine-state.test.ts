import { describe, expect, it } from 'vitest';
import { MACHINE_FIELDS, MACHINE_PREFIX, machineLine, parseMachineLine } from '../../../scripts/machine-state.mjs';

/**
 * The line a measured step prints about the machine it is running on.
 *
 * A reading records what a step spent and nothing about the box it spent it on, so a
 * series' movement can only be attributed to the tree. The instrument that would say
 * otherwise is already on the runner -- `/proc/loadavg`, the cgroup's throttling
 * counters -- and printing it as one parseable line beside a measured step's own output
 * is what lets the recorder attach the state to the reading (O-141).
 *
 * The line has two properties worth holding: it names every field whether or not the
 * file behind it exists (a missing counter reads as `unknown`, never as a quiet
 * machine), and it round-trips through the parser the recorder uses.
 */

const files = {
  '/proc/loadavg': '0.52 0.48 0.42 1/345 12345\n',
  '/proc/meminfo': 'MemTotal:        8388608 kB\nMemFree:         1234567 kB\nMemAvailable:    5242880 kB\n',
  '/sys/fs/cgroup/cpu.max': '400000 100000\n',
  '/sys/fs/cgroup/cpu.stat': 'usage_usec 1\nuser_usec 1\nsystem_usec 1\nnr_periods 1234\nnr_throttled 5\nthrottled_usec 67890\n',
};

const readOf = (table: Record<string, string>) => (path: string): string | null => table[path] ?? null;

describe('scripts/machine-state.mjs', () => {
  it('prints one line naming every field from the files it is given', () => {
    const line = machineLine(readOf(files), 4);
    expect(line).toBe(
      'RCA-MACHINE cpus=4 load1=0.52 load5=0.48 load15=0.42 memTotalKb=8388608 memAvailableKb=5242880 ' +
        'cpuQuota=400000 cpuPeriod=100000 nrPeriods=1234 nrThrottled=5 throttledUsec=67890',
    );
    expect(line.startsWith(MACHINE_PREFIX)).toBe(true);
  });

  it('names a missing counter unknown rather than zero, because a quiet machine is not a missing file', () => {
    const line = machineLine(readOf({}), 2);
    expect(line).toBe(
      'RCA-MACHINE cpus=2 load1=unknown load5=unknown load15=unknown memTotalKb=unknown ' +
        'memAvailableKb=unknown cpuQuota=unknown cpuPeriod=unknown nrPeriods=unknown ' +
        'nrThrottled=unknown throttledUsec=unknown',
    );
    const parsed = parseMachineLine(line);
    expect(parsed).not.toBeNull();
    expect(parsed!.load1).toBeNull();
    expect(parsed!.nrThrottled).toBeNull();
    expect(parsed!.cpus).toBe(2);
  });

  it('round-trips through the parser the recorder reads job logs with', () => {
    const parsed = parseMachineLine(machineLine(readOf(files), 4));
    expect(parsed).toEqual({
      cpus: 4,
      load1: 0.52,
      load5: 0.48,
      load15: 0.42,
      memTotalKb: 8388608,
      memAvailableKb: 5242880,
      cpuQuota: 400000,
      cpuPeriod: 100000,
      nrPeriods: 1234,
      nrThrottled: 5,
      throttledUsec: 67890,
    });
    expect(Object.keys(parsed!)).toEqual([...MACHINE_FIELDS]);
  });

  it('reads the line out of a timestamped log line, and refuses text that carries none', () => {
    const logged = `2026-12-24T00:00:00.0000000Z ${machineLine(readOf(files), 4)}\n`;
    expect(parseMachineLine(logged)?.nrThrottled).toBe(5);
    expect(parseMachineLine('some other output\n')).toBeNull();
    // A line with the prefix and nothing after it is a printer that failed, not a machine.
    expect(parseMachineLine('RCA-MACHINE \n')).toBeNull();
  });

  it('reads something on a machine whose files exist, whatever they say', () => {
    // The shipped default reads this box. The assertion is the prefix and the field
    // list rather than a number: what a reader needs is that the line is printed.
    const line = machineLine();
    expect(line.startsWith(MACHINE_PREFIX)).toBe(true);
    for (const field of MACHINE_FIELDS) expect(line).toContain(`${field}=`);
  });
});
