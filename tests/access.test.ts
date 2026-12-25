import { type AccessDraft, emailsIn, problemOf } from "../src/lib/access";

const access: AccessDraft = {
  who_registers: "everyone",
  who_enters: "everyone",
  emails: [],
  max_accounts: "",
  max_online: "",
};

test("reads emails however they were pasted, once each", () => {
  expect(
    emailsIn("Ana@Example.com, bia@example.com;\nana@example.com caio@")
  ).toEqual({
    right: ["ana@example.com", "bia@example.com"],
    wrong: ["caio@"],
  });
  expect(emailsIn("Ana Lima <ana@example.com>, Bia <bia@example.com>")).toEqual(
    { right: ["ana@example.com", "bia@example.com"], wrong: [] }
  );
});

test("a list needs someone in it, and only when it is used", () => {
  expect(problemOf(access)).toBeNull();
  expect(problemOf({ ...access, who_registers: "nobody" })).toBeNull();
  const list = { ...access, who_enters: "list" as const };
  expect(problemOf(list)).toBe("access.nobodyInvited");
  expect(problemOf({ ...list, emails: ["ana@example.com"] })).toBeNull();
});

test("a limit is a whole number, and somebody has to fit", () => {
  for (const wrong of ["-1", "1.5", "many"])
    expect(problemOf({ ...access, max_accounts: wrong })).toBe(
      "access.wrongLimit"
    );
  expect(problemOf({ ...access, max_online: "0" })).toBe("access.wrongLimit");
  expect(
    problemOf({ ...access, max_accounts: "0", max_online: "1" })
  ).toBeNull();
});
