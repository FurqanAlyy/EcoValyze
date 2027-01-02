/** Class names in tests are the names in the CSS file. */
module.exports = new Proxy({}, { get: (_target, name) => (name === '__esModule' ? false : name) });
