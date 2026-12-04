import removeAuth from './remove-auth.mjs';
import prunePrimaryNav from './prune-primary-nav.mjs';
import staticInteractions from './static-interactions.mjs';
import unlinkTags from './unlink-tags.mjs';
import stripSearchWidgets from './strip-search-widgets.mjs';
import contactForm from './contact-form.mjs';
import fixExternalLinks from './fix-external-links.mjs';
import injectOverridesCss from './inject-overrides-css.mjs';

export default [
  removeAuth,
  prunePrimaryNav,
  staticInteractions,
  unlinkTags,
  stripSearchWidgets,
  contactForm,
  fixExternalLinks,
  injectOverridesCss,
];
