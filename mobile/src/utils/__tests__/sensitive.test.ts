import { looksSensitive } from '../sensitive';

test.each([
  'PK65 TEST 0000 0000 0000 0000',
  'my iban is pk65test0000000000000000 ok?',
  'PK65-TEST-0000-0000-0000-0000',
  '4000 0000 0000 0002',
  'card 4000000000000002 please',
  '35202-0000000-0',
  'my password is hunter',
  'Password: letmein',
  'pin = 1234',
  'my pin 1234',
  'otp is 991122',
  'Consumer1',
  'can I use Lahore2026 here',
])('stops "%s"', (text) => expect(looksSensitive(text)).toBe(true));

test.each([
  'Why was PKR 220 taken off?',
  'What is my Samsung Galaxy A12 worth?',
  'HP Pavilion 15 with 512 GB',
  'When is pickup EV-20418 on 12 January 2027?',
  'Call me on 03000000000',
  'I forgot my password',
  'my password is not working',
  'What do I do before pickup?',
  'Is a pin needed to erase the phone?',
])('allows "%s"', (text) => expect(looksSensitive(text)).toBe(false));
