import i18n from "../src/i18n";
import { meterDraft, meteredPrice, money, readMeter } from "../src/lib/metered";
import { showCnpj } from "../src/lib/numbers";
import { doorOf, firstName, minutesOf } from "../src/lib/people";
import { limitsOf, problemsOf, writtenOf } from "../src/lib/uploads";
import { parentOf } from "../src/lib/way-back";

jest.mock("expo-router", () => ({}));

const METERED = {
  ...{ currency: "BRL", rate: 5.4321, times: 3 },
  ...{ minimum: 1, step: 5, most: 200 },
};
const LIMITS = {
  ...{ short_audio: 15, longest_audio: 60 },
  ...{ photo_mb: 0.5, files: 4, mcp_daily: 2000 },
};

it("sends the code after the #, which no server receives", () => {
  const door = new URL(doorOf("https://gestao.test/", "a&b=c"));
  expect([door.origin, door.pathname, door.search]).toEqual([
    "https://gestao.test",
    "/visit",
    "",
  ]);
  expect(new URLSearchParams(door.hash.slice(1)).get("code")).toBe("a&b=c");
});

it("knows how to call someone, and how long they were there", () => {
  expect([" Maria Souza", "Ana", ""].map(firstName)).toEqual([
    "Maria",
    "Ana",
    "",
  ]);
  const from = "2026-12-27T17:20:00Z";
  expect(minutesOf(from, "2026-12-27T17:26:10Z")).toBe(6);
  expect(minutesOf(from, "2026-12-27T17:20:05Z")).toBe(1);
});

it("writes a CNPJ, also with letters", () => {
  expect(showCnpj("12345678000190")).toBe("12.345.678/0001-90");
  expect(showCnpj("12ABC34501DE35")).toBe("12.ABC.345/01DE-35");
});

it("goes back to the list", () => {
  expect(
    ["/people/gestao/41", "/apps/gestao/companies/c1", "/people"].map(parentOf)
  ).toEqual(["/people", "/apps/gestao/companies", "/"]);
});

describe("The price by consumption", () => {
  it("is the same after being written and read", () => {
    expect(readMeter(meterDraft(METERED), "BRL")).toEqual(METERED);
  });

  it("refuses what can't be charged", () => {
    const draft = meterDraft(METERED);
    for (const wrong of [
      { rate: "0" },
      { rate: "" },
      { times: "0,5" },
      { times: "1001" },
      { step: "0" },
      { most: "-1" },
      { minimum: "1e3" },
    ]) {
      expect(readMeter({ ...draft, ...wrong }, "BRL")).toBeNull();
    }
  });

  it("goes up to the next step, and never over the most", async () => {
    expect(meteredPrice(METERED, 0.01)).toBe(20);
    expect(meteredPrice(METERED, 100)).toBe(200);
    await i18n.changeLanguage("en");
    expect(money(1400, "BRL")).toBe("R$14.00");
  });
});

describe("The limits of what is sent", () => {
  it("are the same after being written, also with a comma", () => {
    const written = writtenOf(LIMITS);
    expect(limitsOf({ ...written, photo_mb: "0,5" })).toEqual(LIMITS);
    expect(problemsOf(written)).toEqual({});
  });

  it("say what is wrong with each one", () => {
    const written = { ...writtenOf(LIMITS), files: "2.5", mcp_daily: "" };
    expect(problemsOf(written)).toEqual({
      files: { least: 1, most: 4 },
      mcp_daily: { least: 10, most: 100_000 },
    });
    const longer = { ...writtenOf(LIMITS), short_audio: "61" };
    expect(problemsOf(longer)).toEqual({ short_audio: "shortIsLonger" });
  });
});
