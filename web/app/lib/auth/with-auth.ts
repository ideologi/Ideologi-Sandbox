import "server-only";

import { NextResponse } from "next/server";
import { requireUser, type SessionUser } from "./session";
import { authorize } from "./authorize";
import type { Action, Subject } from "./policy";
import { UnauthorizedError, ForbiddenError } from "./errors";

type Ctx = { user: SessionUser };
type SubjectResolver<A extends unknown[]> = (ctx: Ctx, args: A) => Subject | Promise<Subject>;

// Wraps a Server Action: resolve caller, authorize, run handler. Subject may be
// static, or a resolver that loads the resource first for ownership checks.
export function withAction<A extends unknown[], R>(
  action: Action,
  subject: Subject | SubjectResolver<A>,
  handler: (ctx: Ctx, ...args: A) => Promise<R>
) {
  return async (...args: A): Promise<R> => {
    const user = await requireUser();
    const resolved =
      typeof subject === "function" ? await subject({ user }, args) : subject;
    authorize(user, action, resolved);
    return handler({ user }, ...args);
  };
}

// Wraps a Route Handler so thrown auth errors become 401/403 responses.
export function withRoute<A extends unknown[]>(
  handler: (...args: A) => Promise<Response>
) {
  return async (...args: A): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        return NextResponse.json({ success: false, error: error.message }, { status: 401 });
      }
      if (error instanceof ForbiddenError) {
        return NextResponse.json({ success: false, error: error.message }, { status: 403 });
      }
      throw error;
    }
  };
}
