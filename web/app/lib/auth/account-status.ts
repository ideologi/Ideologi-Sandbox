import { ForbiddenError } from "./errors";

type AccountStatusFields = {
  status?: string | null;
  isActive?: boolean | null;
  isBanned?: boolean | null;
};

// Blocks banned or inactive accounts. Shared by the DAL and the admin validators.
export function assertAccountUsable(user: AccountStatusFields): void {
  if (user.isBanned === true || user.status === "banned") {
    throw new ForbiddenError("Account is banned");
  }
  if (user.isActive === false || user.status === "inactive") {
    throw new ForbiddenError("Account is inactive");
  }
}
