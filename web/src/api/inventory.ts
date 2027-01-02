// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
// Only for admins. Nothing here changes what a customer was promised, or an entry of the history.
import type { AdminError, Handled } from '@/types/admin';
import type {
  CustodyStatus,
  CustodyStep,
  DeviceRecord,
  InventoryRow,
  InventorySummary,
  ReceivableDevice,
  ReceivedDevice,
  ReceiveError,
  ReceiveInput,
  ReceiveRefusal,
} from '@/types/inventory';
import type { ListPage, ListQuery } from '@/types/list';
import type { Result } from '@/types/result';
import { isPhoto } from '@/utils/files';
import { normalizeReference } from '@/utils/transferReference';

import { changeAsAdmin, readAsAdmin } from './mock/admin';
import type { Database, StoredDevice, StoredSubmission } from './mock/database';
import { toIso } from './mock/payments';
import { queryList } from './mock/queryList';
import { fail, succeed } from './mock/server';
import { settings } from './mock/settings';
import { getDeviceName, getVerifiedAt } from './mock/submissions';
import {
  addCustody,
  addDevice,
  compareTimes,
  createJourney,
  createReceipt,
  findLot,
  findOpenLot,
  findSubmission,
  findWithAgents,
  getAgentCondition,
  getLotStage,
  getNextLotName,
  getPayment,
  toNewDevice,
  toTag,
} from './mock/warehouse';

export function getInventory(
  query: ListQuery,
): Promise<Result<ListPage<InventoryRow> & InventorySummary, AdminError>> {
  return readAsAdmin(({ database, now }) => {
    const statuses = getLotStatuses(database, now);
    const inside = [...database.devices]
      .reverse()
      .sort((a, b) => compareTimes(b.received.at, a.received.at))
      .map((device) => ({ device, status: statuses.get(device.lot) ?? 'inWarehouse' }))
      .filter(({ status }) => status !== 'handedOver');
    const flagged = new Set(
      inside.flatMap(({ device: { tag, flag } }) => (flag && !flag.checked ? [tag] : [])),
    );
    const rows = [
      ...inside.map(({ device, status }): InventoryRow => ({
        id: device.tag,
        reference: device.reference,
        deviceName: device.model,
        category: device.category,
        status,
        received: { at: device.received.at, condition: device.condition, lot: device.lot },
      })),
      ...findWithAgents(database).map((submission): InventoryRow => ({
        id: submission.reference,
        reference: submission.reference,
        deviceName: getDeviceName(submission),
        category: submission.device.category,
        status: 'withAgent',
        agentName: submission.pickup?.agentName,
      })),
    ];
    const isWithAgents = query.tab === 'agents';
    const page = queryList(
      rows,
      // That tab has no search and no filters, as in the design.
      isWithAgents ? { ...query, search: '', filters: {} } : query,
      {
        searchIn: ({ id, reference, deviceName, received }) => [
          id,
          reference,
          deviceName,
          received?.lot ?? '',
        ],
        tabs: {
          warehouse: ({ status }) => status !== 'withAgent',
          agents: ({ status }) => status === 'withAgent',
        },
        filters: {
          category: ({ category }, value) => category === value,
          status: ({ status }, value) => status === value,
          condition: ({ id }) => flagged.has(id),
        },
      },
    );
    return succeed({
      ...page,
      inWarehouse: inside.length,
      flagged: flagged.size,
      nextTag: toTag(database.nextTag),
    });
  });
}

export function getDevice(tag: string): Promise<Result<DeviceRecord, AdminError | 'notFound'>> {
  return readAsAdmin(({ database, now }) => {
    const device = database.devices.find((item) => item.tag === tag);
    if (!device) return fail('notFound');
    const { flag } = device;
    return succeed({
      tag,
      reference: device.reference,
      deviceName: device.model,
      category: device.category,
      condition: device.condition,
      status: getLotStatuses(database, now).get(device.lot) ?? 'inWarehouse',
      weightGrams: device.weightGrams,
      lot: device.lot,
      ...getPayment(database, device),
      flag: flag && {
        agentCondition: flag.agentCondition,
        note: flag.note,
        photoName: flag.photo.name,
        by: device.received.adminName,
        checked: flag.checked && { by: flag.checked.adminName, at: flag.checked.at },
      },
      history: getHistory(database, device),
    });
  });
}

/** An admin looked at the difference. It stays in the history. */
export function markChecked(
  tag: string,
): Promise<Result<undefined, AdminError | 'notFound'> | Handled> {
  return changeAsAdmin(({ database, stamp }) => {
    const device = database.devices.find((item) => item.tag === tag);
    if (!device?.flag) return fail('notFound');
    const { checked } = device.flag;
    if (checked) return { ok: false as const, error: 'handled' as const, by: checked.adminName };
    device.flag.checked = stamp;
    addCustody(database, {
      tag,
      at: stamp.at,
      by: stamp.adminName,
      title: 'Different condition checked',
    });
    return succeed(undefined);
  });
}

/** For a reference or tag that was typed or scanned. */
export function findReceivable(
  code: string,
): Promise<Result<ReceivableDevice, AdminError> | ReceiveRefusal> {
  return readAsAdmin(({ database, now }) => {
    const found = checkReceivable(database, code);
    if (!found.ok) return found;
    const { submission } = found;
    const { category } = submission.device;
    const lot = findOpenLot(database, category, now);
    return succeed({
      reference: submission.reference,
      deviceName: getDeviceName(submission),
      category,
      agentName: submission.pickup?.agentName ?? '',
      verifiedAt: getVerifiedAt(submission),
      agentCondition: getAgentCondition(submission),
      price: toNewDevice(submission).price,
      isPaid: submission.status === 'paid',
      nextTag: toTag(database.nextTag),
      lot: lot ? { lot: lot.lot, isNew: false } : { lot: getNextLotName(database), isNew: true },
      weightLimits: settings.deviceWeights[category],
    });
  });
}

/**
 * Takes the device. The checks, the tag, the lot and the history are one change. The backend needs
 * the same: a counter for the tags, and unique indexes on the tag and the reference. Sending the
 * same form again returns the same tag.
 */
export function receiveDevice(
  reference: string,
  { requestId, condition, weightGrams, erasure, note, uploadId }: ReceiveInput,
): Promise<Result<ReceivedDevice, ReceiveError> | ReceiveRefusal> {
  return changeAsAdmin(({ database, stamp, now }) => {
    const before = database.devices.find((item) => item.requestId === requestId);
    if (before) return succeed({ tag: before.tag, lot: before.lot });
    const found = checkReceivable(database, reference);
    if (!found.ok) return found;
    const { submission } = found;
    const { min, max } = settings.deviceWeights[submission.device.category];
    if (!Number.isInteger(weightGrams) || weightGrams < min || weightGrams > max) {
      return fail('weightInvalid');
    }
    const agentCondition = getAgentCondition(submission);
    const differs = condition !== agentCondition;
    const written = note?.trim() ?? '';
    const upload = database.uploads.find(({ id }) => id === uploadId);
    if (differs && !written) return fail('noteMissing');
    if (differs && !(upload && isPhoto(upload.file))) return fail('photoMissing');

    const device = addDevice(
      database,
      {
        ...toNewDevice(submission),
        condition,
        weightGrams,
        received: stamp,
        requestId,
        flag:
          differs && upload ? { agentCondition, note: written, photo: upload.file } : undefined,
      },
      now,
    );
    addCustody(
      database,
      ...createJourney(submission).map((entry) => ({ tag: device.tag, ...entry })),
      ...createReceipt(device, erasure),
    );
    if (differs) database.uploads = database.uploads.filter((item) => item !== upload);
    return succeed({ tag: device.tag, lot: device.lot });
  });
}

function checkReceivable(
  database: Database,
  code: string,
): { ok: true; submission: StoredSubmission } | ReceiveRefusal {
  const wanted = normalizeReference(code);
  const device = database.devices.find(
    ({ tag, reference }) =>
      normalizeReference(tag) === wanted || normalizeReference(reference) === wanted,
  );
  if (device) {
    const { reference, tag, received } = device;
    return { ok: false, error: 'received', reference, tag, at: received.at, by: received.adminName };
  }
  const submission = database.submissions.find(
    ({ reference }) => normalizeReference(reference) === wanted,
  );
  if (!submission) return { ok: false, error: 'unknown' };
  const { status } = submission;
  if (status === 'declined' || status === 'cancelled') return { ok: false, error: 'ended', status };
  if (status !== 'deviceVerified' && status !== 'paid') {
    return { ok: false, error: 'notVerified', status };
  }
  return { ok: true, submission };
}

/** The device is where its lot is. */
function getLotStatuses(database: Database, now: number): Map<string, CustodyStatus> {
  return new Map(
    database.lots.map((lot) => {
      const stage = getLotStage(database, lot, now);
      const isOpen = stage === 'open' || stage === 'ready';
      return [lot.lot, stage === 'handedOver' ? stage : isOpen ? 'inWarehouse' : 'sealed'];
    }),
  );
}

/** What was saved for the device, then what happened to its whole lot, then what comes next. */
function getHistory(database: Database, { tag, reference, lot: name }: StoredDevice): CustodyStep[] {
  const lot = findLot(database, name);
  const collected = database.purchases.find((item) => item.lot === name)?.collected;
  const submission = findSubmission(database, reference);
  const steps: CustodyStep[] = [
    ...database.custody
      .filter((entry) => entry.tag === tag)
      .map(({ title, by, note, at }) => ({ title, by, note, at })),
    ...(submission?.payment
      ? [
          {
            title: 'Customer paid',
            by: submission.payment.by.adminName,
            at: submission.payment.paidAt,
          },
        ]
      : []),
    ...(lot?.seals ?? []).flatMap(({ number, adminName, at, opened }) => [
      { title: 'Weighed and sealed', by: adminName, note: `seal ${number}`, at },
      ...(opened
        ? [
            {
              title: 'Seal opened',
              by: opened.adminName,
              note: `seal ${number}. ${opened.reason}`,
              at: opened.at,
            },
          ]
        : []),
    ]),
    ...(collected
      ? [
          {
            title: 'Handed over to a recycler',
            by: collected.by,
            note: collected.vehicle,
            at: toIso(collected.at),
          },
        ]
      : []),
  ].sort((a, b) => compareTimes(a.at, b.at));
  const isSealed = lot?.seals.at(-1) !== undefined && !lot.seals.at(-1)?.opened;
  return [
    ...steps,
    ...(isSealed ? [] : [{ title: 'Weighed and sealed', note: 'When the lot is ready' }]),
    ...(collected
      ? []
      : [{ title: 'Handed over to a recycler', note: 'After the lot is sold and paid' }]),
  ];
}
