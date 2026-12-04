import path from 'node:path';

// Link mirror-overrides.css (repo root) as the last stylesheet so it wins over inline styles.
const FILE = 'mirror-overrides.css';

export default {
  name: 'inject-overrides-css',
  run($, { rel }) {
    if ($(`link[href$="${FILE}"]`).length) return 0;
    const href = path.posix.relative(path.posix.dirname(rel), FILE);
    $('head').append(`<link rel="stylesheet" href="${href}">\n`);
    return 1;
  },
};
