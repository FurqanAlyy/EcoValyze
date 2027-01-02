// Mock only. Chosen on the development-only Test options screen.

/** `replyLost` creates the submission, but the phone never hears back. */
export type NextUpload = 'works' | 'blurry' | 'fails' | 'replyLost';

/** `slow` takes longer than the app waits. `noConnection` loses three progress replies. */
export type NextAssessment =
  | 'identified'
  | 'noDamage'
  | 'notIdentified'
  | 'slow'
  | 'fails'
  | 'noConnection';

/** What a person does with the newest device under review. */
export type NextReview = 'waits' | 'asksForPhotos' | 'noOffer' | 'sendsOffer';

/** `expiresOnAccept`: open when it is shown, but expired when the user accepts it. */
export type NextOffer = 'works' | 'expired' | 'expiresOnAccept' | 'noRates' | 'noConnection';

/** `noConnection` applies to the next Save account or Confirm pickup. */
export type NextPickup = 'works' | 'fullWindow' | 'noBankAccount' | 'noConnection';

/**
 * `agentStarted`: the agent starts just before the next change or cancellation. `wrongPrice`: the
 * next revised offer does not add up. `noConnection` applies to the next change, cancellation,
 * answer to a revised offer or opened notification.
 */
export type NextUpdate = 'works' | 'agentStarted' | 'wrongPrice' | 'noConnection';

/** `slow` answers after a few seconds, to see the waiting state. */
export type NextAnswer = 'works' | 'slow' | 'noConnection';

/** `noConnection` applies to the next change in Profile or Payout details. */
export type NextSave = 'works' | 'noConnection';

/**
 * For the next load of Pickups or Route. `mapFails` sends locations that cannot be drawn.
 * `noConnection` applies to the next request by an agent, except the profile.
 */
export type NextAgent = 'works' | 'mapFails' | 'noPickups' | 'allCollected' | 'noConnection';

/** What the customer answers the next time an agent checks for a reply to a revised offer. */
export type NextReply = 'waits' | 'approves' | 'declines';

/** `skip`: the agent who waits now can leave at once, without the 15 minutes. */
export type NextWait = 'full' | 'skip';

/** Each choice is used once and then returns to its default. Outside development it is ignored. */
function createOption<Value extends string>(defaultValue: Value) {
  let next = defaultValue;
  return {
    get: () => next,
    set: (value: Value) => {
      if (__DEV__) next = value;
    },
    take: () => {
      const value = __DEV__ ? next : defaultValue;
      next = defaultValue;
      return value;
    },
    /** Uses the choice only if it is this one, for choices that belong to different requests. */
    takeIf: (value: Value) => {
      if (!__DEV__ || next !== value) return false;
      next = defaultValue;
      return true;
    },
  };
}

const upload = createOption<NextUpload>('works');
export const getNextUpload = upload.get;
export const setNextUpload = upload.set;
export const takeNextUpload = upload.take;

const assessment = createOption<NextAssessment>('identified');
export const getNextAssessment = assessment.get;
export const setNextAssessment = assessment.set;
export const takeNextAssessment = assessment.take;

const review = createOption<NextReview>('waits');
export const getNextReview = review.get;
export const setNextReview = review.set;
export const takeReviewOutcome = review.takeIf;

const offer = createOption<NextOffer>('works');
export const getNextOffer = offer.get;
export const setNextOffer = offer.set;
export const takeOfferProblem = offer.takeIf;

const pickup = createOption<NextPickup>('works');
export const getNextPickup = pickup.get;
export const setNextPickup = pickup.set;
export const takePickupProblem = pickup.takeIf;

const update = createOption<NextUpdate>('works');
export const getNextUpdate = update.get;
export const setNextUpdate = update.set;
export const takeUpdateProblem = update.takeIf;

const answer = createOption<NextAnswer>('works');
export const getNextAnswer = answer.get;
export const setNextAnswer = answer.set;
export const takeNextAnswer = answer.take;

const save = createOption<NextSave>('works');
export const getNextSave = save.get;
export const setNextSave = save.set;
export const takeSaveProblem = save.takeIf;

const agent = createOption<NextAgent>('works');
export const getNextAgent = agent.get;
export const setNextAgent = agent.set;
export const takeAgentProblem = agent.takeIf;

const reply = createOption<NextReply>('waits');
export const getNextReply = reply.get;
export const setNextReply = reply.set;
export const takeNextReply = reply.take;

const wait = createOption<NextWait>('full');
export const getNextWait = wait.get;
export const setNextWait = wait.set;
export const takeWaitOption = wait.takeIf;
