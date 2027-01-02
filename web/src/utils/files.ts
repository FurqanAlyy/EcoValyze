const maxBytes = 10 * 1024 * 1024;
export const documentTypes = '.pdf,.jpg,.jpeg,.png';

/** Checks a document before it is sent. Returns the message to show, or undefined when it is fine. */
export function checkDocument({ name, size }: Pick<File, 'name' | 'size'>): string | undefined {
  if (!/\.(pdf|jpe?g|png)$/i.test(name)) {
    const dot = name.lastIndexOf('.');
    const what =
      dot > 0
        ? `${name.slice(dot).toLowerCase()} files are not accepted.`
        : 'This file type is not accepted.';
    return `${what} Choose a PDF, JPG or PNG.`;
  }
  return size > maxBytes ? 'This file is over 10 MB. Choose a smaller one.' : undefined;
}

/** Such as "1.2 MB" and "840 KB". */
export function formatFileSize(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
