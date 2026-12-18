import { NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '../../lib/payment-vault';
import { extractBearerToken } from '../../lib/checkout-security';
import {
  canAccessDesignDownload,
  isValidUuid,
  isVerifiedVaultAdmin,
  parseDesignFileTargets,
} from '../../lib/design-access';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

const responseHeaders = {
  ...corsHeaders,
  'Cache-Control': 'no-store',
};

export async function OPTIONS() {
  return NextResponse.json({}, { headers: responseHeaders });
}

export async function POST(req) {
  try {
    const supabaseAdmin = getSupabaseAdminClient();
    const token = extractBearerToken(req);

    if (!token) {
      return NextResponse.json(
        { error: 'Unauthorized: Missing authentication token.' },
        { status: 401, headers: responseHeaders }
      );
    }

    const { data: authData, error: authErr } = await supabaseAdmin.auth.getUser(token);
    if (authErr || !authData?.user) {
      return NextResponse.json(
        { error: 'Unauthorized: Invalid or expired authentication token.' },
        { status: 401, headers: responseHeaders }
      );
    }

    const user = authData.user;
    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: 'Invalid JSON request body.' },
        { status: 400, headers: responseHeaders }
      );
    }

    const designId = typeof body?.designId === 'string' ? body.designId.trim() : '';
    const inspectOnly = body?.inspectOnly === true;
    const recordOnly = body?.recordOnly === true;

    if (!isValidUuid(designId)) {
      return NextResponse.json(
        { error: 'A valid designId is required.' },
        { status: 400, headers: responseHeaders }
      );
    }

    if (inspectOnly && !isVerifiedVaultAdmin(user)) {
      return NextResponse.json(
        { error: 'Forbidden: Admin access required for raw asset inspection.' },
        { status: 403, headers: responseHeaders }
      );
    }

    const [{ data: design, error: designErr }, { data: userSettings }] = await Promise.all([
      supabaseAdmin
        .from('designs')
        .select('*')
        .eq('id', designId)
        .maybeSingle(),
      supabaseAdmin
        .from('user_settings')
        .select('plan, subscription_status, current_period_end')
        .eq('user_id', user.id)
        .maybeSingle(),
    ]);

    if (designErr || !design) {
      return NextResponse.json(
        { error: 'Design asset not found.' },
        { status: 404, headers: responseHeaders }
      );
    }

    const access = canAccessDesignDownload({
      design,
      userSettings,
      user,
    });

    if (!access.allowed) {
      return NextResponse.json(
        {
          error: 'Upgrade to Starter or Workshop Pro to download premium Design Vault vectors.',
          code: 'UPGRADE_REQUIRED',
          upgradeRequired: true,
        },
        { status: 403, headers: responseHeaders }
      );
    }

    if (inspectOnly) {
      return NextResponse.json(
        {
          ok: true,
          designId: design.id,
          rawFileUrl: design.file_url,
          links: [],
        },
        { headers: responseHeaders }
      );
    }

    if (recordOnly) {
      try {
        await Promise.all([
          supabaseAdmin.from('user_downloads').insert({
            user_id: user.id,
            design_id: design.id,
          }),
          supabaseAdmin.rpc('increment_download_count', { target_design_id: design.id }),
        ]);
      } catch (logErr) {
        console.warn('[design-download] Download audit warning:', logErr?.message);
      }
      return NextResponse.json(
        {
          ok: true,
          designId: design.id,
          downloadLogged: true,
        },
        { headers: responseHeaders }
      );
    }

    const parsedTargets = parseDesignFileTargets(design.file_url);
    if (parsedTargets.length === 0) {
      return NextResponse.json(
        { error: 'No downloadable file is attached to this design.' },
        { status: 404, headers: responseHeaders }
      );
    }

    const resolvedLinks = [];
    for (const target of parsedTargets) {
      if (target.provider === 'storage') {
        const { data: signedData, error: signedErr } = await supabaseAdmin.storage
          .from('designs')
          .createSignedUrl(target.rawTarget, 60);
        if (signedErr || !signedData?.signedUrl) {
          throw new Error('Could not generate signed storage URL.');
        }
        resolvedLinks.push({
          provider: 'storage',
          url: signedData.signedUrl,
        });
      } else {
        resolvedLinks.push({
          provider: target.provider,
          url: target.rawTarget,
        });
      }
    }

    // For single-link downloads, the client opens the file immediately so record it now.
    // For multi-link assets (Drive + Mega), defer recording until the user selects a mirror (`recordOnly: true`).
    let downloadLogged = false;
    if (resolvedLinks.length === 1) {
      try {
        await Promise.all([
          supabaseAdmin.from('user_downloads').insert({
            user_id: user.id,
            design_id: design.id,
          }),
          supabaseAdmin.rpc('increment_download_count', { target_design_id: design.id }),
        ]);
        downloadLogged = true;
      } catch (logErr) {
        console.warn('[design-download] Download audit warning:', logErr?.message);
      }
    }

    return NextResponse.json(
      {
        ok: true,
        designId: design.id,
        fileSize: design.file_size ?? null,
        accessReason: access.reason,
        downloadLogged,
        links: resolvedLinks,
      },
      { headers: responseHeaders }
    );
  } catch (err) {
    console.error('[DESIGN DOWNLOAD ERROR]:', err);
    return NextResponse.json(
      { error: 'Failed to authorize design download.' },
      { status: 500, headers: responseHeaders }
    );
  }
}
