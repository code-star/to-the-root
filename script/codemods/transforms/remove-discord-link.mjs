// The Discord community is no longer maintained; drop the "Join our Discord" footer link.
export default {
  name: 'remove-discord-link',
  run($) {
    const els = $('footer a.column__link[href*="discord"]');
    els.remove();
    return els.length;
  },
};
