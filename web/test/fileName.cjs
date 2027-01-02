const path = require('path');

/** Instead of the content of a picture, tests get its name. */
module.exports = {
  process: (_source, file) => ({ code: `module.exports = ${JSON.stringify(path.basename(file))};` }),
};
