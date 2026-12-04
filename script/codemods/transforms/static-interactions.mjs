import { retag } from './util.mjs';

// Like/comment counters were buttons that needed a logged-in user; keep the counts as plain text.
export default {
  name: 'static-interactions',
  run($) {
    const els = $('button.article__likes, button.article__comments, button.video__likes, button.video__comments');
    els.each((_, el) => retag($, el, 'div', ['type']));
    return els.length;
  },
};
