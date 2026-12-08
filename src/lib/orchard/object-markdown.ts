import { renderObjectReference, type ObjectReference } from './object-reference';
export { markdownCode, type ObjectReference } from './object-reference';

/** One rendering for build checks and edge requests; only the JSON is stored. */
export function objectResourceMarkdown(doc: ObjectReference) {
  return renderObjectReference(doc).main;
}

/** A linked part (examples, metadata, columns, …) of the compact reference, or null. */
export function objectResourcePart(doc: ObjectReference, part: string) {
  return renderObjectReference(doc).parts.get(part) ?? null;
}
