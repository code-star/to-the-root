// Markdown like [text]((https://x)) was crawled as a relative link: "../(https:/x)/index.html".
const BROKEN = /^(?:\.\.?\/)*\((https?):\/+([^)]+)\)(?:\/index\.html)?$/;

export default {
  name: 'fix-external-links',
  run($) {
    let n = 0;
    $('a[href]').each((_, el) => {
      const m = $(el).attr('href').match(BROKEN);
      if (m) {
        $(el).attr('href', `${m[1]}://${m[2]}`);
        n++;
      }
    });
    return n;
  },
};
