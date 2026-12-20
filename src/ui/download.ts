/**
 * Saves a text file. On phones that can share files, opens the share sheet (save to Files, email, etc.);
 * otherwise downloads it.
 */
export async function saveText(filename: string, text: string, mime: string): Promise<void> {
  const file = new File([text], filename, { type: mime });
  if (navigator.canShare?.({ files: [file] }) && navigator.share) {
    try {
      await navigator.share({ files: [file], title: filename });
      return;
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      // fall through to a normal download
    }
  }
  downloadFile(file);
}

export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
