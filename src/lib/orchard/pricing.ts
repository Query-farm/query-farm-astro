// Hosted Orchard pricing, for the hosted product page.
//
// The real price is computed by the Orchard Provisioner (vgi-orchard-provisioner
// src/pricing.ts) from Fly.io's published price list, per second, times the
// markup; the Console shows that exact quote before anything is deployed. This
// file mirrors the inputs the page needs so it can show the same numbers:
//   - SIZES: the Console's size presets (vgi-orchard-auth src/deploy_form.ts SIZES);
//   - FLY: the Fly.io price list version the Provisioner bills with
//     (vgi-orchard-provisioner src/data/fly-prices.json);
//   - REGIONS: that price list's regions and multipliers, and which of them an
//     EU or US organization may use (src/residency.ts FLY_REGIONS).
// tests/orchard-pricing.test.mjs checks the smallest configuration against the
// generated hostable export (src/data/vgi-workers/orchard-hostable.json), so a
// new price list or markup that isn't copied here fails the tests.

import hostable from '../../data/vgi-workers/orchard-hostable.json';

/** Multiplier applied to Fly.io's cost (1.35 = cost + 35%). From the Provisioner export. */
export const FLY_MARKUP: number = hostable.markup;

/** The Fly.io price list version these numbers come from (fly-prices.json `version`). */
export const FLY_PRICES_AS_OF = '2026-11-18';

/** Fly.io machine pricing (fly-prices.json `machine`), USD. */
export const FLY = {
  secondsPerMonth: 2592000,
  vcpuPerSecond: { shared: 8.465e-7, performance: 1.2732e-5 },
  includedRamGbPerVcpu: { shared: 0.25, performance: 2 },
  ramPerGbSecond: 2.316e-6,
  /** A stopped or suspended machine is billed for its root filesystem only. */
  stoppedRootfsPerGbMonth: 0.15,
  /** The Provisioner's quote assumes a 1 GB root filesystem per machine. */
  assumedRootfsGb: 1,
  volumePerGbMonth: 0.15,
  dedicatedIpv4PerMonth: 2,
  /** Outbound internet traffic per GB, North America and Europe (more elsewhere). */
  egressPerGbNaEu: 0.02,
} as const;

/** The most machines one deployment can have (Provisioner MAX_INSTANCES). */
export const MAX_INSTANCES = 10;

/** Any month an organization has a deployment, it pays at least this (usage counts toward it). */
export const MONTHLY_MINIMUM_USD: number = hostable.monthly_minimum_usd;

export type CpuKind = 'shared' | 'performance';

export interface HostedSize {
  id: string;
  label: string;
  cpuKind: CpuKind;
  cpus: number;
  memoryMb: number;
  /** The Console's one-line description. */
  blurb: string;
}

/** The Console's presets (Advanced in the Console takes any CPU/memory Fly accepts). */
export const SIZES: readonly HostedSize[] = [
  { id: 'small', label: 'Small', cpuKind: 'shared', cpus: 1, memoryMb: 512, blurb: 'Trying it out, or a few people.' },
  { id: 'medium', label: 'Medium', cpuKind: 'shared', cpus: 2, memoryMb: 2048, blurb: 'A team querying through the day.' },
  { id: 'large', label: 'Large', cpuKind: 'shared', cpus: 4, memoryMb: 4096, blurb: 'Heavy queries or large results.' },
  { id: 'dedicated', label: 'Dedicated', cpuKind: 'performance', cpus: 2, memoryMb: 4096, blurb: 'Steady speed on CPUs of its own.' },
] as const;

export type DataRegion = 'eu' | 'us';

export interface HostedRegion { id: string; city: string; multiplier: number; dataRegion: DataRegion | null }

/** Fly.io regions in the price list, with Fly's price multiplier (Ashburn = 1). */
export const REGIONS: readonly HostedRegion[] = [
  { id: 'iad', city: 'Ashburn, Virginia', multiplier: 1, dataRegion: 'us' },
  { id: 'ewr', city: 'Secaucus, New Jersey', multiplier: 1, dataRegion: 'us' },
  { id: 'ord', city: 'Chicago, Illinois', multiplier: 1.25, dataRegion: 'us' },
  { id: 'dfw', city: 'Dallas, Texas', multiplier: 1.25, dataRegion: 'us' },
  { id: 'lax', city: 'Los Angeles, California', multiplier: 1.199519231, dataRegion: 'us' },
  { id: 'sjc', city: 'San Jose, California', multiplier: 1.192307692, dataRegion: 'us' },
  { id: 'yyz', city: 'Toronto, Canada', multiplier: 1.115384615, dataRegion: null },
  { id: 'gru', city: 'São Paulo, Brazil', multiplier: 1.615384615, dataRegion: null },
  { id: 'ams', city: 'Amsterdam, Netherlands', multiplier: 1.038461538, dataRegion: 'eu' },
  { id: 'arn', city: 'Stockholm, Sweden', multiplier: 1.038461538, dataRegion: 'eu' },
  { id: 'cdg', city: 'Paris, France', multiplier: 1.134615385, dataRegion: 'eu' },
  { id: 'fra', city: 'Frankfurt, Germany', multiplier: 1.153846154, dataRegion: 'eu' },
  { id: 'lhr', city: 'London, United Kingdom', multiplier: 1.134615385, dataRegion: null },
  { id: 'jnb', city: 'Johannesburg, South Africa', multiplier: 1.302884615, dataRegion: null },
  { id: 'sin', city: 'Singapore', multiplier: 1.269230769, dataRegion: null },
  { id: 'nrt', city: 'Tokyo, Japan', multiplier: 1.307692308, dataRegion: null },
  { id: 'syd', city: 'Sydney, Australia', multiplier: 1.269230769, dataRegion: null },
] as const;

const regionMultiplier = (region: string) => REGIONS.find(r => r.id === region)?.multiplier ?? 1;

/** Fly.io's price for one machine running a whole month, USD (Fly's formula, the Provisioner's machinePerSecond). */
export function flyMonthlyUsd(m: { cpuKind: CpuKind; cpus: number; memoryMb: number }, region = 'iad'): number {
  const extraGb = m.memoryMb / 1024 - m.cpus * FLY.includedRamGbPerVcpu[m.cpuKind];
  return (m.cpus * FLY.vcpuPerSecond[m.cpuKind] + extraGb * FLY.ramPerGbSecond) * FLY.secondsPerMonth * regionMultiplier(region);
}

/** What Query.Farm charges for one machine running all month, USD, rounded up to the cent as the quote is. */
export const monthlyUsd = (m: { cpuKind: CpuKind; cpus: number; memoryMb: number }, region = 'iad') =>
  Math.ceil(flyMonthlyUsd(m, region) * FLY_MARKUP * 100) / 100;

/** What Query.Farm charges per machine-hour while it runs, USD (billed by the second). */
export const hourlyUsd = (m: { cpuKind: CpuKind; cpus: number; memoryMb: number }, region = 'iad') =>
  (flyMonthlyUsd(m, region) / (FLY.secondsPerMonth / 3600)) * FLY_MARKUP;

/** What a machine that is stopped (or suspended) all month costs, USD: its root filesystem, with the markup. */
export const idleMonthlyUsd = () => FLY.assumedRootfsGb * FLY.stoppedRootfsPerGbMonth * FLY_MARKUP;

/**
 * One machine busy `hours` a day and asleep the rest (stop or suspend), USD a
 * month: the Provisioner's idle quote for an on-demand machine.
 */
export const busyMonthlyUsd = (m: { cpuKind: CpuKind; cpus: number; memoryMb: number }, hours: number, region = 'iad') =>
  Math.ceil((flyMonthlyUsd(m, region) * hours / 24 + FLY.assumedRootfsGb * FLY.stoppedRootfsPerGbMonth * (1 - hours / 24)) * FLY_MARKUP * 100) / 100;

export const cpuText = (m: { cpuKind: CpuKind; cpus: number }) =>
  `${m.cpus} ${m.cpuKind === 'shared' ? 'shared' : 'dedicated'} vCPU${m.cpus === 1 ? '' : 's'}`;
export const memText = (mb: number) => (mb < 1024 ? `${mb} MB` : `${mb / 1024} GB`);
export const flyPreset = (m: { cpuKind: CpuKind; cpus: number; memoryMb: number }) =>
  `${m.cpuKind === 'shared' ? 'shared-cpu' : 'performance'}-${m.cpus}x/${m.memoryMb}MB`;

export const usd = (n: number, digits = 2) =>
  n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits });
