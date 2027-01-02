const { TestEnvironment } = require('jest-environment-jsdom');

/** jsdom with the parts of Node that the app and React Router need and jsdom does not have. */
module.exports = class extends TestEnvironment {
  async setup() {
    await super.setup();
    // jsdom has no `crypto.subtle`, which hashes the passwords.
    Object.defineProperty(this.global, 'crypto', { value: crypto });
    Object.defineProperty(this.global.navigator, 'locks', { value: createLocks() });
    Object.assign(this.global, {
      AbortController,
      AbortSignal,
      Headers,
      Request,
      Response,
      TextDecoder,
      TextEncoder,
    });
  }
};

/** The part of the browser's locks that the mock database uses: one holder at a time, in order. */
function createLocks() {
  const queues = new Map();
  return {
    request(name, callback) {
      const turn = (queues.get(name) ?? Promise.resolve()).then(() => callback());
      queues.set(
        name,
        turn.catch(() => undefined),
      );
      return turn;
    },
  };
}
