# MongoDB Atlas

1. Create an account at [Atlas](https://www.mongodb.com/atlas), create a project and create an eligible free cluster if offered. Check region and plan before confirming. Stop if payment is required and you want a free plan.
2. Under Database Access create a dedicated password-authenticated database user. Give readWrite on searchmind only. This is separate from your Atlas login.
3. Under Network Access add your current public IP for development. For production add your Render service's outbound IP ranges from its network settings. Avoid allowing the entire internet. Remove temporary IPs after use.
4. Open Connect, Drivers, Node.js and copy the SRV connection string. Replace the username and password placeholders with the database user's percent-encoded credentials. Encode special characters once. Insert /searchmind after the hostname and before the query string. Retain Atlas TLS and driver options. Set MONGODB_URI in server/.env. See [Atlas connectivity](https://www.mongodb.com/docs/atlas/connect-to-cluster/).
5. Start the API. Check http://localhost:5173/api/health through Vite. Expect database to be connected. If offline, check the IP list, DNS, password encoding, database user and cluster status. Initial connection failures retry every 30 seconds.
6. Register and search. Inspect searchmind in Data Explorer. Verify a hash under users, a user-owned conversation with ordered messages and a UTC usage row. Inspect indexes after Mongoose initializes. Never export credentials or real user queries for a demo.

| Collection | Shape and indexes |
|---|---|
| users | ObjectId, name, unique normalized email, passwordHash excluded by default, timestamps |
| conversations | ObjectId, userId, title, isSaved, embedded messages, timestamps and version. Compound indexes on owner plus descending update time and owner plus saved state plus descending update time |
| usage | String identity (guest prefix for guests), UTC date, requestCount and timestamps. Unique identity/date pair and seven-day TTL on updatedAt |

Each message stores role, content, sources, searchMode, model, suggestions and createdAt. A source stores sourceId, title, url, domain and snippet. A conversation is limited to 20 pairs. Clearing history deletes conversations including saved ones. Usage remains until TTL cleanup. Guest conversation bodies stay in memory. With Atlas connected guest usage can persist by pseudonymous identity.

## Version 2 indexes and pagination

Users now have a role defaulting to user. Sessions reference a user, store a rotating token digest and record expiration, rotation and revocation. An expiresAt TTL index reclaims obsolete sessions. A userId plus revokedAt index supports logout-all. Validity checks also use the primary key and explicit timestamp comparisons.

History sorts descending by updatedAt and _id. Owner and owner-plus-saved prefixes support the two list queries. The ID gives a deterministic order when timestamps tie. The next-page predicate seeks below the last timestamp or below the ID at equal timestamps. The opaque base64url cursor contains just that pair. It grants no access. Each query reapplies the authenticated owner. Page size defaults to 25 and caps at 50. List projections omit message bodies. Read-only account history uses lean. Writes use optimistic concurrency. Changes between pages can move items, so refresh to see newly updated records.

With a suitable compound index a bounded range scan typically costs a B-tree seek plus the number of matching entries scanned, roughly O(log N + page size) under selective filters. Residual filters, scatter, sorting and document fetches can increase work. Indexes use O(N) storage and every relevant write maintains them. Usage has a date and count index for the worker rollup. All sessions and message schemas are additive. Avoid removing old indexes until planner output and traffic support doing so.

Run npm run explain from server. This disables automatic index and collection creation and prints only aggregate plan fields. The default owner is synthetic. Set EXPLAIN_USER_ID privately to a representative authorized staging ID for nonempty results. During development both pre-upgrade Atlas plans used IXSCAN and SORT and returned zero records for the synthetic owner. This establishes no latency or throughput improvement. Create the new indexes in a planned window through Mongoose startup or Atlas and compare plans. Do not drop existing indexes automatically.
