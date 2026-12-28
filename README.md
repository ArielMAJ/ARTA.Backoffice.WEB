# ARTA.Backoffice.WEB

One site to take care of every app of ARTA: turn features on and off, delete the old ones, change credits, prices and limits, choose what each app sells (plans, coupons, packs of credits) and see who pays, choose how people log in to each app, see how much each one uses and what it really costs, create apps and their keys, find the accounts of every app, open an app as one of its users, take care of the companies of ARTA Gestão, and choose when an email tells about new accounts, traffic and errors.

It is made with React Native (Expo) for browsers, and needs [ARTA.Backoffice.API](https://github.com/ArielMAJ/ARTA.Backoffice.API), which talks to [ARTA.SSO](https://github.com/ArielMAJ/ARTA.SSO), [ARTA.Credits](https://github.com/ArielMAJ/ARTA.Credits), [ARTA.Billing](https://github.com/ArielMAJ/ARTA.Billing) and [ARTA.Flags](https://github.com/ArielMAJ/ARTA.Flags).

How the parts fit together: [docs/architecture.md](docs/architecture.md).

## Start

```bash
docker compose up --build   # http://localhost:5173, with the API in http://localhost:3000
```

To change it: `npm install` and `npm run web`. The address of the API is in `EXPO_PUBLIC_API_URL` (see [.env.example](.env.example)), and becomes part of the built files.

## Tests

```bash
npm run typecheck && npm test && npm run format
cd e2e && npm install && npx playwright test   # with the site of docker compose
```

The browser tests play the API themselves, so nothing else has to run.

## Good to know

- **Languages:** English, Portuguese and Spanish. The texts are in `src/i18n/locales`, and the tests find the ones that are missing. Names of features and uses are the ones in the code of each app.
- **Login:** it is in a cookie that this code can't read. The API decides who gets in.
- **Vercel login first:** online, the whole site only opens for who is in the Vercel team (Settings > Deployment Protection > All Deployments). The ARTA login comes after it. The API is behind it too, so the page only talks to `/api` of the site, and `api/proxy.ts` passes everything to `BACKOFFICE_API_URL`. The settings of both are in [docs/architecture.md](docs/architecture.md#the-login-of-vercel).
- **Who gets in:** each app says who can create an account, who can log in, and how many. The rules are kept and checked in ARTA.SSO, and an older one without them only hides that part.
- **Password again:** the logins and the keys ask for it when it was written long ago, and nothing that was being written is lost.
- **Keys** are shown once, and never stay in the browser.

## Releases

Branches go to `dev`, and `release/x.y.z` goes from `dev` to `main`, which is production. The version is in `package.json` and `app.json`. The API goes first when both change.
