"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import Script from "next/script";

export default function PixelScripts() {
  const pathname = usePathname();
  const isImmediateConversionRoute = pathname === "/success";
  const [ready, setReady] = useState(isImmediateConversionRoute);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Immediately load pixels on /success or any post-checkout callback URL so Purchase beacons never miss redirect
    if (
      pathname === "/success" ||
      window.location.search.includes("session_id=") ||
      window.location.search.includes("ai_recharge=success")
    ) {
      setReady(true);
      return;
    }

    if (ready) return;

    let fired = false;
    const trigger = () => {
      if (fired) return;
      fired = true;
      cleanup();
      setReady(true);
    };

    const cleanup = () => {
      ["scroll", "touchstart", "mousemove", "click", "keydown"].forEach((evt) => {
        window.removeEventListener(evt, trigger);
      });
      clearTimeout(timer);
    };

    ["scroll", "touchstart", "mousemove", "click", "keydown"].forEach((evt) => {
      window.addEventListener(evt, trigger, { passive: true, once: true });
    });

    const timer = setTimeout(trigger, 5000);

    return cleanup;
  }, [pathname, ready]);

  if (!ready) return null;

  const GA_ID = process.env.NEXT_PUBLIC_GA_TRACKING_ID || "G-8V921YKC8S";
  const GOOGLE_ADS_ID = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID || "";
  const META_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || "517991158551582";
  const TIKTOK_ID = process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID;
  const PINTEREST_ID = process.env.NEXT_PUBLIC_PINTEREST_TAG_ID;
  const SNAP_ID = process.env.NEXT_PUBLIC_SNAPCHAT_PIXEL_ID;

  const scriptStrategy = isImmediateConversionRoute ? "afterInteractive" : "lazyOnload";

  return (
    <>
      {/* Google Analytics 4 + Optional Google Ads Tag */}
      {GA_ID && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
            strategy={scriptStrategy}
          />
          <Script id="ga4-init" strategy={scriptStrategy}>
            {`
              window.dataLayer = window.dataLayer || [];
              window.gtag = window.gtag || function(){window.dataLayer.push(arguments);};
              window.gtag('js', new Date());
              window.gtag('config', '${GA_ID}', { page_path: window.location.pathname });
              ${GOOGLE_ADS_ID ? `window.gtag('config', '${GOOGLE_ADS_ID}');` : ""}
            `}
          </Script>
        </>
      )}

      {/* Meta Pixel */}
      {META_ID && (
        <Script id="meta-pixel-init" strategy={scriptStrategy}>
          {`
            !function(f,b,e,v,n,t,s)
            {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
            n.callMethod.apply(n,arguments):n.queue.push(arguments)};
            if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
            n.queue=[];t=b.createElement(e);t.async=!0;
            t.src=v;s=b.getElementsByTagName(e)[0];
            s.parentNode.insertBefore(t,s)}(window, document,'script',
            'https://connect.facebook.net/en_US/fbevents.js');
            fbq('init', '${META_ID}');
            fbq('track', 'PageView');
          `}
        </Script>
      )}

      {/* Pinterest Tag */}
      {PINTEREST_ID && (
        <Script id="pinterest-tag-init" strategy={scriptStrategy}>
          {`
            !function(e){if(!window.pintrk){window.pintrk=function(){window.pintrk.queue.push(Array.prototype.slice.call(arguments))};
            var n=window.pintrk;n.queue=[],n.version="3.0";
            var t=document.createElement("script");t.async=!0,t.src=e;
            var r=document.getElementsByTagName("script")[0];r.parentNode.insertBefore(t,r)}}
            ("https://s.pinimg.com/ct/core.js");
            pintrk('load', '${PINTEREST_ID}');
            pintrk('page');
          `}
        </Script>
      )}

      {/* TikTok Pixel */}
      {TIKTOK_ID && (
        <Script id="tiktok-pixel-init" strategy={scriptStrategy}>
          {`
            !function (w, d, t) {
              w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e},ttq.load=function(e,n){var i="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=i,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};var o=document.createElement("script");o.type="text/javascript",o.async=!0,o.src=i+"?sdkid="+e+"&lib="+t;var a=document.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};
              ttq.load('${TIKTOK_ID}');
              ttq.page();
            }(window, document, 'ttq');
          `}
        </Script>
      )}

      {/* Snapchat Pixel */}
      {SNAP_ID && (
        <Script id="snapchat-pixel-init" strategy={scriptStrategy}>
          {`
            (function(e,t,n){if(e.snaptr)return;var a=e.snaptr=function()
            {a.handleRequest?a.handleRequest.apply(a,arguments):a.queue.push(arguments)};
            a.queue=[];var s='script';r=t.createElement(s);r.async=!0;
            r.src=n;var u=t.getElementsByTagName(s)[0];
            u.parentNode.insertBefore(r,u);})(window,document,
            'https://sc-static.net/scevent.min.js');
            snaptr('init', '${SNAP_ID}');
            snaptr('track', 'PAGE_VIEW');
          `}
        </Script>
      )}
    </>
  );
}
