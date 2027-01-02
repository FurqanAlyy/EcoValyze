// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
import type { AdminError, Handled } from '@/types/admin';
import type { RateId, RatesRecord } from '@/types/rates';
import type { Result } from '@/types/result';
import { isAllowedRate, rateIds } from '@/utils/rates';

import { changeAsAdmin, readAsAdmin, toHandled, toLastAction } from './mock/admin';
import { touch } from './mock/companies';
import { areOutdated, getRates as toRates } from './mock/rates';
import { fail, succeed } from './mock/server';
import { toTime } from './mock/submissions';

export function getRates(): Promise<Result<RatesRecord, AdminError>> {
  return readAsAdmin(({ database, stamp, now }) => {
    const { version, values, changed, history } = database.rates;
    const rates = toRates(database, now);
    return succeed({
      version,
      lastAction: toLastAction(database.rates, stamp),
      values,
      changed,
      confirmedAt: new Date(rates.confirmedAt).toISOString(),
      isOutdated: areOutdated(rates, now),
      history,
    });
  });
}

/**
 * All changes together or none, and it confirms every material rate. Offers that were sent keep
 * their price, because each has its own copy. `nothingChanged`: only rates that are out of date can
 * be confirmed without a change. The backend needs one atomic update that matches the version.
 */
export function publishRates({
  version,
  changes,
}: {
  version: number;
  changes: Partial<Record<RateId, number>>;
}): Promise<Result<undefined, AdminError | 'invalid' | 'nothingChanged'> | Handled> {
  return changeAsAdmin(({ database, stamp, now }) => {
    const { rates } = database;
    if (rates.version !== version) return toHandled(rates);
    const isKnown = Object.keys(changes).every((id) => rateIds.some((known) => known === id));
    const changed = rateIds.flatMap((rateId) => {
      const to = changes[rateId];
      const from = rates.values[rateId];
      return to === undefined || to === from ? [] : [{ rateId, from, to }];
    });
    if (!isKnown || changed.some(({ rateId, to }) => !isAllowedRate(rateId, to))) {
      return fail('invalid');
    }
    const wasOutdated = areOutdated(toRates(database, now), now);
    if (changed.length === 0 && !wasOutdated) return fail('nothingChanged');
    const { adminName: by, at } = stamp;
    changed.forEach(({ rateId, to }) => {
      rates.values[rateId] = to;
      rates.changed[rateId] = { at, by };
    });
    rates.history = [
      ...changed.map((change) => ({ ...change, at, by })),
      ...rates.history,
    ].sort((a, b) => toTime(b.at) - toTime(a.at));
    rates.confirmedAt = at;
    delete database.ratesProblem;
    touch(rates, stamp);
    return succeed(undefined);
  });
}
