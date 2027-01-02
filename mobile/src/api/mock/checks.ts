// Mock only. The list of checks and what each difference costs. The amounts are those of the admin
// design "Condition deductions". The real server holds them, and the app never calculates a price.
import type { DeviceCategory, Pkr, RevisedOffer, Submission } from '@/types/submission';
import type {
  ActualCondition,
  CheckAnswers,
  CheckId,
  DeviceCheck,
  NoPriceReason,
} from '@/types/verification';
import { addsUp, getTotalDeduction } from '@/utils/offers';
import { getAgreedPrice, getModel, getSubmissionName } from '@/utils/submissions';

type Rates = Record<DeviceCategory, Pkr>;
type Deduction = RevisedOffer['deductions'][number];
type Condition = {
  id: string;
  label: string;
  /** Missing when it does not change the price. */
  deduction?: Omit<Deduction, 'amount'> & { amounts: Rates };
  /** No price can be made for another model. */
  isOtherDevice?: boolean;
};
type Check = Omit<DeviceCheck, 'actualConditions'> & { conditions: Condition[] };

const rates = (smartphone: Pkr, laptop: Pkr, tablet: Pkr): Rates => ({ smartphone, laptop, tablet });
function costs(id: string, label: string, name: string, finding: string, amounts: Rates): Condition {
  return { id, label, deduction: { label: name, finding, amounts } };
}

const better: Condition = { id: 'better', label: 'Better than declared' };
const notChecked: Condition = { id: 'notChecked', label: 'Cannot be checked without power' };

const conditions = {
  noPower: costs('noPower', 'Does not power on', 'Does not power on', 'a power fault', rates(380, 1400, 520)),
  crackedScreen: costs('crackedScreen', 'Cracked', 'Cracked screen', 'a cracked screen', rates(180, 900, 320)),
  worseScreen: costs('worseScreen', 'Worse than declared', 'Screen worse than declared', 'more screen damage', rates(100, 600, 160)),
  scratchedFrame: costs('scratchedFrame', 'Scratched', 'Scratched frame', 'a scratched frame', rates(40, 120, 60)),
  bentFrame: costs('bentFrame', 'Bent', 'Bent frame', 'a bent frame', rates(150, 450, 220)),
  crackedBack: costs('crackedBack', 'Cracked', 'Cracked back cover', 'a cracked back', rates(200, 250, 240)),
  battery: costs('battery', 'Does not hold charge', 'Battery', 'a battery fault', rates(120, 500, 180)),
  port: costs('port', 'Does not charge', 'Charging port', 'a charging fault', rates(80, 250, 90)),
  speakers: costs('speakers', 'No sound', 'Speakers', 'a speaker fault', rates(60, 150, 70)),
  // Only offered for laptops, as in the design.
  keyboard: costs('keyboard', 'Keys do not work', 'Keyboard', 'a keyboard fault', rates(0, 450, 0)),
} as const;

function createChecks(submission: Submission): Check[] {
  const { device, review, assessment } = submission;
  const damage = (review ?? assessment)?.visibleDamage ?? [];
  const find = (part: RegExp) => damage.find(({ title }) => part.test(title));
  const screen = find(/screen/i);
  // The place of a scratch is in its detail, such as "Frame, right side".
  const frame =
    find(/frame|corner|hinge|edge/i) ?? damage.find(({ detail }) => /^frame/i.test(detail));
  const back = find(/\bback\b|\blid\b/i);
  const keyboard = find(/keyboard/i);
  const weakBattery = find(/battery/i);
  const model = getModel(submission)?.name ?? device.model ?? getSubmissionName(submission);
  const hasStorage = device.storage !== 'notSure';
  const working = 'Assumed working';

  const list: (Check | false)[] = [
    {
      id: 'model',
      name: 'Model',
      declared: hasStorage ? `${model}, ${device.storage}` : model,
      conditions: [
        { id: 'otherModel', label: 'Different model', isOtherDevice: true },
        ...(hasStorage
          ? [{ id: 'otherStorage', label: 'Different storage', isOtherDevice: true }]
          : []),
      ],
    },
    {
      id: 'power',
      name: 'Powers on',
      declared: { yes: 'Yes', no: 'No', notSure: 'Not sure, assumed yes' }[device.powersOn],
      conditions: [device.powersOn === 'no' ? better : conditions.noPower],
    },
    {
      id: 'screen',
      name: 'Screen',
      declared: screen ? shorten(screen) : 'No damage',
      conditions: screen ? [conditions.worseScreen, better] : [conditions.crackedScreen],
    },
    {
      id: 'frame',
      name: 'Frame',
      declared: frame?.title ?? 'No damage',
      conditions: frame
        ? [conditions.bentFrame, better]
        : [conditions.scratchedFrame, conditions.bentFrame],
    },
    {
      id: 'back',
      name: 'Back cover',
      declared: back?.title ?? 'No damage',
      conditions: /crack/i.test(back?.title ?? '')
        ? [better]
        : [conditions.crackedBack, ...(back ? [better] : [])],
    },
    device.category === 'laptop' && {
      id: 'keyboard',
      name: 'Keyboard',
      declared: keyboard?.title ?? working,
      conditions: [conditions.keyboard, notChecked, ...(keyboard ? [better] : [])],
    },
    {
      id: 'battery',
      name: 'Battery',
      declared: weakBattery?.title ?? working,
      conditions: [...(weakBattery ? [better] : [conditions.battery]), notChecked],
    },
    { id: 'port', name: 'Charging port', declared: working, conditions: [conditions.port, notChecked] },
    { id: 'speakers', name: 'Speakers', declared: working, conditions: [conditions.speakers, notChecked] },
  ];
  const checks = list.filter((check) => check !== false);
  // What an earlier agent found is already in the agreed price, so it is declared now.
  const known = getKnownDamage(submission);
  return checks.map((check) => {
    const isKnown = ({ deduction }: Condition) => known.some(({ label }) => label === deduction?.label);
    const found = check.conditions.find(isKnown)?.deduction?.finding;
    if (!found) return check;
    const others = check.conditions.filter((item) => !isKnown(item) && item.id !== better.id);
    return {
      ...check,
      declared: `${found.charAt(0).toUpperCase()}${found.slice(1)}`,
      conditions: [...others, better],
    };
  });
}

/** From a revised offer that the customer approved after the agent had left. */
export function getKnownDamage({ revisedOffer }: Submission): Deduction[] {
  const isKnown = revisedOffer?.decision === 'approved' && revisedOffer.expiresAt !== undefined;
  return isKnown ? revisedOffer.deductions : [];
}

/** "Cracked screen" and "Lower left corner" become "Cracked, lower left corner". */
function shorten({ title, detail }: { title: string; detail: string }): string {
  const what = title.replace(/\s*screen\s*/i, ' ').trim() || title;
  return detail ? `${what}, ${detail.charAt(0).toLowerCase()}${detail.slice(1)}` : what;
}

/** 8 checks, and 9 for a laptop. The deductions stay on the server. */
export function getChecks(submission: Submission): DeviceCheck[] {
  return createChecks(submission).map(({ conditions: list, ...check }) => ({
    ...check,
    actualConditions: list.map(({ id, label, deduction, isOtherDevice }): ActualCondition => ({
      id,
      label,
      changesPrice: deduction !== undefined || isOtherDevice === true,
    })),
  }));
}

/** One line of the record of a visit. */
export type InspectedItem = { id: CheckId; name: string; declared: string; actual: string | null };

export type Evaluation =
  | { outcome: 'incomplete' }
  | { outcome: 'unchanged'; items: InspectedItem[] }
  | { outcome: 'noPrice'; reason: NoPriceReason; items: InspectedItem[] }
  | { outcome: 'revised'; items: InspectedItem[]; deductions: (Deduction & { id: CheckId })[]; amount: Pkr };

/**
 * Works out what the answers mean. With a different model the other checks are not needed.
 * `incomplete`: a check has no answer, or one that is not in its list.
 */
export function evaluateAnswers(submission: Submission, answers: CheckAnswers): Evaluation {
  const items: InspectedItem[] = [];
  const deductions: (Deduction & { id: CheckId })[] = [];
  let isOtherDevice = false;
  let isComplete = true;
  for (const { id, name, declared, conditions: list } of createChecks(submission)) {
    const answer = answers[id];
    const actual =
      answer?.result === 'differs' ? list.find((item) => item.id === answer.actualId) : undefined;
    if (!answer || (answer.result === 'differs' && !actual)) {
      isComplete = false;
      continue;
    }
    items.push({ id, name, declared, actual: actual?.label ?? null });
    if (actual?.isOtherDevice) isOtherDevice = true;
    if (actual?.deduction) {
      const { label, finding, amounts } = actual.deduction;
      deductions.push({ id, label, finding, amount: -amounts[submission.device.category] });
    }
  }
  if (isOtherDevice) return { outcome: 'noPrice', reason: 'differentModel', items };
  if (!isComplete) return { outcome: 'incomplete' };
  if (deductions.length === 0) return { outcome: 'unchanged', items };
  const { offer } = submission;
  const agreed = offer && addsUp(offer) ? (getAgreedPrice(submission) ?? 0) : 0;
  const amount = agreed + getTotalDeduction({ deductions });
  return amount > 0
    ? { outcome: 'revised', items, deductions, amount }
    : { outcome: 'noPrice', reason: 'noValidPrice', items };
}
