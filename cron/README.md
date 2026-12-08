# ideologi-sandbox-cron

## Environment Variables

Create a `.env` file in the project root. Example:

```env
# Server
PORT=3000

# Upstream API
API_BASE_URL=https://your-api.example.com
API_KEY=your-api-key

# Email (Resend)
RESEND_API_KEY=your-resend-api-key

# Bottleneck + Redis
# Prefer a single URL. Username/password are supported (ACL). Remove any trailing characters like '@'.
REDIS_URL=redis://default:your-redis-password@localhost:6379

# Alternatively, provide discrete settings (used when REDIS_URL is not set)
# REDIS_HOST=localhost
# REDIS_PORT=6379
# REDIS_PASSWORD=
# REDIS_DB=0
# REDIS_USERNAME=default

# Optional stable id for clustering multiple instances together
BOTTLENECK_ID=email-service
```

## Notes

- The email rate limiter uses Bottleneck with an ioredis-backed datastore so multiple processes/instances share the same limits.
- If you deploy multiple app replicas, ensure they share the same Redis and the same `BOTTLENECK_ID` to cluster correctly.
- The limiter will log Redis connection errors via the app logger.
