import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "../../../lib/payment-vault";
import { extractBearerToken } from "../../../lib/checkout-security";
import {
  hasPaidVaultEntitlement,
  isVerifiedVaultAdmin,
} from "../../../lib/design-access";
import {
  buildSnapCutDxf,
  buildSnapCutSvg,
  packSnapCutSheets,
  validateExportPayload,
} from "../../../tools/snapcut-3d/lib/SnapCutExporter";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const responseHeaders = {
  "Cache-Control": "no-store",
};

export async function POST(req) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return NextResponse.json(
        {
          error: "Please sign in with an active Starter or Workshop Pro account to export full 1:1 cut files.",
          code: "AUTH_REQUIRED",
          upgradeRequired: true,
        },
        { status: 401, headers: responseHeaders }
      );
    }

    const supabaseAdmin = getSupabaseAdminClient();
    const { data: authData, error: authErr } = await supabaseAdmin.auth.getUser(token);
    if (authErr || !authData?.user) {
      return NextResponse.json(
        {
          error: "Your session expired. Please sign in again to export laser-ready files.",
          code: "AUTH_REQUIRED",
          upgradeRequired: true,
        },
        { status: 401, headers: responseHeaders }
      );
    }

    const user = authData.user;
    const { data: userSettings } = await supabaseAdmin
      .from("user_settings")
      .select("plan, subscription_status, current_period_end")
      .eq("user_id", user.id)
      .maybeSingle();

    const allowed =
      isVerifiedVaultAdmin(user) || hasPaidVaultEntitlement(userSettings);

    if (!allowed) {
      return NextResponse.json(
        {
          error:
            "Upgrade to 0Machine Starter or Workshop Pro to export full 1:1 laser-ready SVG & DXF cut files.",
          code: "UPGRADE_REQUIRED",
          upgradeRequired: true,
        },
        { status: 403, headers: responseHeaders }
      );
    }

    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400, headers: responseHeaders }
      );
    }

    const validated = validateExportPayload(body);
    if (!validated.ok) {
      return NextResponse.json(
        { error: validated.error },
        { status: 400, headers: responseHeaders }
      );
    }

    const packed = packSnapCutSheets(validated.items, validated.settings);
    const isSvg = validated.format === "svg";
    const content = isSvg
      ? buildSnapCutSvg(packed, {
          includeLabels: validated.settings.includeLabels,
          watermarkText: null,
        })
      : buildSnapCutDxf(packed, {
          includeLabels: validated.settings.includeLabels,
        });

    const filename = `${validated.projectName}-${validated.settings.thickness}mm.${validated.format}`;
    const mimeType = isSvg ? "image/svg+xml;charset=utf-8" : "application/dxf;charset=utf-8";

    return NextResponse.json(
      {
        ok: true,
        filename,
        mimeType,
        content,
        stats: packed.stats,
      },
      { headers: responseHeaders }
    );
  } catch (err) {
    console.error("[snapcut-export] Error:", err?.message || err);
    return NextResponse.json(
      { error: "Failed to generate cut file. Please try again." },
      { status: 500, headers: responseHeaders }
    );
  }
}
