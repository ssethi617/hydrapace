import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

function sanitizeFilename(filename: string): string {
  const trimmed = filename.trim();
  const fallback = trimmed.length > 0 ? trimmed : 'hydrapace-backup.json';
  return fallback.replace(/[^a-zA-Z0-9._-]/g, '_');
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message.length > 0 ? error.message : fallback;
}

export async function exportHydraBackupFile(
  jsonContent: string,
  filename: string
): Promise<{ ok: boolean; cancelled?: boolean; error?: string }> {
  try {
    const safeName = sanitizeFilename(filename);
    const targetFile = new File(Paths.cache, safeName);
    targetFile.create({ intermediates: true, overwrite: true });
    await targetFile.write(jsonContent, { encoding: 'utf8' });

    const canShare = await Sharing.isAvailableAsync();
    if (!canShare) {
      return { ok: false, error: 'File sharing is not available on this device.' };
    }

    await Sharing.shareAsync(targetFile.uri, {
      mimeType: 'application/json',
      dialogTitle: 'Save HydraPace Backup',
    });

    return { ok: true };
  } catch (error: unknown) {
    return { ok: false, error: getErrorMessage(error, 'Unable to export backup file.') };
  }
}

export async function pickHydraBackupFile(): Promise<
  | { ok: true; content: string; name?: string }
  | { ok: false; cancelled?: boolean; error?: string }
> {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/json', 'text/plain', '*/*'],
      copyToCacheDirectory: true,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return { ok: false, cancelled: true };
    }

    const asset = result.assets[0];
    if (!asset) {
      return { ok: false, cancelled: true };
    }

    const pickedFile = new File(asset.uri);
    const content = await pickedFile.text();
    return { ok: true, content, name: asset.name };
  } catch (error: unknown) {
    return { ok: false, error: getErrorMessage(error, 'Unable to read backup file.') };
  }
}
