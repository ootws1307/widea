# Host widea yourself

This puts widea on one Linux server with HTTPS, using Docker Compose. It starts
three long-running containers: Postgres, the site, and
[Caddy](https://caddyserver.com), which gets the certificate and renews it.

## What you need

- A Linux server with [Docker Engine](https://docs.docker.com/engine/install/)
  25 or newer and its Compose plugin. Building the site is the heaviest part;
  2 GB of memory is enough for it.
- A domain or subdomain whose DNS `A` record (and `AAAA`, if the server has
  IPv6) points to the server.
- Ports 80 and 443 open in the server's firewall. Port 80 is needed to get the
  certificate. Nothing else has to be reachable: Postgres and the site itself
  listen on the server's loopback address only.
- A GitHub account to create the sign-in app with.

The steps below use `widea.example.com`. Put your own address in its place.

## 1. Create the GitHub sign-in app

On GitHub, open **Settings > Developer settings > OAuth Apps**
([direct link](https://github.com/settings/developers)) and create an app:

- Homepage URL: `https://widea.example.com`
- Redirect URI: `https://widea.example.com/api/auth/callback/github`

Then generate a client secret. Use a different app for local development, so that
the server's secret never leaves the server.

## 2. Fill in the settings

Clone this repository on the server and create `.env` in it:

```bash
cp .env.example .env
chmod 600 .env
```

| Setting | Value |
| --- | --- |
| `POSTGRES_PASSWORD` | Output of `openssl rand -hex 24`. Set it before the first start: Postgres keeps the password it was created with |
| `BETTER_AUTH_URL` | `https://widea.example.com`, without a trailing slash |
| `BETTER_AUTH_SECRET` | Output of `openssl rand -hex 32` |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | From step 1 |
| `CONTACT_EMAIL` | Shown on the Rules page. Give people without an account a way to reach you |
| `COMPOSE_PROFILES` | `https`, which turns Caddy on |

Leave `MODERATORS` for step 4. `DATABASE_URL` is only used for development.

Keep a copy of `.env` in your password manager. The backups do not contain it.

## 3. Start the site

```bash
docker compose up -d --build
```

The first build takes a few minutes. Then check that everything works:

1. `docker compose ps` lists `db` and `app` as healthy, and `https` as running.
2. `https://widea.example.com/api/health` answers `{"status":"ok"}`.
3. You can sign in with GitHub.
4. You can share an idea with an image. Delete it afterwards.

If the certificate does not arrive, `docker compose logs https` says why. The
usual reasons are a DNS record that does not point to the server yet, or a
closed port 80.

## 4. Become a moderator

Sign in once, then put your username in `.env`. It is the last part of your
profile's address. Separate several names with commas:

```bash
MODERATORS=your-username
```

Run `docker compose up -d` to apply it. Sign in before you add the name, so that
you are sure the name is yours. Moderators cannot be added from the site.

Moderators see:

- A number on their own picture when ideas or notes are waiting for a decision. No emails
  are sent, so look in now and then.
- **Moderation** on their own profile: reported ideas and notes, hidden ideas and
  blocked members.
- On every idea: its reports, and the choice to keep it up, hide it, put it back
  or, once it is hidden, delete it for good. The author of a hidden idea sees
  the reason and can edit the idea.
- Under every note on an idea: its reports, and the choice to keep it, remove it
  or remove it with its scores, for a rating meant to push the idea up or down.
  The member can rate the idea again; block them if they keep doing it.
- On every profile: blocking. A blocked member is signed out, their tokens stop
  working, and their ideas and ratings disappear until you unblock them.

A member can share up to 20 ideas a day (`src/lib/limits.ts`).

To delete an account when someone asks for it, delete their ideas from the site
first, which also removes the image files. Then:

```bash
docker compose exec db psql -U widea -c "delete from \"user\" where username = 'their-username'"
```

## 5. Set up backups

This saves the database and the images to `backups/`, and keeps the newest 14:

```bash
scripts/backup.sh
```

Run it every night by adding a line to `crontab -e`:

```cron
0 3 * * * /path/to/widea/scripts/backup.sh >> /path/to/widea/backups/backup.log 2>&1
```

A backup on the same server does not survive losing the server, so copy the
folder somewhere else too. It contains email addresses and sessions: store it as
carefully as the server itself.

To go back to a backup, or to move to a new server that already has the
repository and `.env`:

```bash
scripts/restore.sh backups/widea-2027-01-31-030000
```

It asks before it replaces what is there. Try it once before you need it.

## Update to a new version

```bash
scripts/backup.sh
git pull
docker compose up -d --build
```

New database migrations are applied before the new version starts. The site is
down for a few seconds. `docker image prune` removes the old images.

When the new version changes the skills, members' agents update them by themselves
the next time they use one.

## Use your own reverse proxy

Leave `COMPOSE_PROFILES` empty. The site then listens on `127.0.0.1:3000`, or on
the port in `PORT`. Your proxy has to:

- serve `BETTER_AUTH_URL` over HTTPS and pass the `Host` header on
- **replace** `X-Forwarded-For` with the visitor's address instead of adding to
  it. Sign-in limits are counted per address
- accept request bodies of 25 MB
- not cache `/images/` and `/demos/`, or hidden ideas stay reachable
