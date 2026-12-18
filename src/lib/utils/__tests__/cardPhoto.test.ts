import { sanitizeCardPhotoUrl } from '../cardPhoto';

describe('sanitizeCardPhotoUrl', () => {
  it('aceita fotos do Cloudinary e do Unsplash', () => {
    const url = 'https://res.cloudinary.com/demo/image/upload/v1/foto.jpg';
    expect(sanitizeCardPhotoUrl(url)).toBe(url);
    expect(sanitizeCardPhotoUrl('https://images.unsplash.com/photo-1?w=800')).toBe('https://images.unsplash.com/photo-1?w=800');
  });

  it.each([
    null,
    '',
    'não é url',
    'http://res.cloudinary.com/foto.jpg',
    'http://127.0.0.1/',
    'https://example.com/foto.jpg',
    'https://res.cloudinary.com.example.com/foto.jpg',
    'https://res.cloudinary.com@example.com/foto.jpg',
    'data:image/png;base64,AAAA',
  ])('descarta %p', (value) => {
    expect(sanitizeCardPhotoUrl(value)).toBe('');
  });
});
