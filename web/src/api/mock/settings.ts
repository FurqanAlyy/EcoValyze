// Mock only. The real server will hold these rules. The first two are the same as in the mobile app.
export const settings = {
  /** How long an offer is valid, from the moment it is sent. */
  offerHours: 48,
  /** Older material rates are out of date, so no price is made from them. */
  ratesMaxAgeDays: 7,
  /** An agent with this many stops left in one time window gets a warning for the next one. */
  stopsPerWindow: 3,
  /** A payout shows a warning when the bank account changed in the last days. */
  accountWarningDays: 7,
  /** How many smartphones fill a lot. */
  smartphonesPerLot: 50,
  /** A reason that the customer sees is at least this long. */
  reasonLength: 10,
} as const;
