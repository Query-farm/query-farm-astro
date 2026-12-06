import { positioningOptions } from './positioning';
import { commercialOptions } from './commercial';
import { technicalOptions } from './technical';
import type { FieldworkOption } from './types';

const order = ['connected-platform', 'shared-data', 'connectivity-first', 'build-capability', 'managed-platform', 'data-products', 'open-foundations', 'people-and-agents', 'existing-systems', 'start-anywhere'];
const authored = [...positioningOptions, ...commercialOptions, ...technicalOptions];
export const fieldworkOptions: FieldworkOption[] = order.map(slug => {
  const option = authored.find(option => option.slug === slug);
  if (!option) throw new Error(`Missing Fieldwork option: ${slug}`);
  return option;
});
export const fieldworkRoot = '/concepts/fieldwork-round-two/';
