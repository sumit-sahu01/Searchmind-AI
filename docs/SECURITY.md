# Security review checklist

These checks address relevant OWASP API risks. They do not establish certification.

- [ ] Keep production-only secrets in hosting settings. Never commit environment files, copy them into Docker images or use client-side prefixes for credentials.
- [ ] Keep Atlas database roles scoped to searchmind. Restrict IP access to approved development and server ranges. Shared hosting ranges can include other customers. Keep TLS and independent credentials.
- [ ] Use HTTPS, verify cookie flags and confirm cross-origin writes, null origins and missing custom headers fail. Confirm the trusted hop actually overwrites or appends the real peer address.
- [ ] Test registration with unexpected role fields, invalid credentials, expired tokens, refresh replay, revocation, all-device logout, unauthorized admin access and ownership across two accounts.
- [ ] Verify 12 KB parser limits, Zod primitive schemas, maximum conversation size, cursor validation and rate-limit response headers. Measure alerts during an outage in staging.
- [ ] Render only known citation IDs. Suppress HTML, images and arbitrary model links. Never fetch user-supplied URLs server-side. Tavily uses a fixed endpoint with redirects disabled, timeouts and bounded response reading. External links and prompt injection still require user judgment.
- [ ] Check logs and caches for private data. Limit Redis network access and backups. Use noeviction for queues. Verify failed-job recovery, load limits and provider billing controls.
- [ ] Review npm audit, dependency updates, CI permissions, host deployment gates and rollback rehearsal before promotion.

Residual risks include account creation abuse, guest-cookie resets, shared NAT penalties, no MFA or email verification, login timing differences, non-atomic accounting across separate stores, stale or inaccurate evidence, provider outages, concurrent multi-tab refresh races and queue cost. Do not expose administrative credentials to the browser or grant admin rights based solely on an unverified email.
