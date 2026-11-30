// Which directory workers Query.Farm hosts on Orchard, and what hosting costs.
// The data is exported from the Orchard Provisioner's own catalog and pricing
// code (npm run generate:orchard-hostable; see README "Generated data"), so a
// connector page offers "Run this hosted" only when production really offers
// the worker. Workers missing here stay listed, self-run only.

import data from '../../data/vgi-workers/orchard-hostable.json';

export interface HostedWorker {
  /** The Provisioner catalog key: what the Console's ?worker= takes (it can differ from the site slug). */
  key: string;
  title: string;
  tag: string;
  license_fee_cents: number;
}

const WORKERS = data.workers as Record<string, HostedWorker>;

/** The real Console's new-deployment entry point (signs in, then picks the organization). */
export const CONSOLE_NEW_URL = 'https://auth.queryfarm.cloud/console/new';

/** The cheapest configuration's price for one instance running all month, USD (before any license fee). */
export const HOSTED_FROM_MONTHLY_USD: number = data.from_monthly_usd;
/** The smallest monthly bill for an organization with any deployment, USD. */
export const HOSTED_MONTHLY_MINIMUM_USD: number = data.monthly_minimum_usd;
/** Our markup on Fly.io's cost (1.35 = cost + 35%). */
export const HOSTED_MARKUP: number = data.markup;
export const HOSTED_WORKER_COUNT = Object.keys(WORKERS).length;

/** The worker's hosted-catalog entry, by GitHub repo (vgi-calendar), or undefined when we don't host it. */
export const hostedWorker = (repo: string): HostedWorker | undefined => WORKERS[repo];

/** The Console link that starts a deployment of this worker. */
export const consoleNewHref = (h: HostedWorker) => `${CONSOLE_NEW_URL}?worker=${encodeURIComponent(h.key)}`;
