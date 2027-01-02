const maxBytes = 10 * 1024 * 1024;
export const acceptedFiles = '.pdf,.jpg,.jpeg,.png';

export const acceptedPhotos = '.jpg,.jpeg,.png';
/** What a field takes. A condition or a seal can only be seen on a photo. */
export type FileKind = 'document' | 'photo';
const kindTexts: Record<FileKind, string> = {
  document: 'Choose a PDF, JPG or PNG.',
  photo: 'Choose a JPG or PNG photo.',
};

export function isPhoto({ name }: { name: string }): boolean {
  return /\.(jpe?g|png)$/i.test(name);
}

/** The first bytes of each accepted type. */
const signatures = {
  pdf: [0x25, 0x50, 0x44, 0x46, 0x2d],
  jpg: [0xff, 0xd8, 0xff],
  png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
};

/**
 * Checks the name, the size and the first bytes of a document, because a name can be wrong. Returns
 * the message to show, or undefined when it is fine.
 */
export async function checkFile(
  file: File,
  kind: FileKind = 'document',
): Promise<string | undefined> {
  const problem = checkNameAndSize(file, kind);
  if (problem) return problem;
  const extension = file.name.split('.').at(-1)?.toLowerCase();
  const signature = signatures[extension === 'pdf' || extension === 'png' ? extension : 'jpg'];
  const bytes = await readStart(file, signature.length);
  const name = extension === 'pdf' ? 'PDF' : extension === 'png' ? 'PNG' : 'JPG';
  return signature.every((byte, index) => bytes[index] === byte)
    ? undefined
    : `This is not a real ${name} file. ${kindTexts[kind]}`;
}

export function checkNameAndSize(
  { name, size }: Pick<File, 'name' | 'size'>,
  kind: FileKind = 'document',
): string | undefined {
  if (!isPhoto({ name }) && !(kind === 'document' && /\.pdf$/i.test(name))) {
    const dot = name.lastIndexOf('.');
    const what =
      dot > 0
        ? `${name.slice(dot).toLowerCase()} files are not accepted.`
        : 'This file type is not accepted.';
    return `${what} ${kindTexts[kind]}`;
  }
  return size > maxBytes ? 'This file is over 10 MB. Choose a smaller one.' : undefined;
}

/** No bytes when the file cannot be read, such as after it was deleted. */
function readStart(file: File, length: number): Promise<Uint8Array> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => resolve(new Uint8Array());
    reader.readAsArrayBuffer(file.slice(0, length));
  });
}

/** Such as "1.2 MB" and "840 KB". */
export function formatFileSize(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
