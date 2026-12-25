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
import type {
  AllCreditRules,
  Apps,
  CreditRules,
  Feature,
  FeatureRules,
  Key,
  NewKeys,
  Owner,
  OwnerRow,
  OwnerRules,
  ServiceName,
  Usage,
} from "./types";

const APPS: QueryKey = ["apps"];
const creditsOf = (app: string): QueryKey => ["credits", app];
const featuresOf = (app: string): QueryKey => ["features", app];
const at = (app: string, rest: string) => `/apps/${app}/${rest}`;
const ownerAt = (app: string, owner: string) =>
  at(app, `credits/owners/${encodeURIComponent(owner)}`);

export const useApps = () =>
  useQuery({ queryKey: APPS, queryFn: () => call<Apps>("/apps") });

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
      call<OwnerRow[]>(at(app, "credits/owners"), {
        query: { search, offset },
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

export const useAddApp = () =>
  useSend<{ id: string; services: ServiceName[] }, NewKeys>(
    (body) => ["/apps", { body }],
    APPS
  );

export const useAddKey = (app: string, service: ServiceName) =>
  useSend<void, Key & { key: string }>(
    () => [at(app, `${service}/keys`), { method: "POST" }],
    APPS
  );

export const useRevokeKey = (app: string, service: ServiceName) =>
  useSend<number>(
    (id) => [at(app, `${service}/keys/${id}/revoke`), { method: "POST" }],
    APPS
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
