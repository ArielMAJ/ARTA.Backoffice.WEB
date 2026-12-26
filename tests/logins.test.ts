import {
  type Draft,
  comesBack,
  usualReturn,
  withMethod,
} from "../src/lib/logins";

const draft: Draft = {
  name: "Loja",
  url: "https://loja.test/",
  methods: ["password"],
  redirects: [],
  login_url: "",
};
const usual = "https://loja.test/login/arta";

test("the usual address doesn't depend on how the site was written", () => {
  for (const url of [
    "https://loja.test",
    "https://loja.test/",
    " https://loja.test//",
  ])
    expect(usualReturn(url)).toBe(usual);
});

test("turning the ARTA login on writes the usual address, only when there is none", () => {
  const on = withMethod(draft, "arta", true);
  expect(on).toEqual({
    ...draft,
    methods: ["password", "arta"],
    redirects: [usual],
    login_url: usual,
  });
  const own = { ...draft, redirects: ["com.loja:/login"], login_url: "x" };
  expect(withMethod(own, "arta", true)).toMatchObject({
    redirects: ["com.loja:/login"],
    login_url: "x",
  });
});

test("turning it off and on again forgets nothing", () => {
  const on = withMethod(draft, "arta", true);
  const off = withMethod(on, "arta", false);
  expect(off).toMatchObject({ methods: ["password"], redirects: [usual] });
  expect(withMethod(off, "arta", true)).toEqual(on);
  expect(withMethod(on, "arta", true).methods).toEqual(["password", "arta"]);
});

test("Google and Apple come back to an address too, but begin nowhere by themselves", () => {
  expect(comesBack(["password"])).toBe(false);
  for (const method of ["google", "apple"] as const) {
    const on = withMethod(draft, method, true);
    expect(comesBack(on.methods)).toBe(true);
    expect(on).toMatchObject({ redirects: [usual], login_url: "" });
  }
});
