import { api } from './api';

export type UploadFolder = 'products' | 'branding' | 'sections';

export interface UploadImageResult {
  url: string;
  provider: 'local' | 'cdn';
}

export const uploadImage = async (
  file: File,
  folder: UploadFolder,
  onProgress?: (percent: number) => void
): Promise<UploadImageResult> => {
  const form = new FormData();
  form.append('file', file);
  form.append('folder', folder);

  const { data } = await api.post<UploadImageResult>('/uploads', form, {
    onUploadProgress: (event) => {
      if (!onProgress || !event.total || event.total <= 0) return;
      const percent = Math.round((event.loaded / event.total) * 100);
      onProgress(Math.max(0, Math.min(100, percent)));
    },
  });
  return data;
};
