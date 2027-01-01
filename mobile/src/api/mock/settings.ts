// Mock only. The real server will hold these rules. Screens must not use them.
export const settings = {
  /** How long an offer is valid, from the moment it is made or sent. */
  offerHours: 48,
  /** Older material rates are out of date, so no price is made from them. */
  ratesMaxAgeDays: 7,
  /** Time windows that start sooner than this cannot be booked. */
  pickupNoticeHours: 3,
  /** As in the design. There are no pickups on Sundays. */
  pickupDayCount: 5,
  /** Made up. Replace it with the real support number. */
  supportPhone: '04200000000',
  maxAddresses: 10,
} as const;
