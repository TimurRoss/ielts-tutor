const { createRequire } = require('node:module');

const requireFromExpo = createRequire(require.resolve('expo/package.json'));
const transformer = requireFromExpo('@expo/metro-config/babel-transformer');

module.exports = {
  ...transformer,
  transform(input) {
    if (!input.filename.endsWith('.md')) return transformer.transform(input);
    return transformer.transform({ ...input, src: `module.exports = ${JSON.stringify(input.src)};` });
  },
};
