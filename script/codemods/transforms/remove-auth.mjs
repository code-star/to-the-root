import { remove } from './util.mjs';

// Login, sign-up and "log in to comment" can't work without the backend.
// Comment sections that contain archived comments are kept; empty ones are removed.
export default {
  name: 'remove-auth',
  run($) {
    let n = remove($, '.login-box, .login-to-comment');
    $('[class*="comment-section"]').each((_, el) => {
      if (!$(el).find('.comment').length) {
        $(el).remove();
        n++;
      }
    });
    return n;
  },
};
