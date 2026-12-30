const base = require('./app.json').expo;
module.exports = () => {
  const apiUrl = String(process.env.HOZORYAR_API_BASE_URL || base.extra.apiBaseUrl).replace(/\/$/, '');
  const candidate = new URL(apiUrl);
  const local = ['localhost','127.0.0.1','10.0.2.2'].includes(candidate.hostname);
  if (process.env.GITHUB_ACTIONS === 'true' && process.env.HOZORYAR_MYKET_BUILD === 'true') {
    if (candidate.protocol !== 'https:' || local || candidate.hostname.endsWith('.example') ||
        candidate.pathname !== '/' || candidate.username || candidate.password || candidate.search || candidate.hash) {
      throw new Error('Signed Hozoryar build requires HOZORYAR_API_BASE_URL set to a real HTTPS domain root');
    }
  }
  return {
    ...base,
    extra: { ...base.extra, apiBaseUrl: apiUrl },
    plugins: [...(base.plugins || []), './plugins/withReleaseHardening', './plugins/withReleaseSigning']
  };
};
