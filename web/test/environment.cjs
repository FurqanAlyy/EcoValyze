const { TestEnvironment } = require('jest-environment-jsdom');

/** jsdom with the parts of Node that the app and React Router need and jsdom does not have. */
module.exports = class extends TestEnvironment {
  async setup() {
    await super.setup();
    // jsdom has no `crypto.subtle`, which hashes the passwords.
    Object.defineProperty(this.global, 'crypto', { value: crypto });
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
