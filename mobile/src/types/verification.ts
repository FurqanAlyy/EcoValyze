import type { AgentStop } from './agent';
import type { IsoDate, IsoDateTime, PhotoSource, Pkr } from './submission';

export type CheckId =
  | 'model'
  | 'power'
  | 'screen'
  | 'frame'
  | 'back'
  | 'keyboard'
  | 'battery'
  | 'port'
  | 'speakers';

/** What the agent can choose after "Differs". The list comes from the API. */
export type ActualCondition = {
  id: string;
  label: string;
  /** False for what is recorded without a new price, such as a better condition. */
  changesPrice: boolean;
};

export type DeviceCheck = {
  id: CheckId;
  name: string;
  /** What the customer said or the photos showed. */
  declared: string;
  actualConditions: ActualCondition[];
};

export type CheckAnswer = { result: 'match' } | { result: 'differs'; actualId: string };
/** A check without an answer is missing. */
export type CheckAnswers = Partial<Record<CheckId, CheckAnswer>>;

/** What the agent sends. It never has a price, because only the server calculates one. */
export type InspectionInput = {
  answers: CheckAnswers;
  photos: PhotoSource[];
  /** For the office. The customer does not see it. */
  notes: string;
};

export type NoPriceReason = 'differentModel' | 'noValidPrice';

export type PricePreview =
  | { outcome: 'unchanged' }
  | { outcome: 'noPrice'; reason: NoPriceReason }
  | {
      outcome: 'revised';
      differences: { id: CheckId; name: string; declared: string; actual: string }[];
      agreedOffer: Pkr;
      /** Negative. */
      change: Pkr;
      amount: Pkr;
    };

export type VisitStep =
  | 'notStarted'
  | 'checking'
  | 'waiting'
  | 'approved'
  /** The customer declined, and the agent still has the device. */
  | 'returnDevice'
  | 'collected'
  | 'returned'
  /** Closed without a price. The device never left the customer. */
  | 'leftWithCustomer'
  /** The agent left before the customer answered a revised offer. */
  | 'leftWithoutReply'
  | 'notAvailable';

/** One visit from Start verification until it is closed. */
export type VisitProgress = {
  date: IsoDate;
  stop: AgentStop;
  step: VisitStep;
  checks: DeviceCheck[];
  /** The price that holds now: the revised one only after the customer approved it. */
  agreedPrice: Pkr | null;
  revisedOffer: {
    amount: Pkr;
    agreedOffer: Pkr;
    sentAt: IsoDateTime;
    photo?: PhotoSource;
  } | null;
  /** True when the agent has waited long enough for an answer. The server decides. */
  canLeave: boolean;
  /** How long the customer can still answer after the agent leaves. */
  answerHours: number;
  /** What to do after this visit. */
  next: AgentStop | null;
  /** Without cancelled, declined and closed visits. */
  totalCount: number;
};
