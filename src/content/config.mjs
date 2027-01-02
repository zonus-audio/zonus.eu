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
  // Public too: the keys that may sign the Library's list, the same as in Zonus (`PUBLISHED`). The first is in use, the second in reserve.
  libraryKeys: [
    '9cc15b4c0a75fda02e3f2a5327745d6fdd86f9bc4d001e47688becdf383c80d8',
    '252ab92b0034e494f5d3864c298b354505bdf180884076a3ac772714b72e040a',
  ],
  security: `${repo}/security/advisories/new`,
};
