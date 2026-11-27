import { getRuntimeSettings } from '../settings.service';
import type { StorageProvider } from './storage.interface';
import { CloudinaryAdapter } from './cloudinary.adapter';
import { GcpStorageAdapter } from './gcp.adapter';

export async function getStorageService(): Promise<StorageProvider> {
  const settings = await getRuntimeSettings();
  return settings.storageProvider === 'gcp'
    ? new GcpStorageAdapter()
    : new CloudinaryAdapter();
}

export const storageService: StorageProvider = {
  async uploadAudio(buffer: Buffer, fileName: string): Promise<string> {
    const provider = await getStorageService();
    return provider.uploadAudio(buffer, fileName);
  },
};

export type { StorageProvider };
