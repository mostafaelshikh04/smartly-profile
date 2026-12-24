import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assignDisplayOrders,
  buildPublicProfileUrl,
  formatPlatformUrl,
  getDisplayDomainUrl,
  isDataImageUrl,
  isSafeHref,
  isSafeImageUrl,
  isValidEmail,
  isValidSlug,
  moveItem,
  normalizeSlug,
  validateLinkInput,
  validateProfileInput,
} from './validation';

test('normalizeSlug cleans spaces, casing, and symbols', () => {
  assert.equal(normalizeSlug('  Nile Cafe! 2026  '), 'nile-cafe-2026');
  assert.equal(normalizeSlug('My_Clinic'), 'my_clinic');
});

test('isValidSlug enforces length, pattern, and reserved routes', () => {
  assert.equal(isValidSlug('nile-roastery'), true);
  assert.equal(isValidSlug('ab'), false);
  assert.equal(isValidSlug('admin'), false);
  assert.equal(isValidSlug('dashboard'), false);
  assert.equal(isValidSlug('-bad-start'), false);
  assert.equal(isValidSlug('bad-end-'), false);
  assert.equal(isValidSlug('UPPER'), false);
});

test('isValidEmail validates basic email format and bounds', () => {
  assert.equal(isValidEmail('owner@smartlytech.com'), true);
  assert.equal(isValidEmail('not-an-email'), false);
  assert.equal(isValidEmail('a@b'), false);
});

test('formatPlatformUrl formats contact and social handles cleanly', () => {
  assert.equal(formatPlatformUrl('whatsapp', '+20 100 123 4567'), 'https://wa.me/201001234567');
  assert.equal(formatPlatformUrl('phone', '+20 100 123 4567'), 'tel:+201001234567');
  assert.equal(formatPlatformUrl('email', 'hi@cafe.com'), 'mailto:hi@cafe.com');
  assert.equal(formatPlatformUrl('instagram', '@nilecafe'), 'https://instagram.com/nilecafe');
  assert.equal(formatPlatformUrl('tiktok', '@nilecafe'), 'https://tiktok.com/@nilecafe');
  assert.equal(formatPlatformUrl('x', '@nilecafe'), 'https://x.com/nilecafe');
  assert.equal(formatPlatformUrl('snapchat', '@nilecafe'), 'https://snapchat.com/add/nilecafe');
  assert.equal(formatPlatformUrl('website', 'nilecafe.com'), 'https://nilecafe.com');
  assert.equal(formatPlatformUrl('instapay', 'nilecafe@instapay'), 'https://ipn.eg/S/nilecafe@instapay/instapay');
});

test('formatPlatformUrl pulls the link out of a pasted InstaPay share block', () => {
  const blob =
    'https://ipn.eg/S/mostafaelsheikh04/instapay/1aqcxf\n' +
    'Click the link to send money to mostafaelsheikh04@instapay\n' +
    'Powered by InstaPay';
  assert.equal(
    formatPlatformUrl('instapay', blob),
    'https://ipn.eg/S/mostafaelsheikh04/instapay/1aqcxf'
  );
  assert.equal(isSafeHref(formatPlatformUrl('instapay', blob)), true);
  // A share block whose URL was not copied still carries the address.
  assert.equal(
    formatPlatformUrl('instapay', 'Click the link to send money to mostafaelsheikh04@instapay'),
    'https://ipn.eg/S/mostafaelsheikh04@instapay/instapay'
  );
  // Bare ipn.eg links get their scheme.
  assert.equal(formatPlatformUrl('instapay', 'ipn.eg/S/nile/instapay'), 'https://ipn.eg/S/nile/instapay');
  const saved = validateLinkInput({ platform: 'instapay', title: 'InstaPay', rawUrl: blob });
  assert.equal(saved.valid, true);
  assert.equal(saved.urlError, undefined);
  const junk = validateLinkInput({ platform: 'instapay', title: 'InstaPay', rawUrl: 'Powered by InstaPay only' });
  assert.equal(junk.valid, false);
  assert.equal(junk.urlError, 'pastedBlock');
  // The stored value can never contain whitespace: the Firestore rule rejects it.
  assert.equal(isSafeHref('https://ipn.eg/S/a/instapay Click the link'), false);
});

test('formatPlatformUrl and isSafeHref block dangerous schemes', () => {
  assert.equal(formatPlatformUrl('custom', 'javascript:alert(1)'), '');
  assert.equal(formatPlatformUrl('website', 'data:text/html,<script>alert(1)</script>'), '');
  assert.equal(isSafeHref('javascript:alert(1)'), false);
  assert.equal(isSafeHref('data:text/plain,hello'), false);
  assert.equal(isSafeHref('https://smartlytech.com'), true);
  assert.equal(isSafeHref('tel:+201001234567'), true);
  assert.equal(isSafeHref('mailto:info@smartlytech.com'), true);
});

test('isSafeImageUrl allows empty, https, and compressed data-URL logos', () => {
  const dataUrl = 'data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEAAUAmJQBOgCHwAP7+4AAAAA==';
  assert.equal(isSafeImageUrl(''), true);
  assert.equal(isSafeImageUrl('https://cdn.example.com/logo.png'), true);
  assert.equal(isSafeImageUrl(dataUrl), true);
  assert.equal(isDataImageUrl(dataUrl), true);
  assert.equal(isSafeImageUrl('http://insecure.example.com/logo.png'), false);
  assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageUrl('data:text/html;base64,PHNjcmlwdD4='), false);
  assert.equal(isSafeImageUrl('data:image/svg+xml;base64,PHN2Zz4='), false);
  assert.equal(isSafeImageUrl('https://cdn.example.com/' + 'a'.repeat(2000)), false);
  assert.equal(isSafeImageUrl('data:image/png;base64,' + 'A'.repeat(900000)), false);
});

test('public profile URLs follow the deployed origin, never a hardcoded domain', () => {
  assert.equal(buildPublicProfileUrl('nile', 'https://smartly.vercel.app'), 'https://smartly.vercel.app/nile');
  assert.equal(buildPublicProfileUrl('nile', 'https://smartly.vercel.app/'), 'https://smartly.vercel.app/nile');
  assert.equal(buildPublicProfileUrl('nile', ''), '/nile');
  assert.equal(getDisplayDomainUrl('nile').endsWith('/nile'), true);
  assert.equal(getDisplayDomainUrl('nile').includes('smartlytech.com'), false);
});

test('validateProfileInput enforces business name and description bounds', () => {
  assert.equal(
    validateProfileInput({ businessName: 'Nile Roastery', description: 'Specialty coffee', logoUrl: '' }).valid,
    true
  );
  assert.equal(validateProfileInput({ businessName: '   ', description: '', logoUrl: '' }).valid, false);
  assert.equal(
    validateProfileInput({ businessName: 'Valid', description: 'x'.repeat(501), logoUrl: '' }).valid,
    false
  );
});

test('validateLinkInput returns formatted URL and rejects invalid inputs', () => {
  const ok = validateLinkInput({ platform: 'whatsapp', title: 'Chat on WhatsApp', rawUrl: '+201001112233' });
  assert.equal(ok.valid, true);
  assert.equal(ok.formattedUrl, 'https://wa.me/201001112233');

  const bad = validateLinkInput({ platform: 'custom', title: 'Bad', rawUrl: 'javascript:alert(1)' });
  assert.equal(bad.valid, false);
});

test('moveItem and assignDisplayOrders reorder links cleanly without mutating source', () => {
  const source = [
    { id: 'a', displayOrder: 0 },
    { id: 'b', displayOrder: 1 },
    { id: 'c', displayOrder: 2 },
  ];
  const moved = assignDisplayOrders(moveItem(source, 2, 0));
  assert.deepEqual(
    moved.map((i) => ({ id: i.id, order: i.displayOrder })),
    [
      { id: 'c', order: 0 },
      { id: 'a', order: 1 },
      { id: 'b', order: 2 },
    ]
  );
  assert.equal(source[0].id, 'a');
});
