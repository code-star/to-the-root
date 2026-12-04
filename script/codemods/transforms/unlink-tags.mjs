import { retag } from './util.mjs';

// Tags linked to the (now non-functional) search; show them as plain labels.
export default {
  name: 'unlink-tags',
  run($) {
    const els = $('a.tag-link');
    els.each((_, el) => retag($, el, 'span', ['href']));
    return els.length;
  },
};
