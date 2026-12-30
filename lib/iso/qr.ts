import QRCode from "qrcode";

export async function referralQrDataUrl(url: string): Promise<string> {
  return QRCode.toDataURL(url, { margin: 1, width: 192 });
}
