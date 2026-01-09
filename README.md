# Express Rate Limiting Middleware

Simple, production-ready rate limiting middleware for Express.js using Token Bucket and Leaky Bucket algorithms.

## Features

- 🚀 **Zero dependencies** - Pure JavaScript implementation
- 📦 **ESM modules** - Modern import/export syntax
- 🎯 **Two algorithms** - Token Bucket (burst-friendly) and Leaky Bucket (strict rate)
- 🔧 **Highly configurable** - Customize capacity, rates, and key generation
- 💾 **In-memory storage** - Fast and simple (swap for Redis in production)
- 🔑 **Flexible key generation** - Rate limit by user ID, IP, or custom logic

## Installation

Copy the middleware files into your project:

```bash
# Create a middleware directory
mkdir middleware

# Copy the files
cp tokenBucket.js middleware/
cp leakyBucket.js middleware/
```

## Algorithms

### Token Bucket
**Best for:** General API rate limiting with burst tolerance

- Allows short bursts of traffic
- Tokens refill continuously over time
- Users can accumulate tokens up to the capacity limit
- Ideal for most API endpoints

### Leaky Bucket
**Best for:** Strict, constant-rate endpoints (login, password reset, etc.)

- Enforces a constant request rate
- No bursts allowed
- Requests "leak" out at a fixed rate
- Perfect for sensitive operations

## Usage

### Token Bucket (Burst-Friendly)

```javascript
import express from 'express'
import { tokenBucket } from './middleware/tokenBucket.js'

const app = express()

// Apply to all API routes
app.use('/api', tokenBucket({
  capacity: 100,      // 100 tokens max
  refillRate: 2,      // 2 tokens per second
}))

// Or specific routes
app.get('/api/users', 
  tokenBucket({ capacity: 60, refillRate: 1 }),
  (req, res) => {
    res.json({ users: [] })
  }
)
```

### Leaky Bucket (Strict Rate)

```javascript
import { leakyBucket } from './middleware/leakyBucket.js'

// Strict rate limiting for sensitive endpoints
app.post('/login', 
  leakyBucket({
    capacity: 5,        // 5 request queue
    leakRate: 0.2,      // 1 request per 5 seconds
  }),
  (req, res) => {
    // Login logic
  }
)

app.post('/reset-password',
  leakyBucket({
    capacity: 3,
    leakRate: 0.1,      // 1 request per 10 seconds
  }),
  (req, res) => {
    // Password reset logic
  }
)
```

### Real-World Setup (Recommended)

```javascript
import express from 'express'
import { tokenBucket } from './middleware/tokenBucket.js'
import { leakyBucket } from './middleware/leakyBucket.js'

const app = express()

// Strict rate limiting for auth endpoints
app.post('/login',
  leakyBucket({ capacity: 5, leakRate: 0.2 })
)

app.post('/register',
  leakyBucket({ capacity: 3, leakRate: 0.1 })
)

// Flexible rate limiting for general API
app.use('/api',
  tokenBucket({ capacity: 60, refillRate: 1 })
)

// More generous limits for public endpoints
app.use('/public',
  tokenBucket({ capacity: 200, refillRate: 5 })
)
```

## Configuration Options

### Token Bucket

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `capacity` | Number | `60` | Maximum number of tokens |
| `refillRate` | Number | `1` | Tokens added per second |
| `keyGenerator` | Function | `(req) => req.user?.id \|\| req.ip` | Function to generate rate limit key |

### Leaky Bucket

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `capacity` | Number | `10` | Maximum queue size |
| `leakRate` | Number | `1` | Requests processed per second |
| `keyGenerator` | Function | `(req) => req.user?.id \|\| req.ip` | Function to generate rate limit key |

## Custom Key Generation

Rate limit by different criteria:

```javascript
// By user ID only (authenticated users)
tokenBucket({
  keyGenerator: (req) => req.user?.id || 'anonymous'
})

// By IP address
tokenBucket({
  keyGenerator: (req) => req.ip
})

// By API key
tokenBucket({
  keyGenerator: (req) => req.headers['x-api-key'] || req.ip
})

// By user ID + endpoint
tokenBucket({
  keyGenerator: (req) => `${req.user?.id || req.ip}:${req.path}`
})
```

## Response

When rate limit is exceeded, the middleware returns:

```json
{
  "error": "Too many requests"
}
```

**Status Code:** `429 Too Many Requests`

## Production Considerations

### 1. Use Redis for Distributed Systems

The current implementation uses in-memory storage, which works for single-server setups. For production with multiple servers, use Redis:

```javascript
// Example with Redis (you'll need to implement this)
import Redis from 'ioredis'
const redis = new Redis()

// Store buckets in Redis instead of Map
```

### 2. Add Rate Limit Headers

Enhance user experience by adding standard rate limit headers:

```javascript
res.setHeader('X-RateLimit-Limit', capacity)
res.setHeader('X-RateLimit-Remaining', Math.floor(bucket.tokens))
res.setHeader('X-RateLimit-Reset', new Date(bucket.lastRefill + (capacity / refillRate) * 1000))
```

### 3. Cleanup Old Buckets

Add periodic cleanup to prevent memory leaks:

```javascript
setInterval(() => {
  const now = Date.now()
  const timeout = 3600000 // 1 hour
  
  for (const [key, bucket] of buckets.entries()) {
    if (now - bucket.lastRefill > timeout) {
      buckets.delete(key)
    }
  }
}, 600000) // Run every 10 minutes
```

### 4. Whitelist IPs

Skip rate limiting for trusted IPs:

```javascript
const whitelist = ['127.0.0.1', '::1']

tokenBucket({
  keyGenerator: (req) => {
    if (whitelist.includes(req.ip)) return 'whitelisted'
    return req.user?.id || req.ip
  }
})
```

## Quick Reference

| Use Case | Algorithm | Capacity | Rate |
|----------|-----------|----------|------|
| General API | Token Bucket | 60-100 | 1-2/sec |
| Public endpoints | Token Bucket | 200+ | 5+/sec |
| Login/Auth | Leaky Bucket | 3-5 | 0.1-0.2/sec |
| Password reset | Leaky Bucket | 2-3 | 0.05-0.1/sec |
| File uploads | Leaky Bucket | 5-10 | 0.5-1/sec |
| Search/Query | Token Bucket | 30-50 | 1/sec |

## License

MIT

## Contributing

Contributions welcome! Feel free to open issues or submit pull requests.

---

**Note:** This is an in-memory implementation suitable for single-server deployments. For production multi-server environments, consider using Redis or a similar distributed store.