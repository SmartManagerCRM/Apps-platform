import type { PaymentAdapter } from "./types";
import { hostedLink } from "./hosted-link";

/** Add new provider adapters here. A provider row in the DB selects an adapter by `key`. */
const adapters: Record<string, PaymentAdapter> = { [hostedLink.key]: hostedLink };
export const getAdapter = (key: string) => adapters[key] ?? null;
export const adapterKeys = () => Object.keys(adapters);
