# Architecture

```mermaid
flowchart LR
    admin([Who takes care<br>of the platform]) --> web[ARTA.Backoffice.WEB<br>static files]
    web -->|cookie of the login| api[ARTA.Backoffice.API]
    api --> credits[ARTA.Credits]
    api --> flags[ARTA.Flags]
    api --> sso[ARTA.SSO]
    api -->|when to send alerts| notifications[ARTA.Notifications]
    web -.->|link| sso
```

## Pages

```mermaid
flowchart TB
    login["/login"] --> apps["/ every app"]
    apps --- alerts["/alerts<br>emails about new accounts, traffic and errors"]
    apps --> logins["/apps/id/logins<br>types of login, who gets in, how many"]
    apps --> features["/apps/id/features"]
    apps --> credits["/apps/id/credits<br>use, cost, accounts, rules"]
    apps --> keys["/apps/id/keys"]
    credits --> owner["/apps/id/credits/owner<br>give, limits, history"]
```

Every page has its own address, and opening one asks for the login and comes back to it.

## Parts

| Where | What |
|---|---|
| `src/app` | pages |
| `src/components` | `ui`, `motion` and `Preferences` are the same of the other apps of ARTA |
| `src/lib/data.ts` | everything that is asked to the API, and what has to be asked again after a change |
| `src/lib/me.ts` | who is logged in. Any answer 401 ends it, and says why |
| `public/index.html` | colours before the app loads |
| `scripts/content-policy.mjs` | writes what the page may load and who it may talk to |

## The password again

Logins and keys open everything else, so the API answers `PASSWORD_AGAIN` when the password was written long ago. `PasswordAgain` sends the person to ARTA for it and back to the same page. What was being written waits in this tab (`useDraft`), and logging out forgets it.

## A login that ends

```mermaid
sequenceDiagram
    participant P as Page
    participant A as API
    P->>A: any request
    A-->>P: 401, with the reason
    P->>P: forgets the data, goes to /login?from=page
    P->>A: Continue with ARTA
    A-->>P: back to the same page
```
