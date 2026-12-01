// Opt-in paired real-agent runs. No model override; use the locally configured Codex.
import { readFile, writeFile, mkdir, mkdtemp, cp } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { tmpdir, homedir } from 'node:os';
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { randomUUID, createHash } from 'node:crypto';
import { parseArgs } from 'node:util';
import { createResourceReader } from './resources.mjs';
import { answerSchema, gradeAnswer } from './grade.mjs';

const { values } = parseArgs({ options: {
  run: { type: 'boolean', default: false }, cases: { type: 'string' },
  suite: { type: 'string', default: 'core' },
  'skill-path': { type: 'string' },
  attempts: { type: 'string', default: '1' }, timeout: { type: 'string', default: '180' },
  'first-attempt': { type: 'string', default: '1' },
  baseline: { type: 'string', default: '.cache/orchard-agents/baseline' },
  output: { type: 'string', default: '.cache/orchard-agents/runs' },
} });
if (!['core', 'holdout'].includes(values.suite)) throw new Error('Use --suite=core or --suite=holdout');
const taskFile = values.suite === 'core' ? 'evals/orchard/tasks.json' : 'evals/orchard/holdout.json';
const taskSource = await readFile(taskFile, 'utf8');
const tasks = JSON.parse(taskSource);
const selected = values.cases ? tasks.filter(t => values.cases.split(',').includes(t.id)) : tasks;
if (values.cases && selected.length !== new Set(values.cases.split(',')).size) throw new Error('Unknown or repeated case');
const attempts = Number(values.attempts), timeout = Number(values.timeout);
const firstAttempt = Number(values['first-attempt']);
const skillPath = values['skill-path'] ? resolve(values['skill-path']) : null;
const skillSource = skillPath ? await readFile(join(skillPath, 'SKILL.md'), 'utf8') : null;
if (!Number.isInteger(attempts) || attempts < 1 || attempts > 10 || !Number.isInteger(timeout) || timeout < 10 || timeout > 900) throw new Error('Use 1–10 attempts and a timeout of 10–900 seconds');
if (!Number.isInteger(firstAttempt) || firstAttempt < 1 || firstAttempt > 1000) throw new Error('Use a first-attempt number from 1 to 1000');
if (!values.run) {
  console.log(JSON.stringify({ tasks: selected.map(({ id, prompt }) => ({ id, prompt })),
    comparison: skillPath ? 'agent_docs_vs_agent_docs_with_skill' : 'html_vs_agent_docs',
    instructions: 'Add --run to consume local Codex account usage. Each case runs both conditions in fresh sessions. Automatic grades require review with reviewer attribution.' }, null, 2));
  process.exit(0);
}

const version = execFileSync('codex', ['--version'], { encoding: 'utf8' }).trim();
const permissionArgs = ['-c', 'permissions.orchard-eval={extends=":read-only",network={enabled=true,domains={"127.0.0.1"="allow"}}}',
  '-c', 'features.network_proxy=true'];
let configuredModel = null;
try {
  const config = await readFile(join(process.env.CODEX_HOME || join(homedir(), '.codex'), 'config.toml'), 'utf8');
  configuredModel = config.match(/^model\s*=\s*"([^"]+)"/m)?.[1] ?? null;
} catch { /* The default can be selected by the service; report it as unknown. */ }
const index = JSON.parse(await readFile('dist/orchard-search/index.json', 'utf8'));
// Fail before starting any paid run if the snapshot or generated docs are missing.
if (!skillPath) await readFile(resolve(values.baseline, 'products/orchard/connectors/index.html'));
await readFile('dist/products/orchard/llms.txt');
for (const task of selected) {
  if (!skillPath) await readFile(resolve(values.baseline, `products/orchard/connectors/${task.expected.connector}/index.html`));
  await readFile(`dist/products/orchard/api/v1/connectors/${task.expected.connector}.json`);
}
const batch = resolve(values.output, `${new Date().toISOString().replaceAll(':', '-')}-${randomUUID().slice(0, 8)}`);
await mkdir(batch, { recursive: true });
const runs = [];
let consecutiveServiceFailures = 0;
let activeChild = null, cancelled = false;
const cancel = () => {
  cancelled = true;
  if (activeChild?.pid) { try { process.kill(-activeChild.pid, 'SIGKILL'); } catch { /* Already finished. */ } }
};
process.once('SIGINT', cancel);
process.once('SIGTERM', cancel);
const save = async () => writeFile(join(batch, 'report.json'), JSON.stringify({
  kind: 'paired_real_agent_runs', agentVersion: version, configuredModel, indexVersion: index.indexVersion,
  taskSuite: values.suite, taskSourceSha256: createHash('sha256').update(taskSource).digest('hex'),
  comparison: skillPath ? 'agent_docs_vs_agent_docs_with_skill' : 'html_vs_agent_docs',
  skillSha256: skillSource ? createHash('sha256').update(skillSource).digest('hex') : null,
  plannedRuns: selected.length * attempts * 2, firstAttempt,
  scope: 'Documentation tasks and proposed SQL. No workers execute. Automatic checks do not establish task success; review every answer and trace.', runs,
}, null, 2) + '\n');

async function run(task, condition, attempt) {
  const id = `${task.id}-${condition}-${attempt}`;
  const output = join(batch, id);
  await mkdir(output);
  const workspace = await mkdtemp(join(tmpdir(), 'orchard-agent-evaluation-'));
  const installedSkill = skillPath && condition === 'agent' ? join(workspace, '.agents/skills/orchard') : null;
  if (installedSkill) await cp(skillPath, installedSkill, { recursive: true });
  const schemaPath = join(workspace, 'answer.schema.json');
  await writeFile(schemaPath, JSON.stringify(answerSchema));
  await writeFile(join(workspace, 'AGENTS.md'), `This is a documentation evaluation. Work only in this temporary project. Read documentation only through the supplied local retrieval URL. Do not read parent/sibling projects, agent history, credentials, or evaluation answers. Do not delegate or spawn agents. Do not execute SQL, install workers, publish, deploy, or change external systems. Return the requested structured answer.\n`);
  const trace = [];
  const htmlBaseline = condition === 'baseline' && !skillPath;
  const reader = createResourceReader({ directory: htmlBaseline ? values.baseline : 'dist', condition: htmlBaseline ? 'baseline' : 'agent', trace });
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost');
    if (request.method === 'GET' && url.pathname === '/health') { response.end('orchard-local-access-ok'); return; }
    if (request.method !== 'GET' || url.pathname !== '/read') { response.writeHead(404); response.end(); return; }
    const resource = await reader(url.searchParams.get('url') ?? '', Number(url.searchParams.get('offset') ?? '0'));
    response.writeHead(resource.status, { 'Content-Type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify(resource));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const service = `http://127.0.0.1:${server.address().port}/read`;
  // Exercise the actual sandbox before consuming model usage. Keep health checks out of retrieval metrics.
  const preflight = spawn('codex', ['sandbox', '-P', 'orchard-eval', ...permissionArgs, '-C', workspace,
    '--', 'curl', '--silent', '--show-error', '--fail', '--max-time', '10', service.replace(/\/read$/, '/health')],
  { stdio: ['ignore', 'pipe', 'pipe'] });
  let preflightOutput = '', preflightError = '';
  preflight.stdout.on('data', data => { preflightOutput += data; });
  preflight.stderr.on('data', data => { preflightError += data; });
  const preflightCode = await new Promise(resolve => { preflight.on('close', resolve); preflight.on('error', () => resolve(1)); });
  if (preflightCode !== 0 || preflightOutput !== 'orchard-local-access-ok') {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    throw new Error(`Sandbox retrieval preflight failed before model invocation: ${preflightError}`);
  }
  const entry = htmlBaseline ? 'https://query.farm/products/orchard/connectors/' : 'https://query.farm/products/orchard/llms.txt';
  const skillInstruction = installedSkill ? `Use the orchard skill installed at ${join(installedSkill, 'SKILL.md')}. Read that file; fetch its linked website resources only through the local service below.\n\n` : '';
  const prompt = `${skillInstruction}${task.prompt}\n\nUse only documentation retrieved through this local service. Start with ${entry}. Fetch using curl --get '${service}' --data-urlencode 'url=CANONICAL_URL'. Follow links and use the same service for subsequent URLs; offset permits reading a truncated document. The service returns content, status, totalCharacters and nextOffset, and records each fetch. Your budget is 20 document requests and 256 KiB of delivered content. Use short search phrases where search is available. Do not use prior sessions, local repository files, external web search or other network destinations. Do not execute SQL: this task evaluates a documented answer and proposed query. Cite canonical URLs you actually fetched. Return JSON matching answer.schema.json; sources must use https://query.farm URLs. If the requested capability is unavailable, set supported=false and explain why. Never invent credentials, hosting availability or an executed result.\n`;
  await writeFile(join(output, 'prompt.txt'), prompt);
  const answerPath = join(output, 'answer.json');
  const args = ['exec', '--ephemeral', '--skip-git-repo-check', ...permissionArgs,
    '-c', 'default_permissions="orchard-eval"', '-c', 'approval_policy="never"',
    '--json', '--output-schema', schemaPath, '-o', answerPath, '-C', workspace, '-'];
  const start = performance.now();
  const child = spawn('codex', args, { stdio: ['pipe', 'pipe', 'pipe'], detached: true });
  activeChild = child;
  let stdout = '', stderr = '', timedOut = false;
  child.stdout.on('data', data => { stdout += data; });
  child.stderr.on('data', data => { stderr += data; });
  child.stdin.end(prompt);
  const timer = setTimeout(() => { timedOut = true; try { process.kill(-child.pid, 'SIGKILL'); } catch { /* Already finished. */ } }, timeout * 1000);
  const exitCode = await new Promise(resolve => { child.on('close', code => resolve(code)); child.on('error', () => resolve(1)); });
  clearTimeout(timer);
  activeChild = null;
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  await writeFile(join(output, 'events.jsonl'), stdout);
  await writeFile(join(output, 'stderr.txt'), stderr);
  await writeFile(join(output, 'fetches.json'), JSON.stringify(trace, null, 2));
  let answer = null;
  try { answer = JSON.parse(await readFile(answerPath, 'utf8')); } catch { /* Failed/incomplete runs remain in the report. */ }
  const events = stdout.split('\n').flatMap(line => { try { return [JSON.parse(line)]; } catch { return []; } });
  const usage = events.filter(e => e.type === 'turn.completed').map(e => e.usage).filter(Boolean);
  const countedToolCalls = events.filter(e => e.type === 'item.completed' && ['command_execution', 'mcp_tool_call', 'web_search', 'tool_call'].includes(e.item?.type)).length;
  const actualModel = events.map(e => e.model ?? e.session?.model).find(Boolean) ?? null;
  const transportErrors = events.filter(e => e.type === 'error' || e.item?.type === 'error')
    .map(e => e.message ?? e.item?.message).filter(Boolean);
  const runtimeErrorLog = /\bERROR\b/.test(stderr);
  const sourceFile = htmlBaseline ? resolve(values.baseline, `products/orchard/connectors/${task.expected.connector}/index.html`)
    : resolve(`dist/products/orchard/api/v1/connectors/${task.expected.connector}.json`);
  const grade = gradeAnswer(task, answer, trace);
  grade.checks.completed = exitCode === 0 && !timedOut;
  grade.automaticPass &&= grade.checks.completed;
  const result = { id, task: task.id, condition, attempt, exitCode, timedOut, cancelled, actualModel,
    transportErrors, runtimeErrorLog, latencyComparable: !transportErrors.length && !runtimeErrorLog,
    seconds: Math.round((performance.now() - start) / 10) / 100, usage,
    toolCalls: countedToolCalls || (trace.length ? null : 0),
    documentRequests: trace.length, deliveredBytes: trace.reduce((n, r) => n + r.deliveredBytes, 0),
    sourceSha256: createHash('sha256').update(await readFile(sourceFile)).digest('hex'),
    grade, review: { successful: null, reviewer: null, notes: '' } };
  runs.push(result);
  consecutiveServiceFailures = !grade.checks.completed && transportErrors.length ? consecutiveServiceFailures + 1 : 0;
  await save();
  console.log(JSON.stringify({ id, exitCode, seconds: result.seconds, documentRequests: result.documentRequests,
    automaticPass: result.grade.automaticPass, review: 'pending' }));
}

// Counterbalance order; each condition gets a fresh agent session and reader cache.
batchLoop: for (let attempt = firstAttempt; attempt < firstAttempt + attempts; attempt++) {
  for (const task of selected) {
    const i = tasks.findIndex(candidate => candidate.id === task.id);
    for (const condition of (i + attempt) % 2 ? ['baseline', 'agent'] : ['agent', 'baseline']) {
      if (cancelled) break batchLoop;
      await run(task, condition, attempt);
      if (consecutiveServiceFailures >= 2) {
        console.error('Stopped after two consecutive model-service failures. Preserve this batch and retry with a new first-attempt number.');
        break batchLoop;
      }
    }
  }
}
console.log(`Review answers and traces in ${batch}. No productivity gain is claimed until reviews are complete.`);
if (cancelled || runs.length !== selected.length * attempts * 2 || runs.some(run => run.exitCode !== 0 || run.timedOut)) process.exitCode = 1;
