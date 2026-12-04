import { remove } from './util.mjs';

// Drop Events, Contribute and the search icon from the top bar (the pages stay reachable).
const DROP = new Set(['events', 'contribute']);

export default {
  name: 'prune-primary-nav',
  run($) {
    let n = remove($, '.top-bar .search-icon');
    $('.top-bar__links a').each((_, el) => {
      if (DROP.has($(el).text().trim().toLowerCase())) {
        $(el).remove();
        n++;
      }
    });
    return n;
  },
};
