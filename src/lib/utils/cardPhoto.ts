/** Domínios de onde o servidor pode carregar a foto do cartão do convite. */
const ALLOWED_PHOTO_HOSTS = ['res.cloudinary.com', 'images.unsplash.com'];

/**
 * Devolve a URL da foto só se for https e de um domínio permitido; caso
 * contrário, ''. Evita que /api/og/convite busque endereços arbitrários
 * (SSRF), já que a foto chega pela querystring de uma rota pública.
 */
export function sanitizeCardPhotoUrl(value: string | null | undefined): string {
  if (!value) return '';
  try {
    const url = new URL(value);
    const allowed = url.protocol === 'https:' && !url.port && ALLOWED_PHOTO_HOSTS.includes(url.hostname);
    return allowed ? url.toString() : '';
  } catch {
    return '';
  }
}
