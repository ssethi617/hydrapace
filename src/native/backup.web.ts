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
  if (
    typeof document === 'undefined' ||
    typeof Blob === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return { ok: false, error: 'File download is not available in this browser environment.' };
  }

  try {
    const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8' });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = sanitizeFilename(filename);
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 1000);
    return { ok: true };
  } catch (error: unknown) {
    return { ok: false, error: getErrorMessage(error, 'Unable to download backup file.') };
  }
}

export async function pickHydraBackupFile(): Promise<
  | { ok: true; content: string; name?: string }
  | { ok: false; cancelled?: boolean; error?: string }
> {
  if (typeof document === 'undefined') {
    return { ok: false, error: 'File picker is not available in this browser environment.' };
  }

  return new Promise((resolve) => {
    let settled = false;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.style.display = 'none';

    const cleanup = (): void => {
      if (input.parentNode) {
        input.parentNode.removeChild(input);
      }
    };

    const finish = (
      result:
        | { ok: true; content: string; name?: string }
        | { ok: false; cancelled?: boolean; error?: string }
    ): void => {
      if (settled) {
        return;
      }
      settled = true;
      cleanup();
      resolve(result);
    };

    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) {
        finish({ ok: false, cancelled: true });
        return;
      }
      file
        .text()
        .then((content) => {
          finish({ ok: true, content, name: file.name });
        })
        .catch((error: unknown) => {
          finish({ ok: false, error: getErrorMessage(error, 'Unable to read backup file.') });
        });
    });

    input.addEventListener('cancel', () => {
      finish({ ok: false, cancelled: true });
    });

    try {
      document.body.appendChild(input);
      input.click();
    } catch (error: unknown) {
      finish({ ok: false, error: getErrorMessage(error, 'Unable to open file picker.') });
    }
  });
}
