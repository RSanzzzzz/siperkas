import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers':
        'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const jsonResponse = (body: object, status = 200) =>
    new Response(JSON.stringify(body), {
        status,
        headers: {
            ...corsHeaders,
            'Content-Type': 'application/json',
        },
    })

Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') {
        return new Response('ok', {
            status: 200,
            headers: corsHeaders,
        })
    }

    try {
        const authHeader = req.headers.get('Authorization')

        if (!authHeader) {
            return jsonResponse({
                success: false,
                error: 'Sesi login tidak ditemukan.',
            }, 401)
        }

        const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
        const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!

        // Bagian yang diperbaiki: cara mengambil service key
        const SECRET_KEYS = JSON.parse(
            Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'
        )
        const SERVICE_ROLE_KEY =
            SECRET_KEYS['default'] ||
            Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

        if (!SERVICE_ROLE_KEY) {
            throw new Error('Service key tidak ditemukan.')
        }

        const userClient = createClient(SUPABASE_URL, ANON_KEY, {
            global: {
                headers: {
                    Authorization: authHeader,
                },
            },
            auth: {
                persistSession: false,
                autoRefreshToken: false,
            },
        })

        const {
            data: { user: caller },
            error: authError,
        } = await userClient.auth.getUser()

        if (authError || !caller) {
            return jsonResponse({
                success: false,
                error: 'Sesi pengguna tidak valid.',
            }, 401)
        }

        const adminClient = createClient(
            SUPABASE_URL,
            SERVICE_ROLE_KEY,
            {
                auth: {
                    persistSession: false,
                    autoRefreshToken: false,
                },
            }
        )

        const { data: callerProfile, error: profileError } =
            await adminClient
                .from('profiles')
                .select('id, role, is_active')
                .eq('id', caller.id)
                .single()

        if (
            profileError ||
            !callerProfile ||
            callerProfile.role !== 'admin' ||
            callerProfile.is_active !== true
        ) {
            return jsonResponse({
                success: false,
                error: 'Hanya Admin aktif yang dapat membuat akun.',
            }, 403)
        }

        const body = await req.json()

        const full_name = String(body.full_name || '').trim()
        const email = String(body.email || '').trim().toLowerCase()
        const password = String(body.password || '')
        const role = body.role === 'admin' ? 'admin' : 'petugas'

        if (!full_name || !email || !password) {
            return jsonResponse({
                success: false,
                error: 'Nama, email, dan password wajib diisi.',
            }, 400)
        }

        if (password.length < 8) {
            return jsonResponse({
                success: false,
                error: 'Password minimal 8 karakter.',
            }, 400)
        }

        const { data: created, error: createError } =
            await adminClient.auth.admin.createUser({
                email,
                password,
                email_confirm: true,
                user_metadata: {
                    full_name,
                },
            })

        if (createError || !created.user) {
            return jsonResponse({
                success: false,
                error: createError?.message || 'Gagal membuat akun.',
            }, 400)
        }

        const { error: insertError } = await adminClient
            .from('profiles')
            .upsert({
                id: created.user.id,
                full_name,
                role,
                is_active: true,
            }, {
                onConflict: 'id',
            })

        if (insertError) {
            await adminClient.auth.admin.deleteUser(created.user.id)

            console.error('Gagal menyimpan profil:', insertError)

            return jsonResponse({
                success: false,
                error: 'Akun gagal disimpan ke profil: ' + insertError.message,
            }, 500)
        }

        try {
            await fetch(Deno.env.get('EMAIL_WEBHOOK_URL')!, {
                method: 'POST',
                body: JSON.stringify({
                    secret: Deno.env.get('EMAIL_SECRET'),
                    email,
                    nama: full_name,
                    role,
                }),
            })
        } catch (e) {
            console.error('Gagal mengirim email:', e)
        }

        return jsonResponse({
            success: true,
            message: 'Akun berhasil dibuat.',
            user_id: created.user.id,
        })

    } catch (error) {
        console.error('CREATE USER ERROR:', error)

        return jsonResponse({
            success: false,
            error: error instanceof Error
                ? error.message
                : 'Terjadi kesalahan pada server.',
        }, 500)
    }
})