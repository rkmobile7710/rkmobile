import { buildRobots, safeOrigin } from './_lib/seo.js'

export default function handler(req, res) {
  const origin = safeOrigin(req.headers['x-forwarded-host'] || req.headers.host, req.headers['x-forwarded-proto'])
  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  res.setHeader('Cache-Control', 'public, s-maxage=86400')
  res.status(200).send(buildRobots(origin))
}
