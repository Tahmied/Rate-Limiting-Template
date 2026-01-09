const buckets = new Map()

export function leakyBucket({
  capacity = 10,        // queue size
  leakRate = 1,         // requests per second
  keyGenerator = (req) => req.user?.id || req.ip,
} = {}) {
  return (req, res, next) => {
    const key = keyGenerator(req)
    const now = Date.now()

    let bucket = buckets.get(key)

    if (!bucket) {
      bucket = {
        queue: 0,
        lastLeak: now,
      }
    }

    // leak requests
    const elapsed = (now - bucket.lastLeak) / 1000
    const leaked = elapsed * leakRate

    bucket.queue = Math.max(0, bucket.queue - leaked)
    bucket.lastLeak = now

    if (bucket.queue >= capacity) {
      buckets.set(key, bucket)
      return res.status(429).json({ error: 'Too many requests' })
    }

    bucket.queue += 1
    buckets.set(key, bucket)

    next()
  }
}
