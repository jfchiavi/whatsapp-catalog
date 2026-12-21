import { useCallback, useState } from 'react';
import {
  uploadImage,
  type UploadFolder,
  type UploadImageResult,
} from '@/services/uploads.api';

export const useUploadImage = () => {
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const upload = useCallback(
    async (file: File, folder: UploadFolder): Promise<UploadImageResult> => {
      setIsUploading(true);
      setProgress(0);
      try {
        const result = await uploadImage(file, folder, setProgress);
        setProgress(100);
        return result;
      } finally {
        setIsUploading(false);
      }
    },
    []
  );

  return { upload, isUploading, progress };
};
