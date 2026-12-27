# Deployment

Any host that runs Next.js 16 with Node 22.15 or newer, plus PostgreSQL 15 or newer. Put both in the same region: one command makes
about twenty small queries.

## With Supabase
1. Create a project. Under Authentication, enable **Email** and **Anonymous sign-ins**, and set the site URL.
2. Set the variables from `.env.example`: `DATABASE_URL` (pooled, port 6543), `DIRECT_URL` (direct, port 5432),
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Keep them in the host's settings, never in the repository.
3. In Supabase's API settings, remove `public` from the exposed schemas. The game only talks to the database from its server;
   left exposed, its tables could be read with the publishable key.
   Then raise the limits under Authentication, Rate Limits. They count per network address, and every request comes from the
   address of your server: by default that is 30 new players an hour, all visitors together. Our own limits count per visitor.
4. Apply migrations and reference data from a machine with those variables: `npm run db:deploy`.
5. Build with `npm run build`, start with `npm run start`.

## With any other PostgreSQL
Leave the two Supabase variables empty. Built-in accounts are used: email, password, no email confirmation or password reset.

## Later migrations
Back up, run `npm run db:deploy`, then release the new build. Migrations so far only add.

## Release checklist
- [ ] `npm run typecheck`, `npm run lint`, `npm run test`, `npm run test:e2e` pass
- [ ] Served over HTTPS (session cookies need it)
- [ ] `LAB` and `ALLOW_HTTP` are **not** set
- [ ] The proxy replaces the `X-Forwarded-For` header that visitors send. The limits on signing in count per address in it
- [ ] `/lab/minigames` answers 404, `/api/health` answers ok
- [ ] A new visitor can finish the first contract, reload and still have it
- [ ] Changed recordings in `public/audio` have new file names. Browsers keep them for a year
- [ ] Sign-up, sign-out and sign-in work on the real domain
- [ ] Sound was listened to on speakers and on a phone
- [ ] Database backups are on
