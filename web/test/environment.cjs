const { TestEnvironment } = require('jest-environment-jsdom');

/** jsdom with the parts of Node that React Router needs and jsdom does not have. */
module.exports = class extends TestEnvironment {
  async setup() {
    await super.setup();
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
