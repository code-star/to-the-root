import { remove } from './util.mjs';

// Search input, filters, sort and "More" need Algolia; the pre-rendered results stay.
export default {
  name: 'strip-search-widgets',
  run($) {
    return remove($, '.search-box__container, .results__sort-container, .show-more__container');
  },
};
