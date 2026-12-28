import { type Page, expect, test as base } from "@playwright/test";
import { FakeApi } from "./api";

const test = base.extend<{ api: FakeApi }>({
  api: async ({ page }, use) => {
    const api = new FakeApi(page);
    await api.start();
    await use(api);
  },
});

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

test("asks for the login, and comes back to the same page", async ({
  page,
  api,
}) => {
  api.isIn = false;
  await page.goto("/apps/gestao/credits");
  await expect(page).toHaveURL(/\/login\?from=/);
  const asked = page.waitForRequest((one) => one.url().includes(":3000/login"));
  await button(page, "Continue with ARTA").click();
  const address = new URL((await asked).url());
  expect(address.searchParams.get("return_to")).toBe("/apps/gestao/credits");
});

test("who isn't in the list sees their id", async ({ page, api }) => {
  api.isIn = false;
  await page.goto("/login#problem=NOT_ADMIN&id=abc-123");
  await expect(page.getByText("is not authorized")).toBeVisible();
  await expect(page.getByText("abc-123")).toBeVisible();
  expect(page.url()).not.toContain("problem");
});

test("nothing written in the address runs", async ({ page, api }) => {
  api.isIn = false;
  const refused: string[] = [];
  page.on("dialog", (dialog) => refused.push(dialog.message()));
  await page.goto("/login#problem=NOT_ADMIN&id=<img src=x onerror=alert(1)>");
  await expect(page.getByText("<img src=x")).toBeVisible();
  expect(refused).toEqual([]);
});

test("says when the login ended, in the next thing that is done", async ({
  page,
  api,
}) => {
  await page.goto("/apps/gestao/features");
  await page.getByRole("button", { name: "Edit emails" }).click();
  await page.getByRole("switch", { name: "Active" }).click();
  api.broken = { status: 401, code: "REPLACED" };
  await button(page, "Save").click();
  await expect(page.getByText("Your session was ended")).toBeVisible();
});

test("turns a feature on for some", async ({ page, api }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Gestão/ }).click();
  await page.getByRole("radio", { name: "Features" }).click();
  await page.getByRole("button", { name: "Edit emails" }).click();
  await page.getByRole("switch", { name: "Active" }).click();
  await page.getByRole("radio", { name: "Selected" }).click();
  await page
    .getByLabel("Always included", { exact: true })
    .fill("ana@example.com");
  await button(page, "Add").click();
  await button(page, "Save").click();
  await expect(page.getByRole("button", { name: "Edit emails" })).toContainText(
    "Active for 1 selected user"
  );
  expect(api.sent).toEqual([
    {
      method: "PUT",
      path: "/apps/gestao/flags/emails",
      body: {
        enabled: true,
        rollout: "users",
        percentage: 0,
        users: ["ana@example.com"],
        excluded_users: [],
      },
    },
  ]);
});

test("deletes a feature only after asking", async ({ page, api }) => {
  await page.goto("/apps/gestao/features");
  const emails = button(page, "Edit emails");
  await emails.click();
  await button(page, "Delete").click();
  await expect(page.getByText("Delete emails?")).toBeVisible();
  await button(page, "Cancel").click();
  await expect(page.getByText("Delete emails?")).toHaveCount(0);
  expect(api.sent).toEqual([]);

  // What failed is said, and the feature is still there
  await button(page, "Delete").click();
  api.broken = { status: 503, code: "SERVICE_UNAVAILABLE" };
  await button(page, "Delete feature").click();
  await expect(page.getByText("Delete emails?")).toHaveCount(0);
  await expect(page.getByText("The service did not respond")).toBeVisible();
  await expect(button(page, "Save")).toBeVisible();
  expect(api.features).toHaveLength(1);

  api.broken = null;
  await button(page, "Delete").click();
  await button(page, "Delete feature").click();
  await expect(button(page, "Save")).toHaveCount(0);
  await expect(emails).toHaveCount(0);
  expect(api.features).toEqual([]);
  expect(api.sent.at(-1)).toMatchObject({
    method: "DELETE",
    path: "/apps/gestao/flags/emails",
  });

  // One that was never changed has nothing to delete
  await page.getByLabel("Add a feature", { exact: true }).fill("new-one");
  await button(page, "Configure").click();
  await expect(button(page, "Save")).toBeVisible();
  await expect(button(page, "Delete")).toHaveCount(0);
});

test("creates an app, and shows its keys only once", async ({ page, api }) => {
  await page.goto("/");
  await button(page, "New app").click();
  await page.getByLabel("App ID", { exact: true }).fill("Loja São João");
  await expect(page.getByLabel("App ID", { exact: true })).toHaveValue(
    "loja-sao-joao"
  );
  // The logins need more than an id
  await expect(button(page, "Create app")).toBeDisabled();
  await page.getByLabel("Name", { exact: true }).fill("Loja São João");
  await page.getByLabel("Address", { exact: true }).fill("https://loja.test");
  await button(page, "Create app").click();
  await expect(page.getByText("logins_first")).toBeVisible();
  await expect(page.getByText("credits_first")).toBeVisible();
  await expect(page.getByText("flags_first")).toBeVisible();
  await button(page, "Confirm and close").click();
  await expect(page).toHaveURL(/\/apps\/loja-sao-joao\/keys/);
  await expect(page.getByText("credits_first")).toHaveCount(0);
  expect(api.sent[0].body).toEqual({
    id: "loja-sao-joao",
    services: ["logins", "credits", "billing", "flags"],
    name: "Loja São João",
    url: "https://loja.test",
  });
});

test("changes a key without stopping the app", async ({ page, api }) => {
  await page.goto("/apps/gestao/keys");
  await button(page, "New key").nth(1).click();
  await expect(page.getByText("credits_second")).toBeVisible();
  await button(page, "Confirm and close").click();
  // The logins come first, with two
  await button(page, "Revoke").nth(2).click();
  await expect(page.getByText("loses access immediately")).toBeVisible();
  await button(page, "Revoke").last().click();
  await expect.poll(() => api.keys.map(({ id }) => id)).toEqual([2]);
});

test("turns the ARTA login on, with the usual address already written", async ({
  page,
  api,
}) => {
  await page.goto("/");
  await expect(page.getByText("Email and password")).toBeVisible();
  await page.getByRole("link", { name: /Gestão/ }).click();
  await page.getByRole("radio", { name: "Access" }).click();
  await expect(button(page, "Save")).toBeDisabled();
  await page.getByRole("switch", { name: "ARTA account" }).click();
  const back = page.getByLabel("Authorized address 1");
  await expect(back).toHaveValue("https://gestao.test/login/arta");
  await button(page, "Add address").click();
  await page
    .getByLabel("Authorized address 2")
    .fill("https://api.gestao.test/login/arta");
  await button(page, "Remove address 1").click();
  await expect(back).toHaveValue("https://api.gestao.test/login/arta");
  await button(page, "Save").click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(page.getByText("Login methods: Email and")).toBeVisible();
  expect(api.sent).toEqual([
    {
      method: "PUT",
      path: "/apps/gestao/logins",
      body: {
        name: "Gestão",
        url: "https://gestao.test",
        methods: ["password", "arta"],
        redirects: ["https://api.gestao.test/login/arta"],
        login_url: "https://gestao.test/login/arta",
        access: {
          who_registers: "everyone",
          who_enters: "everyone",
          emails: [],
          max_accounts: null,
          max_online: null,
        },
      },
    },
  ]);
});

test("says what is wrong in the logins, and undoes it", async ({
  page,
  api,
}) => {
  await page.goto("/apps/gestao/logins");
  await page.getByRole("switch", { name: "Email and password" }).click();
  await expect(page.getByText("Select at least one login")).toBeVisible();
  await expect(button(page, "Save")).toBeDisabled();
  await button(page, "Discard").click();
  await page.getByLabel("Address", { exact: true }).fill("gestao.test");
  await button(page, "Save").click();
  await expect(page.getByText("Enter only the main address")).toBeVisible();
  await button(page, "Discard").click();
  await expect(page.getByText("Enter only the main address")).toHaveCount(0);
  expect(api.logins.url).toBe("https://gestao.test");
});

test("turns an app off only after asking", async ({ page, api }) => {
  await page.goto("/apps/gestao/logins");
  await button(page, "Suspend").click();
  await expect(page.getByText("no one can log in until")).toBeVisible();
  expect(api.logins.is_active).toBe(true);
  await button(page, "Suspend").last().click();
  await expect(
    page.getByText("No one can log in to this app").first()
  ).toBeVisible();
  await button(page, "Restore").click();
  await expect(page.getByText("Suspend access", { exact: true })).toBeVisible();
  expect(api.logins.is_active).toBe(true);
});

test("an older server leaves the logins in the site of ARTA", async ({
  page,
  api,
  isMobile,
}) => {
  api.services = ["credits", "flags"];
  await page.goto("/apps/gestao/features");
  await expect(page.getByText("emails")).toBeVisible();
  await expect(page.getByRole("radio", { name: "Access" })).toHaveCount(0);
  if (isMobile) await button(page, "Menu").click();
  await expect(page.getByRole("link", { name: "Access" })).toBeVisible();
});

test("changes the rules of the credits", async ({ page, api }) => {
  await page.goto("/apps/gestao/credits");
  await expect(page.getByText("$0.01").first()).toBeVisible();
  await expect(button(page, "Save")).toBeDisabled();
  await page.getByLabel("Total daily limit", { exact: true }).fill("1e5");
  await expect(page.getByText("Enter a whole number")).toBeVisible();
  await expect(button(page, "Save")).toBeDisabled();
  await page.getByLabel("Total daily limit", { exact: true }).fill("200");
  await page.getByLabel("photo", { exact: true }).fill("3");
  await button(page, "Save").click();
  await expect.poll(() => api.rules.project_daily_limit).toBe(200);
  expect(api.rules.prices).toEqual({ photo: 3, text: 1 });
  expect(api.rules.owner_daily_limit).toBeNull();
});

test("gives credits, and can't take more than there are", async ({
  page,
  api,
}) => {
  await page.goto("/apps/gestao/credits");
  // Who is only known by the id still shows
  await expect(page.getByRole("link", { name: /^c-1/ })).toBeVisible();
  const search = page.getByLabel("Search by email or ID");
  await search.fill("ana@");
  await expect(page.getByRole("link", { name: /^c-1/ })).toHaveCount(0);
  await page.getByRole("link", { name: /^ana@example.com/ }).click();
  await expect(page.getByText("ID 7 · Account in gestao")).toBeVisible();
  await expect(page.getByText("12 credits")).toBeVisible();
  // One of the free ones and one of the others
  await expect(page.getByText("-2")).toBeVisible();
  await button(page, "Add").click();
  await expect(page.getByText("62 credits")).toBeVisible();
  await page.getByLabel("Amount", { exact: true }).fill("63");
  await button(page, "Remove").click();
  await expect(page.getByText("exceeds the credits available")).toBeVisible();
  expect(api.credits).toBe(62);
  await button(page, "Back").click();
  await expect(page).toHaveURL(/\/apps\/gestao\/credits$/);
});

test("one service down doesn't stop the others", async ({ page, api }) => {
  api.unavailable = ["credits"];
  await page.goto("/apps/gestao/credits");
  await expect(page.getByText("temporarily unavailable")).toBeVisible();
  await page.getByRole("radio", { name: "Features" }).click();
  await expect(page.getByText("emails")).toBeVisible();
});

test("logging out ends here and there", async ({ page, api, isMobile }) => {
  await page.goto("/apps/gestao/keys");
  if (isMobile) await button(page, "Menu").click();
  await button(page, "Log out").click();
  await expect(page).toHaveURL(/\/login$/);
  expect(api.isIn).toBe(false);
});

test.describe("Portuguese, in the dark", () => {
  test.use({ locale: "pt-BR", colorScheme: "dark" });

  test("fits in the smallest phone", async ({ page, api }) => {
    expect(api.isIn).toBe(true);
    await page.setViewportSize({ width: 320, height: 640 });
    for (const path of [
      "",
      "logins",
      "features",
      "credits",
      "keys",
      "credits/7",
      "companies",
      "companies/c-1",
      "/people",
      "/people/gestao/41",
      "/alerts",
    ]) {
      const inApp = path && !path.startsWith("/");
      await page.goto(inApp ? `/apps/gestao/${path}` : path);
      await expect(page.getByRole("heading").first()).toBeVisible();
      await page.waitForLoadState("networkidle");
      const outside = await page.evaluate(
        () =>
          [...document.querySelectorAll("#root *")].filter(
            (one) =>
              one.getBoundingClientRect().right > innerWidth + 1 &&
              // The parts of an app move to the side on their own
              !one.closest("[role=radiogroup]")
          ).length
      );
      expect([path, outside]).toEqual([path, 0]);
    }
    const ground = await page.evaluate(
      () => getComputedStyle(document.documentElement).backgroundColor
    );
    expect(ground).toBe("rgb(16, 21, 27)");
  });
});

test("turns each kind of email off and on", async ({ page, api }) => {
  await page.goto("/");
  const menu = button(page, "Menu");
  await expect(page.getByRole("link", { name: /Gestão/ })).toBeVisible();
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("link", { name: "Alerts" }).click();
  const on = page.getByRole("switch", {
    name: "New accounts",
  });
  await expect(on).toBeChecked();
  await on.click();
  await expect(on).not.toBeChecked();
  await expect.poll(() => api.alerts).toEqual({ signups: false, limits: true });
  await page.reload();
  await expect(on).not.toBeChecked();
  await on.click();
  await expect.poll(() => api.alerts).toEqual({ signups: true, limits: true });
  const limits = page.getByRole("switch", {
    name: "Limits reached",
  });
  await limits.click();
  await expect.poll(() => api.alerts).toEqual({ signups: true, limits: false });
  await expect(limits).not.toBeChecked();
  await expect(on).toBeChecked();
});

test("the emails about payments only show where they can be sent", async ({
  page,
  api,
}) => {
  await page.goto("/alerts");
  const payments = page.getByRole("switch", { name: "New payments" });
  await expect(
    page.getByRole("switch", { name: "New accounts" })
  ).toBeVisible();
  await expect(payments).toHaveCount(0);
  api.alerts = { ...api.alerts, payments: true };
  await page.reload();
  await expect(payments).toBeChecked();
  await payments.click();
  await expect.poll(() => api.alerts.payments).toBe(false);
  await expect(payments).not.toBeChecked();
});

test("goes back when the emails can't be turned off", async ({ page, api }) => {
  await page.goto("/alerts");
  const on = page.getByRole("switch", {
    name: "New accounts",
  });
  await expect(on).toBeChecked();
  api.broken = { status: 503, code: "ALERTS_NOT_SET" };
  await on.click();
  await expect(page.getByText("not available at the moment")).toBeVisible();
  await expect(on).toBeChecked();
});

test("chooses who can use an app, and how many", async ({ page, api }) => {
  await page.goto("/");
  await expect(page.getByText("12 accounts")).toBeVisible();
  await expect(page.getByText("3 connected users")).toBeVisible();
  await page.goto("/apps/gestao/logins");
  await expect(page.getByRole("heading", { name: "Gestão" })).toBeVisible();
  const registers = page.getByRole("radiogroup", {
    name: "Who can register",
  });
  const invited = page.getByRole("textbox", { name: /Invited emails/ });
  await registers.getByRole("radio", { name: "No one" }).click();
  await expect(page.getByText("Registration is closed")).toBeVisible();
  await registers.getByRole("radio", { name: "Invited" }).click();
  await expect(page.getByText("Add at least one invited email")).toBeVisible();
  await expect(button(page, "Save")).toBeDisabled();
  await invited.fill("Bia@Example.com; ana@example.com, wrong");
  await button(page, "Add 2").click();
  await expect(invited).toHaveValue("wrong");
  await invited.fill("caio@example.com");
  await button(page, "Add").click();
  await button(page, "Remove caio@example.com").click();
  await page.getByLabel("Account limit", { exact: true }).fill("50");
  await page.getByLabel("Simultaneous user limit", { exact: true }).fill("0");
  await expect(page.getByText("Check the limits")).toBeVisible();
  await page.getByLabel("Simultaneous user limit", { exact: true }).fill("5");
  await button(page, "Save").click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  expect(api.sent[0].body).toMatchObject({
    access: {
      who_registers: "list",
      who_enters: "everyone",
      emails: ["ana@example.com", "bia@example.com"],
      max_accounts: 50,
      max_online: 5,
    },
  });
});

test("an app that keeps its own logins has no count of who is in", async ({
  page,
  api,
}) => {
  api.logins.methods = ["arta"];
  await page.goto("/apps/gestao/logins");
  await expect(page.getByText("manages its own sessions")).toBeVisible();
  await expect(
    page.getByLabel("Simultaneous user limit", { exact: true })
  ).toHaveCount(0);
});

test("asks for the password again, and keeps what was being written", async ({
  page,
  api,
}) => {
  api.isOld = true;
  await page.goto("/apps/gestao/logins");
  await page.getByLabel("Name", { exact: true }).fill("Gestão nova");
  await button(page, "Save").click();
  await expect(page.getByText("Confirm your password").first()).toBeVisible();
  const asked = page.waitForRequest((one) => one.url().includes(":3000/login"));
  await button(page, "Continue").click();
  const address = new URL((await asked).url());
  expect(address.searchParams.get("return_to")).toBe("/apps/gestao/logins");
  expect(address.searchParams.get("again")).toBe("true");
  api.isOld = false;
  await page.goto("/apps/gestao/logins");
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue(
    "Gestão nova"
  );
  await button(page, "Save").click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.reload();
  await expect(page.getByText("All changes saved")).toBeVisible();
});

test("an app being added is still there after the password", async ({
  page,
  api,
}) => {
  api.isOld = true;
  await page.goto("/");
  await button(page, "New app").click();
  await page.getByLabel("App ID", { exact: true }).fill("loja");
  await page.getByLabel("Name", { exact: true }).fill("Loja");
  await page.getByLabel("Address", { exact: true }).fill("https://loja.test");
  await button(page, "Create app").click();
  await expect(button(page, "Continue")).toBeVisible();
  api.isOld = false;
  await page.goto("/");
  await expect(page.getByLabel("App ID", { exact: true })).toHaveValue("loja");
  await button(page, "Create app").click();
  await expect(page.getByText("logins_first")).toBeVisible();
  await button(page, "Confirm and close").click();
  await page.goto("/");
  await expect(button(page, "New app")).toBeVisible();
  await expect(page.getByLabel("App ID", { exact: true })).toHaveCount(0);
});

test("explains each thing only when it is asked", async ({ page, api }) => {
  expect(api.isIn).toBe(true);
  await page.goto("/apps/gestao/logins");
  const limit = page.getByLabel("Account limit", { exact: true });
  await expect(limit).toHaveAttribute("placeholder", "No limit");
  const about = page.getByText("does not remove existing accounts");
  await expect(about).toHaveCount(0);
  await button(page, "Help: Account limit").click();
  await expect(about).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(about).toHaveCount(0);

  // The question mark by a switch doesn't turn it on or off
  await page.goto("/alerts");
  const on = page.getByRole("switch", { name: "New accounts" });
  await expect(on).toBeChecked();
  await button(page, "Help: New accounts").click();
  await expect(page.getByText("Sent for each registration")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(on).toBeChecked();
  expect(api.sent).toEqual([]);
});

/** On a phone, one plan is shown at a time */
const seePlan = async (page: Page, name: string, isMobile: boolean) => {
  if (!isMobile) return;
  await button(page, "Plan: Free").click();
  await page.getByText(name, { exact: true }).last().click();
  await expect(button(page, `Plan: ${name}`)).toBeVisible();
};

test("changes a price, after the password", async ({ page, api, isMobile }) => {
  api.isOld = true;
  await page.goto("/apps/gestao/plans");
  await seePlan(page, "Team", isMobile);
  const price = page.getByLabel("Monthly price (R$): Team");
  await expect(price).toHaveValue("149");
  await price.fill("one");
  await expect(page.getByText("Correct the marked fields.")).toBeVisible();
  await expect(button(page, "Save")).toBeDisabled();
  await price.fill("159.90");
  await page.getByRole("radio", { name: "On", exact: true }).click();
  await button(page, "Save").click();
  await expect(page.getByText("Confirm your password").first()).toBeVisible();
  api.isOld = false;
  await page.goto("/apps/gestao/plans");
  await button(page, "Save").click();
  await expect(page.getByText("There are unsaved changes.")).toHaveCount(0);
  expect(api.offer.mode).toBe("on");
  expect(api.offer.plans[1].prices).toEqual({ 1: 15990, 6: 74500 });
  expect(api.offer.plans[1].limits).toEqual({ people: 3 });
});

test("doesn't undo what someone else changed", async ({ page, api }) => {
  await page.goto("/apps/gestao/plans");
  await page.getByLabel("Trial days", { exact: true }).fill("10");
  api.offer = { ...api.offer, trial_days: 3, number: 2 };
  await button(page, "Save").click();
  await expect(page.getByText("Someone else changed the plans")).toBeVisible();
  expect(api.offer.trial_days).toBe(3);
  await page.reload();
  await button(page, "Discard changes").click();
  await expect(page.getByLabel("Trial days", { exact: true })).toHaveValue("3");
});

test("creates a coupon and ends it", async ({ page, api }) => {
  await page.goto("/apps/gestao/plans");
  await expect(button(page, "Create coupon")).toBeDisabled();
  await page.getByLabel("Code", { exact: true }).fill("natal20");
  await page.getByLabel("Discount (%)", { exact: true }).fill("20");
  await button(page, "Create coupon").click();
  await expect(page.getByText("NATAL20")).toBeVisible();
  await expect(
    page.getByText("20% on 1 payment · 0 uses · Active")
  ).toBeVisible();
  await button(page, "End").click();
  await page.getByRole("button", { name: "End", exact: true }).last().click();
  await expect(page.getByText("0 uses · Ended")).toBeVisible();
  expect(api.coupons[0]).toMatchObject({ code: "NATAL20", percent: 20 });
});

test("opens the credits of who pays", async ({ page, api }) => {
  expect(api.isIn).toBe(true);
  await page.goto("/apps/gestao/plans");
  await page.getByRole("link", { name: /Team · 7/ }).click();
  await expect(page).toHaveURL(/\/apps\/gestao\/credits\/7$/);
});

test("finds someone, whatever the app", async ({ page, api }) => {
  await page.goto("/people");
  const search = page.getByLabel("Search users");
  await search.fill("nobody");
  await expect(page.getByText("No users found")).toBeVisible();
  await search.fill("maria");
  await page.getByRole("link", { name: /Maria Souza/ }).click();
  await expect(page).toHaveURL(/\/people\/gestao\/41$/);
  await expect(page.getByText("Password, Google")).toBeVisible();
  // An email in an address would stay in the logs
  expect(api.sent.at(-1)).toMatchObject({
    path: "/people/search",
    body: { app: "", search: "maria", offset: 0 },
  });
  await page.getByRole("link", { name: /Boa Viagem/ }).click();
  await expect(page).toHaveURL(/\/apps\/gestao\/companies\/c-1$/);
  await button(page, "Back").click();
  await expect(page).toHaveURL(/\/people\/gestao\/41$/);
});

test("opens the app as someone, after the password and with a reason", async ({
  page,
  api,
  context,
}) => {
  api.isOld = true;
  await page.goto("/people/gestao/41");
  await button(page, "Open as Maria").click();
  const open = button(page, "Open Gestão");
  await expect(open).toBeDisabled();
  await page.getByRole("radio", { name: "View and change" }).click();
  await page.getByLabel("Reason", { exact: true }).fill("Blank report");
  await open.click();
  await expect(page.getByText("Confirm your password").first()).toBeVisible();
  // No tab is left behind
  await expect.poll(() => context.pages().length).toBe(1);

  api.isOld = false;
  await page.goto("/people/gestao/41");
  await expect(page.getByLabel("Reason", { exact: true })).toHaveValue(
    "Blank report"
  );
  const opened = context.waitForEvent("page");
  await open.click();
  const tab = await opened;
  await tab.waitForURL("**/visit#code=c0de");
  expect(await tab.evaluate(() => window.opener)).toBeNull();
  await expect(open).toHaveCount(0);
  expect(api.sent.at(-1)).toMatchObject({
    path: "/people/gestao/41/visits",
    body: { reason: "Blank report", can_change: true },
  });
});

test("an app is opened as someone only when it allows it", async ({
  page,
  api,
}) => {
  api.allowsVisits = false;
  await page.goto("/people/gestao/41");
  await expect(button(page, "Edit")).toBeVisible();
  await expect(button(page, "Open as Maria")).toHaveCount(0);
  await page.goto("/apps/gestao/logins");
  await page.getByRole("switch", { name: "Allow opening as a user" }).click();
  await expect.poll(() => api.allowsVisits).toBe(true);
  await page.goto("/people/gestao/41");
  await expect(button(page, "Open as Maria")).toBeVisible();
});

test("changes and blocks an account", async ({ page, api }) => {
  await page.goto("/people/gestao/41");
  await button(page, "Edit").click();
  const email = page.getByLabel("Email", { exact: true });
  await expect(button(page, "Save")).toBeDisabled();
  await email.fill("taken@example.com");
  await button(page, "Save").click();
  await expect(page.getByText("already uses this email")).toBeVisible();
  await email.fill("new@example.com");
  await button(page, "Save").click();
  await expect(email).toHaveCount(0);
  await expect(page.getByText("new@example.com · Gestão")).toBeVisible();

  await button(page, "Block").click();
  await expect(page.getByText("Block Maria Souza?")).toBeVisible();
  await button(page, "Cancel").click();
  await expect(page.getByText("Block Maria Souza?")).toHaveCount(0);
  expect(api.person.is_blocked).toBe(false);
  await button(page, "Block").click();
  await button(page, "Block").last().click();
  await expect(page.getByText("Blocked", { exact: true })).toBeVisible();
  await expect(button(page, "Open as Maria")).toHaveCount(0);
  await button(page, "Unblock").click();
  await expect.poll(() => api.person.is_blocked).toBe(false);
});

test("suspends a company, and lets it come back", async ({ page, api }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Gestão/ }).click();
  await expect(page.getByText("1,204")).toBeVisible();
  await page.getByRole("link", { name: /Boa Viagem/ }).click();
  await expect(page.getByText("T-2026 88")).toBeVisible();
  await button(page, "Suspend").click();
  await button(page, "Suspend").last().click();
  await expect(page.getByText("Suspended", { exact: true })).toBeVisible();
  expect(api.sent.at(-1)?.body).toEqual({ suspended: true });
  await button(page, "Restore").click();
  await expect.poll(() => api.company.suspended).toBe(false);
});

test("changes what can be sent to the AI, and its price", async ({
  page,
  api,
}) => {
  Object.assign(api.rules, {
    metered: {
      ...{ currency: "BRL", rate: 5.5, times: 3 },
      ...{ minimum: 1, step: 5, most: 200 },
    },
  });
  await page.goto("/apps/gestao/credits");
  await expect(page.getByText("86%")).toBeVisible();
  const files = page.getByLabel("Files per upload", { exact: true });
  await files.fill("9");
  await expect(page.getByText("Enter a value from 1 to 4.")).toBeVisible();
  await files.fill("3");
  await button(page, "Save upload limits").click();
  await expect.poll(() => api.limits.files).toBe(3);

  await page.getByLabel("Dollar rate", { exact: true }).fill("6");
  await button(page, "Save").click();
  await expect
    .poll(() => (api.rules as { metered?: unknown }).metered)
    .toEqual({
      ...{ currency: "BRL", rate: 6, times: 3 },
      ...{ minimum: 1, step: 5, most: 200 },
    });
});

test("who had more than one trial, and prices in dollars", async ({
  page,
  api,
  isMobile,
}) => {
  await page.goto("/apps/gestao/plans");
  await expect(page.getByText("Similar accounts")).toBeVisible();
  // The name when the app says it, and the id when it doesn't
  await expect(page.getByText("Guincho Boa Viagem · c2")).toBeVisible();
  await seePlan(page, "Team", isMobile);
  await page.getByLabel("Monthly price (US$): Team").fill("49");
  // Without all of them, everyone would go on paying in reais
  await expect(
    page.getByText(/^Enter the price in US\$ of every plan/)
  ).toBeVisible();
  await expect(button(page, "Save")).toBeDisabled();
  await page.getByLabel("Six-month price (US$): Team").fill("245");
  await button(page, "Save").click();
  await expect(page.getByText("There are unsaved changes.")).toHaveCount(0);
  expect(api.offer.plans[1]).toMatchObject({
    prices_usd: { 1: 4900, 6: 24500 },
  });
});
