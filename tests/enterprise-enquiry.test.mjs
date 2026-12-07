import assert from 'node:assert/strict';
import test from 'node:test';
import { validateEnquiry, enquiryEmail } from '../src/lib/enquiry.ts';
import { trackEnterpriseResource } from '../src/lib/enterprise-analytics.ts';

test('enterprise implementation context survives server validation and reaches the team email', () => {
  const checked = validateEnquiry({ name: 'Test Buyer', email: 'buyer@example.com', company: 'Example', topic: 'Enterprise data platform', message: 'We need a governed revenue metric across three sources.', page: '/enterprise/implementation/' });
  assert.equal(checked.ok, true);
  const email = enquiryEmail(checked.enquiry, 'team@example.com', 'website@example.com');
  assert.match(email.subject, /^Enterprise data platform:/);
  assert.match(email.text, /\/enterprise\/implementation\//);
  assert.match(email.text, /governed revenue metric/);
});

test('resource analytics allow only known document identifiers and production hosts', () => {
  const events = [];
  const runtime = { location: { hostname: 'query.farm' }, gtag: (...args) => events.push(args) };
  assert.equal(trackEnterpriseResource('overview', runtime), true);
  assert.equal(trackEnterpriseResource('buyer@example.com', runtime), false);
  runtime.location.hostname = 'localhost';
  assert.equal(trackEnterpriseResource('overview', runtime), false);
  assert.deepEqual(events, [['event', 'enterprise_resource_download', { resource_id: 'overview', transport_type: 'beacon' }]]);
});
