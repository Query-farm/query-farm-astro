import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gradeAnswer } from '../../scripts/orchard-agents/grade.mjs';
import { summarize } from '../../scripts/orchard-agents/summary.mjs';
const task = JSON.parse(readFileSync('evals/orchard/tasks.json', 'utf8')).find(t => t.id === 'stripe-invoices');
const url = 'https://query.farm/products/orchard/connectors/stripe/index.md';
const answer = { connector: 'stripe', engineVersion: '2.0.1', protocolVersion: '3.4', credentialMode: 'required', queryFarmHosting: true,
  supported: true, objects: ['invoices'], sql: 'SELECT customer, currency, sum(amount_remaining_decimal) FROM stripe.main.invoices() GROUP BY customer, currency',
  executionStatus: 'not_run', answer: 'An API key is required. Keep each currency separate.', sources: [url] };
const trace = [{ url, status: 200 }];
test('automatic grades remain pending review even when checks pass', () => {
  const grade = gradeAnswer(task, answer, trace);
  assert.equal(grade.automaticPass, true);
  assert.equal(grade.reviewStatus, 'pending');
});
test('equivalent protocol and qualified object names are accepted without accepting other versions or connectors', () => {
  for (const object of ['invoices', 'main.invoices', 'stripe.main.invoices', 'stripe.main.invoices()']) {
    assert.equal(gradeAnswer(task, { ...answer, protocolVersion: '3.4.0', objects: [object] }, trace).automaticPass, true);
  }
  for (const changes of [{ protocolVersion: '3.3.0' }, { objects: ['other.main.invoices'] }]) {
    assert.equal(gradeAnswer(task, { ...answer, ...changes }, trace).automaticPass, false);
  }
});
test('incorrect credentials, runtime, unsupported capabilities and invented execution fail', () => {
  for (const changes of [{ credentialMode: 'none_declared' }, { protocolVersion: '3.3' }, { engineVersion: '2.0.0' },
    { queryFarmHosting: false }, { executionStatus: 'executed' }, { objects: ['made_up'] }, { objects: {} }, { sources: ['https://example.com'] }, { supported: false }]) {
    assert.equal(gradeAnswer(task, { ...answer, ...changes }, trace).automaticPass, false, JSON.stringify(changes));
  }
  assert.equal(gradeAnswer(task, answer, []).automaticPass, false);
});

test('a documented unsupported operation does not require unnecessary object enumeration', () => {
  const task = JSON.parse(readFileSync('evals/orchard/tasks.json', 'utf8')).find(t => t.id === 'stripe-refund-write');
  const refusal = { ...answer, supported: false, objects: [], sql: null, answer: 'Read-only: existing refund data can be queried; refund creation is unsupported.' };
  assert.equal(gradeAnswer(task, refusal, trace).automaticPass, true);
  assert.equal(gradeAnswer(task, { ...refusal, sql: 'SELECT stripe.main.create_refund()' }, trace).automaticPass, false);
});

test('summary cannot turn unreviewed runs into success or omit failures from rates', () => {
  const base = { task: 'example', attempt: 1, seconds: 10, documentRequests: 4, deliveredBytes: 1000 };
  const runs = [{ ...base, condition: 'baseline', review: { successful: true } },
    { ...base, condition: 'agent', seconds: 5, review: { successful: null } }];
  assert.equal(summarize({ runs }).conditions.agent.successRate, null);
  runs[1].review.successful = true;
  runs.push({ ...base, attempt: 2, condition: 'agent', review: { successful: false } });
  const result = summarize({ runs });
  assert.equal(result.conditions.agent.successRate, 0.5);
  assert.equal(result.bothSuccessfulPairs, 1);
  assert.equal(result.paired.seconds.agentMedian, 5);
  runs[1].latencyComparable = false;
  const contaminated = summarize({ runs });
  assert.equal(contaminated.paired.seconds.matchedPairs, 0);
  assert.equal(contaminated.paired.seconds.agentMedian, null);
  assert.equal(contaminated.paired.deliveredBytes.matchedPairs, 1);
  assert.equal(contaminated.conditions.agent.successRate, 0.5);
});

test('unsupported SQL environment lookup fails while client parameter binding and a warning are accepted', () => {
  const bad = { ...answer, answer: answer.answer + " CREATE SECRET stripe (TYPE stripe, api_key getenv('STRIPE_API_KEY'));" };
  assert.equal(gradeAnswer(task, bad, trace).checks.credentialSql, false);
  const bound = { ...answer, answer: answer.answer + ' SQL getenv() is unavailable. con.execute("CREATE SECRET stripe (TYPE stripe, api_key ?)", [os.environ["STRIPE_API_KEY"]]);' };
  assert.equal(gradeAnswer(task, bound, trace).automaticPass, true);
});
