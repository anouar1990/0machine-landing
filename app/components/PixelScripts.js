"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Script from "next/script";
import {
  COOKIE_CONSENT_EVENT,
  applyConsentToTrackers,
  readCookieConsent,
} from "../lib/cookie-consent";

export default function PixelScripts() {
  const pathname = usePathname() || "";
  const isAdminRoute = pathname.startsWith("/admin");
  const isImmediateConversionRoute = pathname === "/success";
  const [consent, setConsent] = useState(null);

  useEffect(() => {
    const syncInitial = () => {
      const initial = readCookieConsent();
      setConsent(initial);
      if (initial) {
        applyConsentToTrackers(initial);
      }
    };
    const timer = window.setTimeout(syncInitial, 0);
    const onChange = (event) => {
      const next = event?.detail || readCookieConsent();
      setConsent(next);
      if (next) {
        applyConsentToTrackers(next);
      }
    };
    window.addEventListener(COOKIE_CONSENT_EVENT, onChange);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(COOKIE_CONSENT_EVENT, onChange);
    };
  }, []);

  if (isAdminRoute) return null;

  const allowAnalytics = Boolean(consent?.analytics);
  const allowMarketing = Boolean(consent?.marketing);

  const GA_ID = process.env.NEXT_PUBLIC_GA_TRACKING_ID || "G-8V921YKC8S";
  const GOOGLE_ADS_ID = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID || "";
  const META_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || "1429957431108439";
  const TIKTOK_ID = process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID;
  const PINTEREST_ID = process.env.NEXT_PUBLIC_PINTEREST_TAG_ID;
  const SNAP_ID = process.env.NEXT_PUBLIC_SNAPCHAT_PIXEL_ID;

  const optionalScriptStrategy = isImmediateConversionRoute ? "afterInteractive" : "lazyOnload";

  return (
    <>
      {/* Google Consent Mode v2 default (denied until user opts in under GDPR) */}
      <Script id="google-consent-default" strategy="beforeInteractive">
        {`
          (function(w){
            w.dataLayer = w.dataLayer || [];
            w.gtag = w.gtag || function(){w.dataLayer.push(arguments);};
            if (!w.__0machineConsentDefaultSet) {
              w.__0machineConsentDefaultSet = true;
              w.gtag('consent', 'default', {
                ad_storage: 'denied',
                ad_user_data: 'denied',
                ad_personalization: 'denied',
                analytics_storage: 'denied',
                wait_for_update: 500
              });
            }
          })(window);
        `}
      </Script>

      {/* Google Analytics 4 + Optional Google Ads Tag (consent-gated) */}
      {allowAnalytics && GA_ID && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
            strategy="afterInteractive"
          />
          <Script id="ga4-init" strategy="afterInteractive">
            {`
              (function(w){
                var h = w.location && w.location.hostname || '';
                if (h === 'localhost' || h === '127.0.0.1' || h === '[::1]') return;
                w.dataLayer = w.dataLayer || [];
                w.gtag = w.gtag || function(){w.dataLayer.push(arguments);};
                w.gtag('consent', 'update', { analytics_storage: 'granted' });
                w.gtag('js', new Date());
                w.gtag('config', '${GA_ID}', { send_page_view: false });
                ${GOOGLE_ADS_ID && allowMarketing ? `w.gtag('config', '${GOOGLE_ADS_ID}');` : ""}
              })(window);
            `}
          </Script>
        </>
      )}

      {/* Meta Pixel (consent-gated) */}
      {allowMarketing && META_ID && (
        <Script id="meta-pixel-init" strategy="afterInteractive">
          {`
            (function(f,b,e,v,n,t,s){
              var h = f.location && f.location.hostname || '';
              if (h === 'localhost' || h === '127.0.0.1' || h === '[::1]') return;
              if(!f.fbq){
                n=f.fbq=function(){n.callMethod?
                n.callMethod.apply(n,arguments):n.queue.push(arguments)};
                if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
                n.queue=[];
              }
              if(!b.querySelector('script[src*="connect.facebook.net/en_US/fbevents.js"]')){
                t=b.createElement(e);t.async=!0;t.src=v;
                s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s);
              }
              f.fbq('consent','grant');
              if(!f.__0machineMetaPixelInited){
                f.__0machineMetaPixelInited=true;
                f.fbq('init','${META_ID}');
              }
              var curPath=f.location.pathname+(f.location.search||'');
              if(f.__0machineLastFbPageView!==curPath){
                f.__0machineLastFbPageView=curPath;
                f.fbq('track','PageView');
              }
            })(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
          `}
        </Script>
      )}

      {/* Pinterest Tag (consent-gated) */}
      {allowMarketing && PINTEREST_ID && (
        <Script id="pinterest-tag-init" strategy={optionalScriptStrategy}>
          {`
            (function(w){
              var h = w.location && w.location.hostname || '';
              if (h === 'localhost' || h === '127.0.0.1' || h === '[::1]') return;
              !function(e){if(!w.pintrk){w.pintrk=function(){w.pintrk.queue.push(Array.prototype.slice.call(arguments))};
              var n=w.pintrk;n.queue=[],n.version="3.0";
              var t=document.createElement("script");t.async=!0,t.src=e;
              var r=document.getElementsByTagName("script")[0];r.parentNode.insertBefore(t,r)}}
              ("https://s.pinimg.com/ct/core.js");
              w.pintrk('load', '${PINTEREST_ID}');
              w.pintrk('page');
            })(window);
          `}
        </Script>
      )}

      {/* TikTok Pixel (consent-gated) */}
      {allowMarketing && TIKTOK_ID && (
        <Script id="tiktok-pixel-init" strategy={optionalScriptStrategy}>
          {`
            (function(w,d,t){
              var h = w.location && w.location.hostname || '';
              if (h === 'localhost' || h === '127.0.0.1' || h === '[::1]') return;
              w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e},ttq.load=function(e,n){var i="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=i,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};var o=d.createElement("script");o.type="text/javascript",o.async=!0,o.src=i+"?sdkid="+e+"&lib="+t;var a=d.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};
              ttq.enableCookie();
              ttq.load('${TIKTOK_ID}');
              ttq.page();
            })(window, document, 'ttq');
          `}
        </Script>
      )}

      {/* Snapchat Pixel (consent-gated) */}
      {allowMarketing && SNAP_ID && (
        <Script id="snapchat-pixel-init" strategy={optionalScriptStrategy}>
          {`
            (function(e,t,n){
              var h = e.location && e.location.hostname || '';
              if (h === 'localhost' || h === '127.0.0.1' || h === '[::1]') return;
              if(e.snaptr)return;var a=e.snaptr=function()
              {a.handleRequest?a.handleRequest.apply(a,arguments):a.queue.push(arguments)};
              a.queue=[];var s='script';r=t.createElement(s);r.async=!0;
              r.src=n;var u=t.getElementsByTagName(s)[0];
              u.parentNode.insertBefore(r,u);
              e.snaptr('init', '${SNAP_ID}');
              e.snaptr('track', 'PAGE_VIEW');
            })(window,document,'https://sc-static.net/scevent.min.js');
          `}
        </Script>
      )}
    </>
  );
}
