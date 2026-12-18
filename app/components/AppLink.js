"use client";
import React, { useEffect, useState } from "react";
import { buildAppAttributionUrl, trackEvent } from "../lib/analytics";
import { PRODUCTION_WORKSPACE_URL, resolveWorkspaceBaseUrl } from "../lib/workspace-url";

/**
 * SSR-safe outbound link to the 0Machine Workspace (app.0machine.com in production,
 * NEXT_PUBLIC_WORKSPACE_URL or localhost:8085 in local dev) that preserves campaign UTMs
 * across subdomains and optionally fires conversion events without sending PII.
 */
export default function AppLink({
  baseUrl,
  queryParams,
  eventName,
  eventMeta,
  trackSignupStart = false,
  signupSource,
  onClick,
  children,
  ...rest
}) {
  const ssrFallback = baseUrl || process.env.NEXT_PUBLIC_WORKSPACE_URL || PRODUCTION_WORKSPACE_URL;
  const [href, setHref] = useState(ssrFallback);

  const getTargetBaseUrl = () => {
    if (baseUrl) return baseUrl;
    try {
      return resolveWorkspaceBaseUrl() || PRODUCTION_WORKSPACE_URL;
    } catch {
      return PRODUCTION_WORKSPACE_URL;
    }
  };

  useEffect(() => {
    setHref(buildAppAttributionUrl(getTargetBaseUrl(), queryParams));
  }, [baseUrl, queryParams]);

  const handleClick = (e) => {
    const resolvedUrl = buildAppAttributionUrl(getTargetBaseUrl(), queryParams);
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
