"use client";
import React, { useEffect, useState } from "react";
import { buildAppAttributionUrl, trackEvent } from "../lib/analytics";

/**
 * SSR-safe outbound link to https://app.0machine.com that preserves campaign UTMs
 * across subdomains and optionally fires conversion events without sending PII.
 */
export default function AppLink({
  baseUrl = "https://app.0machine.com",
  queryParams,
  eventName,
  eventMeta,
  trackSignupStart = false,
  signupSource,
  onClick,
  children,
  ...rest
}) {
  const [href, setHref] = useState(baseUrl);

  useEffect(() => {
    setHref(buildAppAttributionUrl(baseUrl, queryParams));
  }, [baseUrl, queryParams]);

  const handleClick = (e) => {
    const resolvedUrl = buildAppAttributionUrl(baseUrl, queryParams);
    if (resolvedUrl !== href) {
      setHref(resolvedUrl);
      if (e.currentTarget && e.currentTarget.tagName === "A") {
        e.currentTarget.href = resolvedUrl;
      }
    }
    if (eventName) {
      trackEvent(eventName, eventMeta || {});
    }
    if (trackSignupStart) {
      trackEvent("signup_started", {
        source: signupSource || eventMeta?.source || eventName || "app_link",
      });
    }
    if (onClick) {
      onClick(e);
    }
  };

  return (
    <a href={href} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}
