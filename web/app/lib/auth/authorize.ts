import { can, type Action, type PolicyUser, type Subject } from "./policy";
import { ForbiddenError } from "./errors";

export function authorize(user: PolicyUser, action: Action, subject: Subject): void {
  if (!can(user, action, subject)) {
    throw new ForbiddenError();
  }
}
