import { createClient } from '@supabase/supabase-js';
import { cookies, headers } from 'next/headers';

/**
 * Cliente Supabase com a sessão do usuário (ou anônimo, se não houver).
 * Sempre usa a anon key, então o RLS vale em todos os casos.
 */
export const getSupabaseServerClient = async (req?: { headers: { get: (name: string) => string | null } }) => {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  
  const cookieStore = await cookies();
  const headerStore = req?.headers || (await headers());
  
  // Tenta obter o token do Header Authorization (Bearer ...)
  const authHeader = headerStore.get('authorization');
  let token = authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : null;

  // Se não estiver no header, tenta no cookie customizado
  if (!token) {
    const sessionCookie = cookieStore.get('sb-access-token');
    if (sessionCookie?.value) {
      token = sessionCookie.value;
    }
  }
  
  const options: { auth: { persistSession: boolean }; global?: { headers: { Authorization: string } } } = {
    auth: { persistSession: false }
  };

  if (token) {
    console.log('[getSupabaseServerClient] Sessão recuperada (Header ou Cookie).');
    options.global = {
      headers: { Authorization: `Bearer ${token}` }
    };
  } else {
    console.warn('[getSupabaseServerClient] Nenhuma sessão detectada. Operando como Anon.');
  }
  
  return createClient(supabaseUrl, supabaseAnonKey, options);
}

/**
 * Cliente administrativo: IGNORA o RLS. Usar só no servidor e apenas quando
 * a própria rota restringe os dados acessados (ex.: chat da landing, que
 * filtra por session_id). Nunca carrega a sessão do usuário.
 */
export const getSupabaseAdminClient = () => {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY não configurada.');
  }
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
