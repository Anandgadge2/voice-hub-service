import { v2 as cloudinary } from 'cloudinary';
import type { StorageProvider } from './storage.interface';
import { getRuntimeSettings } from '../settings.service';

export class CloudinaryAdapter implements StorageProvider {
  async uploadAudio(buffer: Buffer, fileName: string): Promise<string> {
    const settings = await getRuntimeSettings();
    if (!settings.cloudinaryCloudName || !settings.cloudinaryApiKey || !settings.cloudinaryApiSecret) {
      throw new Error(
        'Cloudinary credentials (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET) are required when STORAGE_PROVIDER=cloudinary'
      );
    }

    cloudinary.config({
      cloud_name: settings.cloudinaryCloudName,
      api_key: settings.cloudinaryApiKey,
      api_secret: settings.cloudinaryApiSecret,
      secure: true,
    });

    const publicId = fileName.replace(/\.[^/.]+$/, '');

    return new Promise<string>((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          resource_type: 'video',
          folder: 'voice-hub/audio',
          public_id: publicId,
          overwrite: true,
        },
        (error, result) => {
          if (error || !result?.secure_url) {
            reject(error ?? new Error('Cloudinary upload failed without secure_url'));
            return;
          }
          resolve(result.secure_url);
        }
      );

      uploadStream.end(buffer);
    });
  }
}
