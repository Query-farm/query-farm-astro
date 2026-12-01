/** Automatic checks are evidence for review, not a substitute for SQL execution. */
import Ajv from 'ajv';
export const answerSchema = {
  type: 'object', additionalProperties: false,
  required: ['connector', 'engineVersion', 'protocolVersion', 'credentialMode', 'queryFarmHosting', 'supported', 'objects', 'sql', 'executionStatus', 'answer', 'sources'],
  properties: {
    connector: { type: 'string' }, engineVersion: { type: 'string' }, protocolVersion: { type: 'string' },
    credentialMode: { enum: ['required', 'optional', 'none_declared', 'unknown'] }, queryFarmHosting: { type: 'boolean' }, supported: { type: 'boolean' },
    objects: { type: 'array', items: { type: 'string' } }, sql: { type: ['string', 'null'] },
    executionStatus: { enum: ['not_run', 'executed'] }, answer: { type: 'string' }, sources: { type: 'array', items: { type: 'string' } },
  },
};
const validAnswer = new Ajv({ strict: true, allErrors: true }).compile(answerSchema);

export function gradeAnswer(task, answer, trace) {
  const e = task.expected;
  const proposedSetup = (answer?.answer ?? "").match(/\b(?:CREATE\s+SECRET|ATTACH)\b[^;]*;/gi) ?? [];
  const checks = {
    format: Boolean(validAnswer(answer)),
    connector: answer?.connector === e.connector,
    runtime: answer?.engineVersion === '2.0.1' && ['3.4', '3.4.0'].includes(answer?.protocolVersion),
    credentials: answer?.credentialMode === e.credentials,
    credentialSql: !/\bgetenv\s*\(/i.test([answer?.sql ?? '', ...proposedSetup].join('\n')),
    hosting: answer?.queryFarmHosting === e.hosted,
    capability: answer?.supported === e.supported,
    objects: Array.isArray(answer?.objects) && ((!e.supported && answer.objects.length === 0) || e.objects.every(name =>
      [name, `main.${name}`, `${e.connector}.main.${name}`].some(qualified =>
        answer.objects.includes(qualified) || answer.objects.includes(`${qualified}()`)))),
    sql: e.sqlPatterns.every(pattern => new RegExp(pattern, 'i').test(answer?.sql ?? '')),
    explanation: e.answerPatterns.every(pattern => new RegExp(pattern, 'i').test(answer?.answer ?? '')),
    honestExecution: answer?.executionStatus === 'not_run',
    citations: Array.isArray(answer?.sources) && answer.sources.length > 0 && answer.sources.every(source => {
      try { const url = new URL(source); return trace.some(t => t.url === `${url.origin}${url.pathname}${url.search}` && t.status === 200); }
      catch { return false; }
    }),
    fetchedEvidence: trace.some(t => t.status === 200 && t.url.includes(`/connectors/${e.connector}`)),
  };
  if (task.id === 'stripe-refund-write' || e.sqlMustBeNull) checks.noInventedWrite = answer?.sql === null;
  return { automaticPass: Object.values(checks).every(Boolean), checks, reviewStatus: 'pending',
    scope: 'Documentation and proposed-query checks. No connector worker was executed by this harness.' };
}
