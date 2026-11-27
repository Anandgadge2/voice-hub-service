export interface StorageProvider {
  uploadAudio(buffer: Buffer, fileName: string): Promise<string>;
}
