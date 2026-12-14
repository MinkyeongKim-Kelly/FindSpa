// 사진을 올리기 전에 브라우저에서 줄인다.
// 휴대폰 사진(수 MB)을 그대로 올리면 앱 로딩이 느려지고 저장 용량도 빨리 찬다.

export async function resizeImage(file: Blob, maxSize: number, quality = 0.82): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('사진을 읽을 수 없습니다. 파일이 손상되었거나 브라우저가 모르는 형식입니다 (아이폰 HEIC 사진은 JPG로 바꿔서 올리세요).');
  });
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('이 브라우저에서는 사진을 처리할 수 없습니다');
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('사진 변환에 실패했습니다'))), 'image/jpeg', quality),
  );
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
