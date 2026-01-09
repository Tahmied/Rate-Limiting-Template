const buckets = new Map()

export function tokenBucket({
  capacity = 60,        // max tokens
  refillRate = 1,       // tokens per second
  keyGenerator = (req) => req.user?.id || req.ip,
} = {}) {
  return (req, res, next) => {
    const key = keyGenerator(req)
    const now = Date.now()

    let bucket = buckets.get(key)

    if (!bucket) {
      bucket = {
        tokens: capacity,
        lastRefill: now,
      }
    }

    // refill tokens
    const elapsed = (now - bucket.lastRefill) / 1000
    bucket.tokens = Math.min(
      capacity,
      bucket.tokens + elapsed * refillRate
    )
    bucket.lastRefill = now

    if (bucket.tokens < 1) {
      buckets.set(key, bucket)
      return res.status(429).json({ error: 'Too many requests' })
    }

    bucket.tokens -= 1
    buckets.set(key, bucket)

    next()
  }
}
