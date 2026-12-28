# Architecture

```mermaid
flowchart LR
    admin([Who takes care<br>of the platform]) --> web[ARTA.Backoffice.WEB<br>static files]
    web -->|cookie of the login| api[ARTA.Backoffice.API]
    api --> credits[ARTA.Credits]
    api --> billing[ARTA.Billing]
    api --> flags[ARTA.Flags]
    api --> sso[ARTA.SSO]
    web -.->|link| sso
```

## Pages

```mermaid
flowchart TB
    login["/login"] --> apps["/ every app"]
    apps --- alerts["/alerts<br>emails about new accounts and limits"]
    apps --> logins["/apps/id/logins<br>types of login, who gets in, how many"]
    apps --> features["/apps/id/features"]
    apps --> credits["/apps/id/credits<br>use, cost, accounts, rules"]
    apps --> plans["/apps/id/plans<br>prices, limits, coupons, who pays"]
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
| `api/proxy.ts` | online, passes what the site asks in `/api` to the API |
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

## The login of Vercel

Online, the site only opens for who is in the Vercel team. A login of Vercel can't be asked in the background to another address, so the site asks its own, and a function passes it on:

```mermaid
sequenceDiagram
    participant P as Page
    participant F as /api of the site
    participant A as API
    P->>F: any request, with the cookie of Vercel and of the backoffice
    F->>A: the same, with a token that Vercel makes for this request
    Note over A: Vercel only lets in the arta-backoffice-web project<br>(Trusted Sources) and who is in the team
    A-->>F: answer
    F-->>P: answer
```

| Project | Setting | Value |
|---|---|---|
| Site | `EXPO_PUBLIC_API_URL` | the site, with `/api` |
| Site | `BACKOFFICE_API_URL` | the API |
| API | `PUBLIC_URL` | the site, with `/api` |
| API | `CLIENT_ADDRESS_HEADER` | `x-backoffice-visitor`, only when nobody else can reach the API |

In the API, Deployment Protection is in "All Deployments", and its Trusted Sources have `arta-backoffice-web`, from production to production. If the protection is ever turned off, `CLIENT_ADDRESS_HEADER` goes back to empty first, or anyone could write the address that the limits count.

In ARTA.SSO, the login of the backoffice comes back to `/api/login/arta` of the site. Without Vercel, such as in Docker, the site talks straight to the API.
