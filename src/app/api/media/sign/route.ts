import { NextResponse } from 'next/server';
import { v2 as cloudinary } from 'cloudinary';
import { createClient } from '@supabase/supabase-js';

cloudinary.config({
  cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export async function POST(request: Request) {
  try {
    const { eventId, folder = 'general' } = await request.json();

    if (!eventId) {
      return NextResponse.json({ error: 'eventId é obrigatório' }, { status: 400 });
    }
    if (typeof folder !== 'string' || !/^[\w-]{1,60}$/.test(folder)) {
      return NextResponse.json({ error: 'folder inválido' }, { status: 400 });
    }

    // 1. Validar Sessão
    const accessToken = request.headers.get('Authorization')?.replace('Bearer ', '') || '';
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL || '',
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
      { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${accessToken}` } } }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken);

    if (authError || !user) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    // 2. Só organizadores do evento (ou master) podem assinar uploads dele
    const { data: isOrganizer, error: orgError } = await supabase.rpc('check_is_organizer', { p_evento_id: eventId });
    if (orgError || !isOrganizer) {
      return NextResponse.json({ error: 'Você não é organizador deste evento.' }, { status: 403 });
    }

    // 3. Gerar Assinatura
    const timestamp = Math.round(new Date().getTime() / 1000);
    const paramsToSign = {
      timestamp,
      folder: `casamentos/${eventId}/${folder}`,
    };

    const signature = cloudinary.utils.api_sign_request(
      paramsToSign,
      process.env.CLOUDINARY_API_SECRET || ''
    );

    return NextResponse.json({
      signature,
      timestamp,
      cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      folder: paramsToSign.folder,
    });
  } catch (error) {
    console.error('Erro ao gerar assinatura Cloudinary:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
