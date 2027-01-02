// Mock only. The real server will hold these rules. The rules that an admin can change are in the saved rates.
export const settings = {
  /** An invited agent can set a password this long. */
  invitationDays: 7,
  /** A document that ends within these days is flagged. */
  documentWarningDays: 30,
  /** An area with fewer devices is hidden on the heatmap. */
  smallestArea: 5,
  /** An agent with this many stops left in one time window gets a warning for the next one. */
  stopsPerWindow: 3,
  /** A payout shows a warning when the bank account changed in the last days. */
  accountWarningDays: 7,
  /** A lot is ready with this many devices, or this many full days after it opened. */
  lotSize: 50,
  lotDays: 30,
  /** The measured weight of a lot can differ this much from its devices without a note. */
  sealDifferencePercent: 3,
  /** How many photos of a seal are kept. */
  sealPhotos: 4,
  /** What one device can weigh, in grams. Anything else is a mistake. */
  deviceWeights: {
    smartphone: { min: 80, max: 500 },
    tablet: { min: 200, max: 1200 },
    laptop: { min: 700, max: 5000 },
  },
  /** A reason for a customer, or for opening a seal, is at least this long. */
  reasonLength: 10,
} as const;
