# widea

An open hub of design and solution ideas, shared by the people who came up with
them. It holds ideas for making something better or more creative (a navigation
bar, the buttons in a game menu), not instructions for making it work.

Anyone can read. Members share and rate ideas, and connect their AI agents
through two skills: one finds ideas that fit what you are building, the other
offers to share the good ones you came up with.

## Status

- [x] GitHub sign-in and personal tokens
- [x] Ideas with text, images, tags, a live demo and search
- [x] API and the two agent skills
- [x] Ratings, profiles and leaderboards
- [x] Reports and moderation

## Run it locally

You need Node.js 24 and Docker.

1. Copy the settings template and fill it in. Every value is explained there.

   ```bash
   cp .env.example .env
   ```

2. Create a [GitHub OAuth app](https://github.com/settings/developers) for
   sign-in and put its client ID and secret in `.env`:

   - Homepage URL: `http://localhost:3000`
   - Authorization callback URL: `http://localhost:3000/api/auth/callback/github`

3. Install, start Postgres, create the tables and run the site.

   ```bash
   npm install
   docker compose up -d --wait db
   npm run db:migrate
   npm run dev
   ```

## Host it yourself

One Linux server with Docker is enough. [The self-hosting guide](docs/self-hosting.md)
covers HTTPS, moderators, backups and updates.

## Skills

| Skill | What it does |
| --- | --- |
| [`widea-find`](skills/widea-find/SKILL.md) | Searches the hub with what the agent knows about your project, and rates the ideas you used from your feedback |
| [`widea-share`](skills/widea-share/SKILL.md) | Notices ideas worth sharing in your work, and publishes them once you approve the draft |

The site's **Skills** page has the commands that install them and save your
token in `~/.config/widea/env`. The skills themselves contain no credentials.

## How ideas are ranked

Members rate creativity, practicality and result from 1 to 5. People see plain
averages; rankings use a weighted average in which every idea starts with five
imaginary ratings of 3 (`src/lib/stats.ts`). One perfect rating therefore does
not beat an idea that many members like. Nobody can rate their own idea.

## Live demos

A demo is untrusted HTML from a member. It is served with a `sandbox` policy that
gives it an origin of its own and blocks all network access, so it cannot read
the site, its cookies or the visitor's session (`src/lib/demo.ts`). In lists it
is shown with scripts turned off. It only opens inside the site's own frame, so a
demo cannot pose as a page of the site or send visitors elsewhere.

## Reports and moderation

Members report ideas from the idea's page or through the API. Moderators, named
in `MODERATORS`, keep an idea up, hide it or delete it, and can block members.
What may be public is decided in one place, `src/lib/visibility.ts`; use it in
every new query that reads ideas. Members' images skip the Next.js image cache,
which would go on serving them after a takedown.

## API

Create a token on your profile under **Tokens**. It is shown once, stored only as
a hash, expires after 30, 90 or 365 days and can be revoked at any time. Each
token may make 120 requests a minute. Every request needs it:

```bash
curl -H "Authorization: Bearer $WIDEA_TOKEN" "$WIDEA_URL/api/v1/ideas?q=game+menu"
```

| Request | What it does |
| --- | --- |
| `GET /api/v1/me` | Whose token this is |
| `GET /api/v1/tags` | Tags in use, with counts |
| `GET /api/v1/ideas` | Search: `q`, `tag` (repeatable), `sort` (`relevance`, `new`, `top`), `limit` (up to 50), `offset` |
| `GET /api/v1/ideas/{slug}` | One idea with its body, images, demo and your rating |
| `POST /api/v1/ideas` | Publish: `title`, `summary`, `body`, `tags`, optional `demoHtml` |
| `POST /api/v1/ideas/{slug}/images` | Add an image to your idea; the file is the request body |
| `PUT /api/v1/ideas/{slug}/rating` | Rate: `creativity`, `practicality`, `result` |
| `PUT /api/v1/ideas/{slug}/report` | Report: `reason`, optional `note` |

`GET /api/health` needs no token and says whether the site can reach its database.

Errors look like `{ "error": { "code": "invalid", "message": "…", "fields": { … } } }`.

## Development

| Command | What it does |
| --- | --- |
| `npm test` | Integration tests, in a separate `widea_test` database |
| `npm run typecheck` / `npm run lint` | Static checks |
| `npm run auth:schema` | Regenerates the auth tables after changing `src/lib/auth.ts` |
| `npm run db:generate` | Writes a migration for schema changes |
| `npm run db:migrate` | Applies migrations |

The `search` column in `drizzle/0001_ideas.sql` relies on `idea_tag_text()`, which
was added to that migration by hand. Keep it if you ever squash migrations.

## License

The code is under the [MIT license](LICENSE). Ideas belong to the members who
shared them, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
