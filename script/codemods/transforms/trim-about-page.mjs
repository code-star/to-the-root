// /about: keep "About us" and "Our mission"; everything after is about contributing content.
export default {
  name: 'trim-about-page',
  run($, { rel }) {
    if (rel !== 'about/index.html') return 0;
    const rest = $('section.our-mission').nextAll();
    rest.remove();
    return rest.length;
  },
};
