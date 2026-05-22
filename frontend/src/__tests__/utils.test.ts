import { formatFileSize, sanitizeFilename } from '@/lib/utils';

describe('frontend utilities', () => {
  it('formats file sizes for display', () => {
    expect(formatFileSize(0)).toBe('0 Bytes');
    expect(formatFileSize(1024)).toBe('1 KB');
  });

  it('sanitizes unsafe filename characters', () => {
    expect(sanitizeFilename('chest xray:sample.png')).toBe('chest_xray_sample.png');
  });
});
