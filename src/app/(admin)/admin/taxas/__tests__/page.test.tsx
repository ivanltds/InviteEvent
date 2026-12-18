import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEvent } from '@/lib/contexts/EventContext';
import { taxasService } from '@/lib/services/taxasService';
import TaxasPage from '../page';

const mockReplace = jest.fn();
const mockRouter = { replace: mockReplace };
jest.mock('next/navigation', () => ({ useRouter: () => mockRouter }));
jest.mock('@/lib/contexts/EventContext', () => ({ useEvent: jest.fn() }));

const taxas = { taxa_ativacao: 1, presentes_tipo: 'percentual' as const, presentes_valor: 0 };
let salvar: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  (useEvent as jest.Mock).mockReturnValue({ userProfile: { is_master: true }, loading: false });
  jest.spyOn(taxasService, 'obter').mockResolvedValue(taxas);
  salvar = jest.spyOn(taxasService, 'salvar').mockImplementation(async (t) => t);
});

it('carrega e salva o novo valor, aceitando vírgula', async () => {
  render(<TaxasPage />);
  const campo = await screen.findByDisplayValue('1,00');
  fireEvent.change(campo, { target: { value: '29,99' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar taxas' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Taxas salvas');
  expect(salvar).toHaveBeenCalledWith({ ...taxas, taxa_ativacao: 29.99 });
});

it.each(['0,50', '', 'abc', '1001'])('recusa taxa de ativação inválida: "%s"', async (valor) => {
  render(<TaxasPage />);
  fireEvent.change(await screen.findByDisplayValue('1,00'), { target: { value: valor } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar taxas' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('entre R$ 1,00');
  expect(salvar).not.toHaveBeenCalled();
});

it('recusa porcentagem acima de 50', async () => {
  render(<TaxasPage />);
  fireEvent.change(await screen.findByDisplayValue('0,00'), { target: { value: '60' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar taxas' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('0% e 50%');
});

it('redireciona quem não é master', async () => {
  (useEvent as jest.Mock).mockReturnValue({ userProfile: { is_master: false }, loading: false });
  render(<TaxasPage />);
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/admin/dashboard'));
  expect(taxasService.obter).not.toHaveBeenCalled();
});
