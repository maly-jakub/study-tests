import * as DocumentPicker from 'expo-document-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

export const MAX_FILES = 10;

export interface PickedFile {
  id: string;
  uri: string;
  name: string;
  mimeType: string;
  kind: 'image' | 'pdf';
}

// Photos are shrunk to at most this many pixels on the long side before
// uploading. Text stays readable and uploads are much faster.
const MAX_SIDE = 1600;

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

/** Resizes a photo and converts it to JPEG (iPhones often save HEIC, which the AI can't read). */
async function prepareImage(asset: ImagePicker.ImagePickerAsset, index: number): Promise<PickedFile> {
  let context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > MAX_SIDE) {
    context = context.resize(asset.width >= asset.height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  }
  const image = await context.renderAsync();
  const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  return {
    id: newId(),
    uri: result.uri,
    name: `photo-${index + 1}.jpg`,
    mimeType: 'image/jpeg',
    kind: 'image',
  };
}

/** Opens the camera or photo library. Returns [] if the user cancels. */
export async function pickImages(source: 'camera' | 'library', limit: number): Promise<PickedFile[]> {
  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new Error('Camera access is off. You can turn it on in your phone settings.');
    }
    result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
  } else {
    result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: limit,
      quality: 1,
    });
  }
  if (result.canceled) return [];
  const assets = result.assets.slice(0, limit);
  return Promise.all(assets.map((asset, i) => prepareImage(asset, i)));
}

/** Opens the file picker for PDFs. Returns [] if the user cancels. */
export async function pickPdfs(limit: number): Promise<PickedFile[]> {
  const result = await DocumentPicker.getDocumentAsync({
    type: 'application/pdf',
    multiple: true,
    copyToCacheDirectory: true,
  });
  if (result.canceled) return [];
  return result.assets.slice(0, limit).map((asset) => ({
    id: newId(),
    uri: asset.uri,
    name: asset.name,
    mimeType: 'application/pdf',
    kind: 'pdf' as const,
  }));
}
