import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const errors = new Rate('http_errors');
const homepageDuration = new Trend('homepage_duration', true);
const healthDuration = new Trend('health_duration', true);
const BASE_URL = (__ENV.BASE_URL || 'https://nairboo.onrender.com').replace(/\\/+$/, '');

export const options = {
  discardResponseBodies: false,
  stages: [
    { duration: '30s', target: 50 },
    { duration: '30s', target: 100 },
    { duration: '30s', target: 250 },
    { duration: '30s', target: 500 },
    { duration: '60s', target: 500 },
    { duration: '20s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.02'],
    http_req_duration: ['p(95)<2500'],
    http_errors: ['rate<0.02'],
    homepage_duration: ['p(95)<2500'],
    health_duration: ['p(95)<1000'],
  },
  userAgent: 'Nairbo-k6-load-test/1.0 (authorized controlled test)',
};

export default function () {
  const health = http.get(`${BASE_URL}/health`, { tags: { endpoint: 'health' }, timeout: '10s' });
  healthDuration.add(health.timings.duration);
  const healthOk = check(health, {
    'health status 200': (r) => r.status === 200,
    'health payload reports ok': (r) => {
      try { return r.json('status') === 'ok'; } catch (_) { return false; }
    },
  });
  errors.add(!healthOk);

  const home = http.get(BASE_URL, { tags: { endpoint: 'homepage' }, timeout: '15s' });
  homepageDuration.add(home.timings.duration);
  const homeOk = check(home, {
    'homepage status 200': (r) => r.status === 200,
    'homepage returns HTML': (r) => (r.headers['Content-Type'] || '').includes('text/html'),
  });
  errors.add(!homeOk);

  sleep(1);
}

export function handleSummary(data) {
  return {
    'summary.json': JSON.stringify(data, null, 2),
  };
}
