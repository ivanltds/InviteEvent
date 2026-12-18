import type { NextConfig } from "next";

// Só relatório por enquanto: violações aparecem no console do navegador e
// nada é bloqueado. Validar em uso real antes de tornar obrigatória.
const cspReportOnly = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.cloudinary.com https://hcaptcha.com https://*.hcaptcha.com https://va.vercel-scripts.com https://js.stripe.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://hcaptcha.com https://*.hcaptcha.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob: https:",
  "connect-src 'self' data: blob: https: wss://*.supabase.co",
  "frame-src 'self' https://*.google.com https://*.cloudinary.com https://hcaptcha.com https://*.hcaptcha.com https://js.stripe.com",
  "object-src 'none'",
  "base-uri 'self'",
].join('; ');

const nextConfig: NextConfig = {
  /* config options here */
  // ignoreBuildErrors removido em 20/09/2026 (docs/analise/02-infra.md):
  // o projeto já está com 0 erros de tsc, então deixar isso ligado só
  // escondia regressões futuras até elas quebrarem em produção.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Content-Security-Policy-Report-Only', value: cspReportOnly },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/invite/:slug',
        destination: '/inv/:slug',
        permanent: true,
      },
      // Correção de 20/09/2026: o slug do evento "Andréia e Thiago" foi
      // cadastrado com um typo ("thaigo") e corrigido no banco pra
      // "casamento-de-andreia-e-thiago" — este redirect cobre quem já
      // recebeu/salvou o link com o erro antes da correção.
      {
        source: '/inv/evento/casamento-de-andreia-e-thaigo',
        destination: '/inv/evento/casamento-de-andreia-e-thiago',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
