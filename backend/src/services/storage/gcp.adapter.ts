import { Storage } from '@google-cloud/storage';
import type { StorageProvider } from './storage.interface';
import { getRuntimeSettings } from '../settings.service';

export class GcpStorageAdapter implements StorageProvider {
  async uploadAudio(buffer: Buffer, fileName: string): Promise<string> {
    const settings = await getRuntimeSettings();
    if (!settings.gcpStorageBucket) {
      throw new Error('GCP_STORAGE_BUCKET is required when STORAGE_PROVIDER=gcp');
    }

    const storage = new Storage({
      projectId: settings.gcpProjectId || undefined,
    });
    const bucketName = settings.gcpStorageBucket;
    const objectPath = `voice-hub/audio/${fileName}`;
    const file = storage.bucket(bucketName).file(objectPath);

    await file.save(buffer, {
      resumable: false,
      contentType: fileName.endsWith('.wav') ? 'audio/wav' : 'audio/mpeg',
      metadata: {
        cacheControl: 'public, max-age=31536000',
      },
    });

    return `https://storage.googleapis.com/${bucketName}/${objectPath}`;
  }
}
