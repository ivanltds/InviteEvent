import { POST } from '../route';

const mockGetUser = jest.fn();
const mockRpc = jest.fn();

jest.mock('next/server', () => ({
  NextResponse: { json: jest.fn((data, init) => ({ data, status: init?.status || 200 })) },
}));
jest.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: { getUser: (...args: unknown[]) => mockGetUser(...args) },
    rpc: (...args: unknown[]) => mockRpc(...args),
  }),
}));
jest.mock('cloudinary', () => ({
  v2: { config: jest.fn(), utils: { api_sign_request: jest.fn(() => 'assinatura') } },
}));

const call = async (body: unknown) =>
  (await POST({ json: async () => body, headers: { get: () => 'Bearer token' } } as unknown as Request)) as unknown as {
    status: number;
    data: { signature?: string; folder?: string };
  };

describe('POST /api/media/sign', () => {
  beforeEach(() => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null });
    mockRpc.mockResolvedValue({ data: true, error: null });
  });

  it('assina para o organizador do evento', async () => {
    const res = await call({ eventId: 'e1', folder: 'galeria' });
    expect(res.status).toBe(200);
    expect(res.data.folder).toBe('casamentos/e1/galeria');
    expect(mockRpc).toHaveBeenCalledWith('check_is_organizer', { p_evento_id: 'e1' });
  });

  it('recusa quem não organiza o evento', async () => {
    mockRpc.mockResolvedValue({ data: false, error: null });
    expect((await call({ eventId: 'e1' })).status).toBe(403);
  });

  it('recusa sem sessão e folder com travessia de caminho', async () => {
    expect((await call({ eventId: 'e1', folder: '../e2' })).status).toBe(400);
    mockGetUser.mockResolvedValue({ data: { user: null }, error: new Error('x') });
    expect((await call({ eventId: 'e1' })).status).toBe(401);
  });
});
