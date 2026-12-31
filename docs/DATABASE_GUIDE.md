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
