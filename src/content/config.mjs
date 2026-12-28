// Addresses outside the site. The versions are not here: tools/releases.mjs writes src/content/releases.json.
const repo = 'https://github.com/zonus-audio/zonus';
export const config = {
  origin: 'https://zonus.eu',
  source: repo,
  issues: `${repo}/issues`,
  bugReport: `${repo}/issues/new?template=bug_report.yml`,
  featureRequest: `${repo}/issues/new?template=feature_request.yml`,
  // Public by design: IndexNow reads it back from /<key>.txt to see that the site itself sent the addresses.
  indexNowKey: 'c2931e118a8c42269420c348a6d64bc8',
  security: `${repo}/security/advisories/new`,
};
