"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { withReturnUrl } from "@/lib/returnUrl";

interface AuthSwitchLinkProps {
  to: "/login" | "/signup";
  children: React.ReactNode;
}

const LINK_CLASS = "font-semibold text-[var(--accent)] hover:underline";

function LinkWithReturnUrl({ to, children }: AuthSwitchLinkProps) {
  const returnUrl = useSearchParams().get("returnUrl");
  return (
    <Link href={withReturnUrl(to, returnUrl)} className={LINK_CLASS}>
      {children}
    </Link>
  );
}

/** Switches between Sign In and Sign Up without losing where the visitor came from. */
export function AuthSwitchLink(props: AuthSwitchLinkProps) {
  return (
    <Suspense
      fallback={
        <Link href={props.to} className={LINK_CLASS}>
          {props.children}
        </Link>
      }
    >
      <LinkWithReturnUrl {...props} />
    </Suspense>
  );
}
