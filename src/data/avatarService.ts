import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as Picker from 'expo-image-picker';
import { Platform } from 'react-native';
import { client } from '../../lib/supabase';

const bucket = () => client().storage.from('puntua-avatars');
const path = (id: string) => id + '/avatar.jpg';
const maxBytes = 512 * 1024;
export type Preview = { uri: string; bytes: ArrayBuffer };

export async function loadAvatar(id: string) {
  const storage = bucket();
  const list = await storage.list(id, { search: 'avatar.jpg', limit: 1 });
  if (list.error) throw list.error;
  if (!list.data.some(file => file.name === 'avatar.jpg')) return null;
  const signed = await storage.createSignedUrl(path(id), 600);
  if (signed.error) throw signed.error;
  return signed.data.signedUrl;
}

export async function saveAvatar(id: string, preview: Preview) {
  const { error } = await bucket().upload(path(id), preview.bytes, {
    contentType: 'image/jpeg', cacheControl: '0', upsert: true,
  });
  if (error) throw error;
}

export async function removeAvatar(id: string) {
  const { error, data } = await bucket().remove([path(id)]);
  if (error || !data?.length) throw error ?? new Error('No se confirmó la eliminación.');
}

export class PhotoError extends Error {}

export async function pickAvatar(camera: boolean): Promise<Preview | null> {
  if (camera && Platform.OS !== 'web') {
    const permission = await Picker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new PhotoError(permission.canAskAgain
      ? 'Permite el acceso a la cámara para tomar una foto.'
      : 'Activa el permiso de cámara en los ajustes del dispositivo.');
  }
  const options: Picker.ImagePickerOptions = {
    mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.85, exif: false,
  };
  const result = camera ? await Picker.launchCameraAsync(options) : await Picker.launchImageLibraryAsync(options);
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset || (asset.type && asset.type !== 'image') || (asset.mimeType && !asset.mimeType.startsWith('image/'))
      || !asset.width || !asset.height || (asset.fileSize ?? 0) > 25 * 1024 * 1024) {
    throw new PhotoError('Elige una imagen válida de hasta 25 MB.');
  }

  const side = Math.min(asset.width, asset.height);
  const context = ImageManipulator.manipulate(asset.uri);
  try {
    context.crop({ originX: Math.floor((asset.width - side) / 2), originY: Math.floor((asset.height - side) / 2),
      width: side, height: side });
    if (side > 512) context.resize({ width: 512, height: 512 });
    const image = await context.renderAsync();
    try {
      const jpeg = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.78, base64: true });
      const file = Platform.OS === 'web' ? null : new File(jpeg.uri);
      try {
        const bytes = file ? await file.arrayBuffer() : await (await fetch(jpeg.uri)).arrayBuffer();
        const header = new Uint8Array(bytes);
        if (!jpeg.base64 || bytes.byteLength > maxBytes || header[0] !== 255 || header[1] !== 216 || header[2] !== 255) {
          throw new PhotoError('No se pudo preparar esta imagen. Prueba con otra foto.');
        }
        return { bytes, uri: 'data:image/jpeg;base64,' + jpeg.base64 };
      } finally {
        if (file?.exists) file.delete();
      }
    } finally {
      image.release();
    }
  } finally {
    context.release();
  }
}
