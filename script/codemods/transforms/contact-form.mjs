// The contact form posted to the backend; replace it with a short note, keep the contact info.
const NOTE =
  'This is a read-only archive of To The Root, so the contact form is no longer available. ' +
  'You can still reach us using the information on this page.';

export default {
  name: 'contact-form',
  run($) {
    let n = 0;
    $('.form-wrapper form.form').each((_, form) => {
      const section = $(form).find('.contact-form-section');
      section.children().not('.contact-form-section__header, .contact-form-section__intro-text').remove();
      section.find('.contact-form-section__intro-text').text(NOTE);
      $(form).replaceWith(section.length ? section : '');
      n++;
    });
    return n;
  },
};
