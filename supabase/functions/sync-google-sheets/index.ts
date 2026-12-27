import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const jsonResponse = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      status: 200,
      headers: corsHeaders,
    })
  }

  if (req.method !== 'POST') {
    return jsonResponse(
      { success: false, message: 'Method tidak diizinkan.' },
      405
    )
  }

  try {
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
    const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!
    const SECRET_KEYS = JSON.parse(
      Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'
    )
    const SERVICE_KEY = SECRET_KEYS['default']
    const CRON_SECRET = Deno.env.get('CRON_SECRET')!
    const SHEETS_URL = Deno.env.get('GOOGLE_APPS_SCRIPT_URL')!
    const SHEETS_SECRET = Deno.env.get('GOOGLE_SHEETS_SYNC_SECRET')!
    if (!SHEETS_SECRET) {
      throw new Error(
        'GOOGLE_SHEETS_SYNC_SECRET tidak ditemukan di Edge Function Secrets.'
      )
    }

    const cronHeader = req.headers.get('x-cron-secret')
    const authHeader = req.headers.get('Authorization')

    let authorized = false

    // Jalur otomatis: hanya server Cron dengan rahasia yang benar.
    if (cronHeader && CRON_SECRET && cronHeader === CRON_SECRET) {
      authorized = true
    } else {
      // Jalur manual: harus login sebagai Admin aktif.
      const token = authHeader?.replace(/^Bearer\s+/i, '')

      if (!token) {
        return jsonResponse({
          success: false,
          message: 'Sesi login tidak ditemukan.',
        }, 401)
      }

      const userClient = createClient(SUPABASE_URL, ANON_KEY, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      })

      const { data: userData, error: userError } =
        await userClient.auth.getUser(token)

      if (userError || !userData.user) {
        return jsonResponse({
          success: false,
          message: 'Sesi login tidak valid.',
        }, 401)
      }

      const adminClient = createClient(
        SUPABASE_URL,
        SERVICE_KEY,
        {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
          },
        }
      )

      const { data: profile, error: profileError } = await adminClient
        .from('profiles')
        .select('role, is_active')
        .eq('id', userData.user.id)
        .single()

      if (
        profileError ||
        profile?.role !== 'admin' ||
        profile?.is_active !== true
      ) {
        return jsonResponse({
          success: false,
          message: 'Hanya Admin aktif yang dapat melakukan sinkronisasi.',
          debug: {
            profileFound: Boolean(profile),
            role: profile?.role ?? null,
            isActive: profile?.is_active ?? null,
            profileError: profileError?.message ?? null,
          },
        }, 403)
      }

      authorized = true
    }

    if (!authorized) {
      return jsonResponse({
        success: false,
        message: 'Akses ditolak.',
      }, 403)
    }

    // Ambil seluruh data rekap dari Supabase.
    const adminClient = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })

    const records = []
    const pageSize = 1000
    let offset = 0

    while (true) {
      const { data, error } = await adminClient
        .from('recaps')
        .select('*')
        .order('recap_date', { ascending: true })
        .range(offset, offset + pageSize - 1)

      if (error) {
        throw new Error('Gagal mengambil data: ' + error.message)
      }

      records.push(...(data || []))

      if (!data || data.length < pageSize) break

      offset += pageSize
    }

    // Kirim snapshot terbaru ke Google Sheets.
    const postResponse = await fetch(SHEETS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        sync_secret: SHEETS_SECRET,
        records,
      }),
      redirect: 'manual',
    })

    let sheetsResponse = postResponse

    // Tangani redirect dari Google Apps Script
    if (
      postResponse.status >= 300 &&
      postResponse.status < 400
    ) {
      const redirectUrl = postResponse.headers.get('location')

      if (!redirectUrl) {
        throw new Error('Google Apps Script memberikan redirect tanpa URL tujuan.')
      }

      sheetsResponse = await fetch(redirectUrl, {
        method: 'GET',
        redirect: 'follow',
      })
    }

    const responseText = await sheetsResponse.text()

    let result

    try {
      result = JSON.parse(responseText)
    } catch {
      throw new Error(
        `Respons Google Apps Script bukan JSON. HTTP: ${sheetsResponse.status}. URL: ${sheetsResponse.url}. Respons: ${responseText.slice(0, 500)}`
      )
    }

    if (!result.success) {
      throw new Error(result.message || 'Sinkronisasi gagal.')
    }

    if (!sheetsResponse.ok) {
      throw new Error('Google Sheets tidak merespons dengan baik.')
    }

    return jsonResponse({
      success: true,
      message: result.message,
      total: result.total,
      synced_at: result.synced_at,
    })

  } catch (error) {
    console.error('SYNC ERROR:', error)

    return jsonResponse({
      success: false,
      message: error instanceof Error
        ? error.message
        : 'Terjadi kesalahan saat sinkronisasi.',
    }, 500)
  }
})
