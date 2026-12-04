/** Phones' own picker already compresses the picture; the web version of this file resizes it. */
export const shrinkPhoto = async (base64: string, mime: string): Promise<{ base64: string; mime: string }> => ({ base64, mime });
