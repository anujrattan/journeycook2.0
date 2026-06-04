/**
 * Cloudflare Pages Function — POST /api/leads
 * Middleware: browser → this function → Supabase edge function.
 *
 * Cloudflare dashboard → Workers & Pages → your project →
 * Settings → Variables and Secrets → Production (and Preview):
 *
 *   SUPABASE_URL
 *   SUPABASE_ANON_KEY            (Secret recommended)
 *   SUPABASE_EDGE_FUNCTION_NAME
 *
 * Redeploy after adding or changing variables.
 */

interface Env {
  SUPABASE_URL: string
  SUPABASE_ANON_KEY: string
  SUPABASE_EDGE_FUNCTION_NAME: string
}

type SupabaseConfig = {
  url: string
  anonKey: string
  functionName: string
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}

function resolveSupabaseConfig(env: Env): SupabaseConfig | { missing: string[] } {
  const url = env.SUPABASE_URL?.trim()
  const anonKey = env.SUPABASE_ANON_KEY?.trim()
  const functionName = env.SUPABASE_EDGE_FUNCTION_NAME?.trim()

  const missing: string[] = []
  if (!url) missing.push('SUPABASE_URL')
  if (!anonKey) missing.push('SUPABASE_ANON_KEY')
  if (!functionName) missing.push('SUPABASE_EDGE_FUNCTION_NAME')

  if (missing.length > 0) return { missing }

  return { url, anonKey, functionName }
}

function edgeFunctionUrl(config: SupabaseConfig): string {
  const base = config.url.replace(/\/$/, '')
  const name = config.functionName.replace(/^\//, '')
  return `${base}/functions/v1/${name}`
}

export const onRequestOptions: PagesFunction<Env> = async () => {
  return new Response(null, { status: 204, headers: corsHeaders })
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const resolved = resolveSupabaseConfig(context.env)

  if ('missing' in resolved) {
    return Response.json(
      {
        error: 'Lead submission is not configured on the server.',
        hint: 'Add Variables and Secrets in Cloudflare Pages (Production), then redeploy.',
        missing: resolved.missing,
      },
      { status: 503, headers: corsHeaders },
    )
  }

  let payload: unknown
  try {
    payload = await context.request.json()
  } catch {
    return Response.json({ error: 'Invalid JSON body.' }, { status: 400, headers: corsHeaders })
  }

  if (!payload || typeof payload !== 'object') {
    return Response.json({ error: 'Request body must be a JSON object.' }, { status: 400, headers: corsHeaders })
  }

  const body = payload as Record<string, unknown>
  if (typeof body.firstName !== 'string' || !body.firstName.trim()) {
    return Response.json({ error: 'firstName is required.' }, { status: 400, headers: corsHeaders })
  }
  if (typeof body.lastName !== 'string' || !body.lastName.trim()) {
    return Response.json({ error: 'lastName is required.' }, { status: 400, headers: corsHeaders })
  }

  try {
    const upstream = await fetch(edgeFunctionUrl(resolved), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${resolved.anonKey}`,
        apikey: resolved.anonKey,
      },
      body: JSON.stringify(payload),
    })

    const text = await upstream.text()
    let data: unknown = {}
    try {
      data = text ? JSON.parse(text) : {}
    } catch {
      data = { message: text }
    }

    if (!upstream.ok) {
      const err =
        typeof data === 'object' && data !== null && 'error' in data
          ? String((data as { error: unknown }).error)
          : `Upstream error (${upstream.status})`
      return Response.json({ error: err }, { status: upstream.status, headers: corsHeaders })
    }

    return Response.json(data, { status: upstream.status, headers: corsHeaders })
  } catch {
    return Response.json(
      { error: 'Failed to reach the lead submission service.' },
      { status: 502, headers: corsHeaders },
    )
  }
}
