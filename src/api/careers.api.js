import client from "./client";

// The careers portal's public catalogue (departments → roles, education levels, the fee) —
// the same list the application form offers, so the admin filters never drift from it.
export const careersApi = {
  positions: () => client.get("/careers/positions").then((r) => r.data.data),
};
