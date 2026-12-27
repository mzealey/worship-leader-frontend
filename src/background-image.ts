// Read a user-selected background image and store it as a data URL in the
// presentation settings (which live in persistent local storage).

export const BACKGROUND_IMAGE_MAX_WIDTH = 1920;
export const BACKGROUND_IMAGE_MAX_HEIGHT = 1080;
const BACKGROUND_IMAGE_QUALITY = 0.82;
const BACKGROUND_IMAGE_MAX_STORED_LENGTH = 1_500_000;

function read_file_as_data_url(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === 'string') resolve(reader.result);
            else reject(new Error('Could not load image'));
        };
        reader.onerror = () => reject(new Error('Could not load image'));
        reader.readAsDataURL(file);
    });
}

async function compress_image_file(file: File): Promise<string | null> {
    if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return null;

    try {
        const bitmap = await createImageBitmap(file);
        try {
            const scale = Math.min(1, BACKGROUND_IMAGE_MAX_WIDTH / bitmap.width, BACKGROUND_IMAGE_MAX_HEIGHT / bitmap.height);
            const width = Math.max(1, Math.round(bitmap.width * scale));
            const height = Math.max(1, Math.round(bitmap.height * scale));
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const context = canvas.getContext('2d');
            if (!context) return null;
            context.fillStyle = '#000000';
            context.fillRect(0, 0, width, height);
            context.drawImage(bitmap, 0, 0, width, height);

            const webp = canvas.toDataURL('image/webp', BACKGROUND_IMAGE_QUALITY);
            if (webp.startsWith('data:image/webp') && webp.length <= BACKGROUND_IMAGE_MAX_STORED_LENGTH) return webp;
            const jpeg = canvas.toDataURL('image/jpeg', BACKGROUND_IMAGE_QUALITY);
            if (jpeg.startsWith('data:image/jpeg')) return jpeg.length <= BACKGROUND_IMAGE_MAX_STORED_LENGTH ? jpeg : webp.length < jpeg.length ? webp : jpeg;
            return webp.length <= BACKGROUND_IMAGE_MAX_STORED_LENGTH ? webp : null;
        } finally {
            bitmap.close?.();
        }
    } catch {
        return null;
    }
}

export async function read_background_image_file(file: File): Promise<string> {
    if (!file.type.startsWith('image/')) throw new Error('Unsupported image file');
    const compressed = await compress_image_file(file);
    if (compressed) return compressed;
    const data_url = await read_file_as_data_url(file);
    if (data_url.length > BACKGROUND_IMAGE_MAX_STORED_LENGTH * 2) throw new Error('Image is too large');
    return data_url;
}
