// Addresses outside the site. The versions are not here: tools/releases.mjs writes src/content/releases.json.
const repo = 'https://github.com/zonus-audio/zonus';
export const config = {
  origin: 'https://zonus.eu',
  source: repo,
  issues: `${repo}/issues`,
  bugReport: `${repo}/issues/new?template=bug_report.yml`,
  featureRequest: `${repo}/issues/new?template=feature_request.yml`,
  security: `${repo}/security/advisories/new`,
};
