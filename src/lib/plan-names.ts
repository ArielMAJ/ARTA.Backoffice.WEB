import { useTranslation } from "react-i18next";
import { useOffer } from "./data";

/** The plans have ids, and their names are in what the app sells. */
export function usePlanNames(app: string): (id: string | null) => string {
  const { t } = useTranslation();
  const plans = useOffer(app).data?.plans;
  return (id) =>
    id
      ? (plans?.find((plan) => plan.id === id)?.name ?? id)
      : t("companies.noPlan");
}
