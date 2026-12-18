import aviation from './pdf-aviation.generated.json';

// Orchard follows the latest release. The article and downloadable SQL keep
// the version that produced the captured results.
export function pdfSetupSql(tag?: string) {
  const location = 'github-auto://Query-farm/vgi-pdf-extractor';
  return aviation.setup.replaceAll(`${location}@v${aviation.version}`, tag ? `${location}@${tag}` : location);
}
