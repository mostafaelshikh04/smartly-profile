import test from 'node:test';
import assert from 'node:assert/strict';
import { dedupeByAction, formatLinkValue, getLinkLabel, shouldShowLinkValue } from './linkDisplay';
import type { LinkRecord } from '../types/models';

test('formatLinkValue shows the real destination without protocol noise', () => {
  assert.equal(formatLinkValue('tel:01021786430'), '01021786430');
  assert.equal(formatLinkValue('mailto:hi@cafe.com'), 'hi@cafe.com');
  assert.equal(formatLinkValue('https://www.instagram.com/momo_foot_wear/'), 'instagram.com/momo_foot_wear');
  assert.equal(formatLinkValue('https://wa.me/201001234567'), '+201001234567');
  assert.equal(
    formatLinkValue('https://search.google.com/local/writereview?placeid=ChIJ01O5'),
    'search.google.com/local/writereview'
  );
  assert.equal(formatLinkValue(''), '');
});

test('platform names stay English; custom links keep the merchant title', () => {
  assert.equal(getLinkLabel('youtube', 'YouTube'), 'YouTube');
  assert.equal(getLinkLabel('youtube', 'يوتيوب'), 'YouTube');
  assert.equal(getLinkLabel('phone', 'هاتف'), 'Phone');
  assert.equal(getLinkLabel('google_reviews', 'تقييمات جوجل'), 'Google Reviews');
  assert.equal(getLinkLabel('custom', 'اطلب من الموقع'), 'اطلب من الموقع');
  assert.equal(getLinkLabel('instagram', ''), 'Instagram');
});

test('only short values (phone, email, wallet) get a second line', () => {
  assert.equal(shouldShowLinkValue('phone'), true);
  assert.equal(shouldShowLinkValue('email'), true);
  assert.equal(shouldShowLinkValue('vodafone_cash'), true);
  assert.equal(shouldShowLinkValue('instagram'), false);
  assert.equal(shouldShowLinkValue('website'), false);
  assert.equal(shouldShowLinkValue('google_reviews'), false);
});

test('dedupeByAction keeps one pill per action type', () => {
  const base = { uid: 'u', icon: 'x', isActive: true, displayOrder: 0 };
  const links: LinkRecord[] = [
    { ...base, id: '1', platform: 'phone', title: 'هاتف', url: 'tel:01021786430' },
    { ...base, id: '2', platform: 'phone', title: 'Phone', url: 'tel:01520203016' },
    { ...base, id: '3', platform: 'website', title: 'الموقع', url: 'https://example.com' },
    { ...base, id: '4', platform: 'phone', title: 'Phone 3', url: 'tel:01000000000' },
  ];
  const unique = dedupeByAction(links);
  assert.deepEqual(unique.map((l) => l.id), ['1', '3']);
});
