// Replace an element with a new tag, keeping its attributes (except `drop`) and children.
export function retag($, el, tag, drop = []) {
  const attrs = Object.entries(el.attribs || {})
    .filter(([k]) => !drop.includes(k))
    .map(([k, v]) => ` ${k}="${String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`)
    .join('');
  $(el).replaceWith(`<${tag}${attrs}>${$(el).html()}</${tag}>`);
}

// Remove matched elements and return how many were removed.
export function remove($, selector) {
  const els = $(selector);
  els.remove();
  return els.length;
}
