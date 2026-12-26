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
  await expect(page.getByText("isn't in the list")).toBeVisible();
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
  await page.getByRole("button", { name: "Change emails" }).click();
  await page.getByRole("switch", { name: "On" }).click();
  api.broken = { status: 401, code: "REPLACED" };
  await button(page, "Save").click();
  await expect(page.getByText("You logged in somewhere else")).toBeVisible();
});

test("turns a feature on for some", async ({ page, api }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Gestão/ }).click();
  await page.getByRole("radio", { name: "Features" }).click();
  await page.getByRole("button", { name: "Change emails" }).click();
  await page.getByRole("switch", { name: "On" }).click();
  await page.getByRole("radio", { name: "Chosen" }).click();
  await page.getByLabel("Always have it").fill("ana@example.com");
  await button(page, "Add").click();
  await button(page, "Save").click();
  await expect(
    page.getByRole("button", { name: "Change emails" })
  ).toContainText("On for 1 chosen");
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
  const emails = button(page, "Change emails");
  await emails.click();
  await button(page, "Delete").click();
  await expect(page.getByText("Delete emails?")).toBeVisible();
  await button(page, "Go back").click();
  await expect(page.getByText("Delete emails?")).toHaveCount(0);
  expect(api.sent).toEqual([]);

  // What failed is said, and the feature is still there
  await button(page, "Delete").click();
  api.broken = { status: 503, code: "SERVICE_UNAVAILABLE" };
  await button(page, "Delete feature").click();
  await expect(page.getByText("Delete emails?")).toHaveCount(0);
  await expect(page.getByText("The service didn't answer")).toBeVisible();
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
  await page.getByLabel("Another feature").fill("new-one");
  await button(page, "Configure").click();
  await expect(button(page, "Save")).toBeVisible();
  await expect(button(page, "Delete")).toHaveCount(0);
});

test("creates an app, and shows its keys only once", async ({ page, api }) => {
  await page.goto("/");
  await button(page, "New app").click();
  await page.getByLabel("Id of the app").fill("Loja São João");
  await expect(page.getByLabel("Id of the app")).toHaveValue("loja-sao-joao");
  // The logins need more than an id
  await expect(button(page, "Create app")).toBeDisabled();
  await page.getByLabel("Name", { exact: true }).fill("Loja São João");
  await page.getByLabel("Address", { exact: true }).fill("https://loja.test");
  await button(page, "Create app").click();
  await expect(page.getByText("logins_first")).toBeVisible();
  await expect(page.getByText("credits_first")).toBeVisible();
  await expect(page.getByText("flags_first")).toBeVisible();
  await button(page, "I saved it").click();
  await expect(page).toHaveURL(/\/apps\/loja-sao-joao\/keys/);
  await expect(page.getByText("credits_first")).toHaveCount(0);
  expect(api.sent[0].body).toEqual({
    id: "loja-sao-joao",
    services: ["logins", "credits", "flags"],
    name: "Loja São João",
    url: "https://loja.test",
  });
});

test("changes a key without stopping the app", async ({ page, api }) => {
  await page.goto("/apps/gestao/keys");
  await button(page, "New key").nth(1).click();
  await expect(page.getByText("credits_second")).toBeVisible();
  await button(page, "I saved it").click();
  // The logins come first, with two
  await button(page, "Revoke").nth(2).click();
  await expect(page.getByText("stops at once")).toBeVisible();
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
  await expect(button(page, "Save")).toBeDisabled();
  await page.getByRole("switch", { name: "ARTA account" }).click();
  const back = page.getByLabel("Address 1 to come back to");
  await expect(back).toHaveValue("https://gestao.test/login/arta");
  await button(page, "Another address").click();
  await page
    .getByLabel("Address 2 to come back to")
    .fill("https://api.gestao.test/login/arta");
  await button(page, "Remove address 1").click();
  await expect(back).toHaveValue("https://api.gestao.test/login/arta");
  await button(page, "Save").click();
  await expect(page.getByText("Everything is saved")).toBeVisible();
  await expect(page.getByText("Ways to log in: Email and")).toBeVisible();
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
  await expect(page.getByText("Choose at least one way")).toBeVisible();
  await expect(button(page, "Save")).toBeDisabled();
  await button(page, "Undo").click();
  await page.getByLabel("Address", { exact: true }).fill("gestao.test");
  await button(page, "Save").click();
  await expect(page.getByText("Write only the site")).toBeVisible();
  await button(page, "Undo").click();
  await expect(page.getByText("Write only the site")).toHaveCount(0);
  expect(api.logins.url).toBe("https://gestao.test");
});

test("turns an app off only after asking", async ({ page, api }) => {
  await page.goto("/apps/gestao/logins");
  await button(page, "Turn off").click();
  await expect(page.getByText("nobody can log in until")).toBeVisible();
  expect(api.logins.is_active).toBe(true);
  await button(page, "Turn off").last().click();
  await expect(
    page.getByText("nobody can log in to this app").first()
  ).toBeVisible();
  await button(page, "Turn on").click();
  await expect(page.getByText("Stop the logins")).toBeVisible();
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
  await expect(page.getByRole("radio", { name: "Logins" })).toHaveCount(0);
  if (isMobile) await button(page, "Menu").click();
  await expect(page.getByRole("link", { name: "Logins" })).toBeVisible();
});

test("changes the rules of the credits", async ({ page, api }) => {
  await page.goto("/apps/gestao/credits");
  await expect(page.getByText("$0.01").first()).toBeVisible();
  await expect(button(page, "Save")).toBeDisabled();
  await page.getByLabel("Most in a day, everyone together").fill("1e5");
  await expect(page.getByText("Use only a whole number")).toBeVisible();
  await expect(button(page, "Save")).toBeDisabled();
  await page.getByLabel("Most in a day, everyone together").fill("200");
  await page.getByLabel("photo").fill("3");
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
  await page.getByRole("link", { name: /^7/ }).click();
  await expect(page.getByText("12 credits")).toBeVisible();
  // One of the free ones and one of the others
  await expect(page.getByText("-2")).toBeVisible();
  await button(page, "Give").click();
  await expect(page.getByText("62 credits")).toBeVisible();
  await page.getByLabel("Amount").fill("63");
  await button(page, "Take back").click();
  await expect(page.getByText("doesn't have that many")).toBeVisible();
  expect(api.credits).toBe(62);
  await button(page, "Back").click();
  await expect(page).toHaveURL(/\/apps\/gestao\/credits$/);
});

test("one service down doesn't stop the others", async ({ page, api }) => {
  api.unavailable = ["credits"];
  await page.goto("/apps/gestao/credits");
  await expect(page.getByText("can't be reached now")).toBeVisible();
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
      "/alerts",
    ]) {
      const inApp = path && !path.startsWith("/");
      await page.goto(inApp ? `/apps/gestao/${path}` : path);
      await expect(page.getByRole("heading")).toBeVisible();
      await page.waitForLoadState("networkidle");
      const outside = await page.evaluate(
        () =>
          [...document.querySelectorAll("#root *")].filter(
            (one) => one.getBoundingClientRect().right > innerWidth + 1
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
    name: "Email me about each new account",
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
    name: "Email me when an app reaches a limit",
  });
  await limits.click();
  await expect.poll(() => api.alerts).toEqual({ signups: true, limits: false });
  await expect(limits).not.toBeChecked();
  await expect(on).toBeChecked();
});

test("goes back when the emails can't be turned off", async ({ page, api }) => {
  await page.goto("/alerts");
  const on = page.getByRole("switch", {
    name: "Email me about each new account",
  });
  await expect(on).toBeChecked();
  api.broken = { status: 503, code: "ALERTS_NOT_SET" };
  await on.click();
  await expect(page.getByText("aren't available yet")).toBeVisible();
  await expect(on).toBeChecked();
});

test("chooses who can use an app, and how many", async ({ page, api }) => {
  await page.goto("/");
  await expect(page.getByText("12 accounts")).toBeVisible();
  await expect(page.getByText("3 people logged in")).toBeVisible();
  await page.goto("/apps/gestao/logins");
  await expect(page.getByRole("heading", { name: "Gestão" })).toBeVisible();
  const registers = page.getByRole("radiogroup", {
    name: "Who can create an account",
  });
  const invited = page.getByRole("textbox", { name: /Invited emails/ });
  await registers.getByRole("radio", { name: "Nobody" }).click();
  await expect(page.getByText("No new accounts. Who already")).toBeVisible();
  await registers.getByRole("radio", { name: "Invited" }).click();
  await expect(page.getByText("Add at least one email")).toBeVisible();
  await expect(button(page, "Save")).toBeDisabled();
  await invited.fill("Bia@Example.com; ana@example.com, wrong");
  await button(page, "Add 2").click();
  await expect(invited).toHaveValue("wrong");
  await invited.fill("caio@example.com");
  await button(page, "Add").click();
  await button(page, "Remove caio@example.com").click();
  await page.getByLabel("Maximum number of accounts").fill("50");
  await page.getByLabel("Maximum people at the same time").fill("0");
  await expect(page.getByText("Check the limits")).toBeVisible();
  await page.getByLabel("Maximum people at the same time").fill("5");
  await button(page, "Save").click();
  await expect(page.getByText("Everything is saved")).toBeVisible();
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
  await expect(page.getByText("keeps its own logins")).toBeVisible();
  await expect(page.getByLabel("Maximum people at the same time")).toHaveCount(
    0
  );
});

test("asks for the password again, and keeps what was being written", async ({
  page,
  api,
}) => {
  api.isOld = true;
  await page.goto("/apps/gestao/logins");
  await page.getByLabel("Name", { exact: true }).fill("Gestão nova");
  await button(page, "Save").click();
  await expect(
    page.getByText("Write your password again").first()
  ).toBeVisible();
  const asked = page.waitForRequest((one) => one.url().includes(":3000/login"));
  await button(page, "Go to ARTA").click();
  const address = new URL((await asked).url());
  expect(address.searchParams.get("return_to")).toBe("/apps/gestao/logins");
  expect(address.searchParams.get("again")).toBe("true");
  api.isOld = false;
  await page.goto("/apps/gestao/logins");
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue(
    "Gestão nova"
  );
  await button(page, "Save").click();
  await expect(page.getByText("Everything is saved")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Everything is saved")).toBeVisible();
});

test("an app being added is still there after the password", async ({
  page,
  api,
}) => {
  api.isOld = true;
  await page.goto("/");
  await button(page, "New app").click();
  await page.getByLabel("Id of the app").fill("loja");
  await page.getByLabel("Name", { exact: true }).fill("Loja");
  await page.getByLabel("Address", { exact: true }).fill("https://loja.test");
  await button(page, "Create app").click();
  await expect(button(page, "Go to ARTA")).toBeVisible();
  api.isOld = false;
  await page.goto("/");
  await expect(page.getByLabel("Id of the app")).toHaveValue("loja");
  await button(page, "Create app").click();
  await expect(page.getByText("logins_first")).toBeVisible();
  await button(page, "I saved it").click();
  await page.goto("/");
  await expect(button(page, "New app")).toBeVisible();
  await expect(page.getByLabel("Id of the app")).toHaveCount(0);
});
