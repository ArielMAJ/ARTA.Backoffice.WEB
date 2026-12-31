/** What comes from the API, and what changes it. */
import {
  type QueryKey,
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { type Request, call } from "./api";
import { accessOf } from "./access";
import { durationOf } from "./duration";
import type { Draft } from "./logins";
import type {
  AiQuality,
  Alerts,
  AllCreditRules,
  Apps,
  Company,
  Coupon,
  CouponIn,
  CreditRules,
  Feature,
  FeatureRules,
  Key,
  Limits,
  LoginChange,
  NewKeys,
  Offer,
  Owner,
  OwnerRow,
  OwnerRules,
  Person,
  PersonChange,
  PersonRow,
  SalesOverview,
  ServiceName,
  Subscriber,
  Trials,
  Totals,
  Usage,
  WholeCompany,
} from "./types";

const APPS: QueryKey = ["apps"];
const ALERTS: QueryKey = ["alerts"];
const loginsOf = (app: string): QueryKey => ["logins", app];
const creditsOf = (app: string): QueryKey => ["credits", app];
const billingOf = (app: string): QueryKey => ["billing", app];
const featuresOf = (app: string): QueryKey => ["features", app];
const PEOPLE: QueryKey = ["people"];
const ownOf = (app: string): QueryKey => ["own", app];
const at = (app: string, rest: string) => `/apps/${app}/${rest}`;
const ownerAt = (app: string, owner: string) =>
  at(app, `credits/owners/${encodeURIComponent(owner)}`);

export const useApps = () =>
  useQuery({
    queryKey: APPS,
    queryFn: async () => {
      const apps = await call<Apps>("/apps");
      // An older server doesn't know the logins
      return { ...apps, services: apps.services ?? ["credits", "flags"] };
    },
  });

export const useFeatures = (app: string) =>
  useQuery({
    queryKey: featuresOf(app),
    queryFn: () => call<Feature[]>(at(app, "flags")),
  });

export const useFeatureChanges = (app: string, key: string) =>
  useQuery({
    queryKey: [...featuresOf(app), key, "changes"],
    queryFn: () => call<Feature[]>(at(app, `flags/${key}/changes`)),
  });

export const useCreditRules = (app: string) =>
  useQuery({
    queryKey: [...creditsOf(app), "rules"],
    queryFn: () => call<AllCreditRules>(at(app, "credits/rules")),
  });

export const useUsage = (app: string, days: number) =>
  useQuery({
    queryKey: [...creditsOf(app), "usage", days],
    queryFn: () =>
      call<Usage>(at(app, "credits/usage"), { query: { days } }).then(
        (usage) => ({ ...usage, period: days })
      ),
    placeholderData: keepPreviousData,
  });

const PAGE = 50;

export const useOwners = (app: string, search: string) =>
  useInfiniteQuery({
    queryKey: [...creditsOf(app), "owners", search],
    queryFn: ({ pageParam: offset }) =>
      call<OwnerRow[]>(at(app, "credits/owners/search"), {
        body: { search, offset },
      }),
    initialPageParam: 0,
    getNextPageParam: (last, all) =>
      last.length === PAGE ? all.length * PAGE : undefined,
    placeholderData: keepPreviousData,
  });

export const useOwner = (app: string, owner: string) =>
  useQuery({
    queryKey: [...creditsOf(app), "owner", owner],
    queryFn: () => call<Owner>(ownerAt(app, owner)),
  });

/** Something that is sent, and what has to be asked again after it */
function useSend<Input, Output = void>(
  request: (input: Input) => [string, Request],
  ...stale: QueryKey[]
) {
  const client = useQueryClient();
  return useMutation<Output, Error, Input>({
    mutationFn: (input) => call<Output>(...request(input)),
    onSuccess: () =>
      Promise.all(
        stale.map((queryKey) => client.invalidateQueries({ queryKey }))
      ),
  });
}

export const useAlerts = () =>
  useQuery({ queryKey: ALERTS, queryFn: () => call<Alerts>("/alerts") });

export const useChangeAlerts = () =>
  useSend<Partial<Alerts>>(
    (body) => ["/alerts", { method: "PUT", body }],
    ALERTS
  );

export const useAddApp = () =>
  useSend<
    { id: string; services: ServiceName[]; name?: string; url?: string },
    NewKeys
  >((body) => ["/apps", { body }], APPS);

export const useAddKey = (app: string, service: ServiceName) =>
  useSend<void, Key & { key: string }>(
    () => [at(app, `${service}/keys`), { method: "POST" }],
    APPS,
    loginsOf(app)
  );

export const useRevokeKey = (app: string, service: ServiceName) =>
  useSend<Key["id"]>(
    (id) => [at(app, `${service}/keys/${id}/revoke`), { method: "POST" }],
    APPS,
    loginsOf(app)
  );

export const useLoginChanges = (app: string) =>
  useQuery({
    queryKey: loginsOf(app),
    queryFn: () => call<LoginChange[]>(at(app, "logins/changes")),
  });

export const useChangeLogins = (app: string) =>
  useSend<Draft>(
    ({ redirects, access, duration, ...rest }) => [
      at(app, "logins"),
      {
        method: "PUT",
        body: {
          ...rest,
          redirects: redirects.filter((one) => one.trim()),
          ...(access && { access: accessOf(access) }),
          ...(duration && { duration: durationOf(duration) }),
        },
      },
    ],
    APPS,
    loginsOf(app)
  );

export const useTurnLogins = (app: string) =>
  useSend<boolean>(
    (is_active) => [
      at(app, "logins/active"),
      { method: "PUT", body: { is_active } },
    ],
    APPS,
    loginsOf(app)
  );

export const useChangeFeature = (app: string) =>
  useSend<{ key: string; rules: FeatureRules }>(
    ({ key, rules }) => [
      at(app, `flags/${key}`),
      { method: "PUT", body: rules },
    ],
    featuresOf(app),
    APPS
  );

export const useDeleteFeature = (app: string) =>
  useSend<string>(
    (key) => [at(app, `flags/${key}`), { method: "DELETE" }],
    featuresOf(app),
    APPS
  );

export const useChangeRules = (app: string) =>
  useSend<CreditRules>(
    (body) => [at(app, "credits/rules"), { method: "PUT", body }],
    creditsOf(app)
  );

export const useGive = (app: string, owner: string) =>
  useSend<number>(
    (amount) => [`${ownerAt(app, owner)}/gifts`, { body: { amount } }],
    creditsOf(app)
  );

export const useChangeOwner = (app: string, owner: string) =>
  useSend<OwnerRules>(
    (body) => [`${ownerAt(app, owner)}/rules`, { method: "PUT", body }],
    creditsOf(app)
  );

export const useOffer = (app: string) =>
  useQuery({
    queryKey: [...billingOf(app), "offer"],
    queryFn: () => call<Offer>(at(app, "billing/offer")),
  });

export const useChangeOffer = (app: string) =>
  useSend<Omit<Offer, "is_ready">, Offer>(
    (body) => [at(app, "billing/offer"), { method: "PUT", body }],
    billingOf(app)
  );

export const useSales = (app: string) =>
  useQuery({
    queryKey: [...billingOf(app), "overview"],
    queryFn: () => call<SalesOverview>(at(app, "billing/overview")),
  });

export const useTrials = (app: string) =>
  useQuery({
    queryKey: [...billingOf(app), "trials"],
    queryFn: () => call<Trials>(at(app, "billing/trials")),
  });

export const useSubscribers = (app: string, search: string) =>
  useInfiniteQuery({
    queryKey: [...billingOf(app), "subscribers", search],
    queryFn: ({ pageParam: offset }) =>
      call<Subscriber[]>(at(app, "billing/subscribers"), {
        query: { search, offset },
      }),
    initialPageParam: 0,
    getNextPageParam: (last, all) =>
      last.length === PAGE ? all.length * PAGE : undefined,
    placeholderData: keepPreviousData,
  });

export const useCoupons = (app: string) =>
  useQuery({
    queryKey: [...billingOf(app), "coupons"],
    queryFn: () => call<Coupon[]>(at(app, "billing/coupons")),
  });

export const useAddCoupon = (app: string) =>
  useSend<CouponIn, Coupon>(
    (body) => [at(app, "billing/coupons"), { body }],
    billingOf(app)
  );

export const useEndCoupon = (app: string) =>
  useSend<string>(
    (id) => [at(app, `billing/coupons/${id}/disable`), { method: "POST" }],
    billingOf(app)
  );

// The accounts of the apps, and opening an app as one of them

export const usePeople = (app: string, search: string) =>
  useInfiniteQuery({
    queryKey: [...PEOPLE, "search", app, search],
    queryFn: ({ pageParam: offset }) =>
      call<PersonRow[]>("/people/search", { body: { app, search, offset } }),
    initialPageParam: 0,
    getNextPageParam: (last, all) =>
      last.length === PAGE ? all.length * PAGE : undefined,
    placeholderData: keepPreviousData,
  });

type Who = Pick<Person, "app" | "id">;
const personAt = ({ app, id }: Who, rest = "") => `/people/${app}/${id}${rest}`;

export const usePerson = (app: string, id: string) =>
  useQuery({
    queryKey: [...PEOPLE, app, id],
    queryFn: () => call<Person>(`/people/${app}/${id}`),
  });

export const useChangePerson = (who: Who) =>
  useSend<PersonChange>(
    (body) => [personAt(who), { method: "PUT", body }],
    PEOPLE,
    loginsOf(who.app)
  );

export const useBlockPerson = (who: Who) =>
  useSend<boolean>(
    (is_blocked) => [
      personAt(who, "/blocked"),
      { method: "PUT", body: { is_blocked } },
    ],
    PEOPLE,
    loginsOf(who.app)
  );

export const useEndLogins = (who: Who) =>
  useSend<void>(
    () => [personAt(who, "/end"), { method: "POST" }],
    PEOPLE,
    loginsOf(who.app)
  );

export const useSendPasswordLink = (who: Who) =>
  useSend<void>(
    () => [personAt(who, "/password-link"), { method: "POST" }],
    loginsOf(who.app)
  );

export const useVisit = (who: Who) =>
  useSend<
    { reason: string; can_change: boolean },
    { code: string; url: string }
  >((body) => [personAt(who, "/visits"), { body }], PEOPLE);

export const useAllowVisits = (app: string) =>
  useSend<boolean>(
    (allows_visits) => [
      at(app, "logins/visits"),
      { method: "PUT", body: { allows_visits } },
    ],
    APPS,
    PEOPLE,
    loginsOf(app)
  );

// What only one app has, and the app itself answers

const useOwn = <T>(app: string, rest: string) =>
  useQuery({
    queryKey: [...ownOf(app), rest],
    queryFn: () => call<T>(at(app, rest)),
  });

export const useTotals = (app: string) =>
  useOwn<Totals>(app, "companies/totals");
export const useCompany = (app: string, id: string) =>
  useOwn<WholeCompany>(app, `companies/${id}`);
export const useAiQuality = (app: string) => useOwn<AiQuality>(app, "ai");
export const useLimits = (app: string) => useOwn<Limits>(app, "limits");

export const useCompanies = (app: string, search: string) =>
  useInfiniteQuery({
    queryKey: [...ownOf(app), "companies", search],
    queryFn: ({ pageParam: offset }) =>
      call<Company[]>(at(app, "companies"), { query: { search, offset } }),
    initialPageParam: 0,
    getNextPageParam: (last, all) =>
      last.length === PAGE ? all.length * PAGE : undefined,
    placeholderData: keepPreviousData,
  });

export const useSuspend = (app: string, id: string) =>
  useSend<boolean>(
    (suspended) => [
      at(app, `companies/${id}`),
      { method: "PUT", body: { suspended } },
    ],
    ownOf(app),
    PEOPLE
  );

export const useChangeLimits = (app: string) =>
  useSend<Limits>(
    (body) => [at(app, "limits"), { method: "PUT", body }],
    ownOf(app)
  );
