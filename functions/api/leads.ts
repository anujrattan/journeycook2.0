/**
 * Cloudflare Pages Function — POST /api/leads
 * Middleware: browser → this function → Supabase edge function.
 *
 * Configure in Cloudflare Pages → Settings → Environment variables:
 *   supabase_url                  — e.g. https://<project-ref>.supabase.co
 *   supabase_anon_key             — project anon key (never exposed to the browser)
 *   supabase_edge_function_name   — edge function slug, e.g. capture-lead
 */

interface Env {
  supabase_url: string
  supabase_anon_key: string
  supabase_edge_function_name: string
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}

function edgeFunctionUrl(env: Env): string {
  const base = env.supabase_url.replace(/\/$/, '')
  const name = env.supabase_edge_function_name.replace(/^\//, '')
  return `${base}/functions/v1/${name}`
}

export const onRequestOptions: PagesFunction<Env> = async () => {
  return new Response(null, { status: 204, headers: corsHeaders })
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const { supabase_url, supabase_anon_key, supabase_edge_function_name } = context.env

  if (!supabase_url || !supabase_anon_key || !supabase_edge_function_name) {
    return Response.json(
      { error: 'Lead submission is not configured on the server.' },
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
    const upstream = await fetch(edgeFunctionUrl(context.env), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${supabase_anon_key}`,
        apikey: supabase_anon_key,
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
