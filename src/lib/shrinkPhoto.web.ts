/** A browser hands over the full-size picture (several MB). The AI reads a small one just as well, and it uploads much sooner. */
const SIDE = 1024;

export function shrinkPhoto(base64: string, mime: string): Promise<{ base64: string; mime: string }> {
  const same = { base64, mime };
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = SIDE / Math.max(img.naturalWidth, img.naturalHeight);
      if (!(scale < 1)) return resolve(same);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(same);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const small = canvas.toDataURL('image/jpeg', 0.75).split(',')[1];
      resolve(small ? { base64: small, mime: 'image/jpeg' } : same);
    };
    img.onerror = () => resolve(same);
    img.src = `data:${mime};base64,${base64}`;
  });
}
