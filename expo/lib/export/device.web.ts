// Browser twin of device.ts: saving is a download, sharing uses the browser's share sheet where it exists.

export type SaveOutcome = "saved" | "denied";

function download(uri: string, fileName: string) {
  const link = document.createElement("a");
  link.href = uri;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export async function saveToDeviceGallery(uri: string, albumName: string): Promise<SaveOutcome> {
  download(uri, `${albumName.replace(/\s+/g, "-")}-${Date.now()}.jpg`);
  return "saved";
}

export async function canShare(): Promise<boolean> {
  return true;
}

export async function sharePhoto(uri: string, fileName: string): Promise<void> {
  const blob = await (await fetch(uri)).blob();
  const file = new File([blob], fileName, { type: "image/jpeg" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      // Closing the share sheet is not a failure.
      if (!(error instanceof DOMException && error.name === "AbortError")) throw error;
    }
    return;
  }
  download(uri, fileName);
}
