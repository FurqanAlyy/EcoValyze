import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

const minShorterSide = 600;
const maxLongerSide = 1600;
const jpegQuality = 0.8;
const acceptedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/heic', 'image/heif'];
const acceptedExtensions = /\.(jpe?g|png|hei[cf])$/i;

export const photoMessages = {
  wrongType: 'Use a JPEG, PNG or HEIC photo.',
  tooSmall: 'This photo is too small. Use a larger one.',
  damaged: 'We could not open this photo. Use another one.',
  noCamera: 'We could not open the camera. Use your gallery instead.',
} as const;

export type PickedPhoto =
  | { status: 'ready'; uri: string }
  | { status: 'cancelled' }
  | { status: 'denied' }
  | { status: 'rejected'; message: string };

const pickerOptions: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], exif: false };

/** Asks for the camera permission only now, when the customer wants to take a photo. */
export async function takePhoto(): Promise<PickedPhoto> {
  try {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) return { status: 'denied' };
    return await prepare(await ImagePicker.launchCameraAsync(pickerOptions));
  } catch {
    return { status: 'rejected', message: photoMessages.noCamera };
  }
}

/**
 * Android can close the app while the camera is open. This returns the photo that was taken then,
 * and only once.
 */
export async function recoverPhoto(): Promise<PickedPhoto> {
  try {
    const result = await ImagePicker.getPendingResultAsync();
    return result && 'canceled' in result ? await prepare(result) : { status: 'cancelled' };
  } catch {
    return { status: 'cancelled' };
  }
}

/** The phone's own photo picker needs no permission. */
export async function choosePhoto(): Promise<PickedPhoto> {
  try {
    return await prepare(await ImagePicker.launchImageLibraryAsync(pickerOptions));
  } catch {
    return { status: 'rejected', message: photoMessages.damaged };
  }
}

/** Saves a smaller copy. The copy is a new JPEG, so it has no location or other metadata. */
async function prepare(result: ImagePicker.ImagePickerResult): Promise<PickedPhoto> {
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return { status: 'cancelled' };
  const accepted = asset.mimeType
    ? acceptedTypes.includes(asset.mimeType.toLowerCase())
    : acceptedExtensions.test(asset.fileName ?? asset.uri);
  if (!accepted) return { status: 'rejected', message: photoMessages.wrongType };

  try {
    const image = await ImageManipulator.manipulate(asset.uri).renderAsync();
    const { width, height } = image;
    if (Math.min(width, height) < minShorterSide) {
      return { status: 'rejected', message: photoMessages.tooSmall };
    }
    const isLarge = Math.max(width, height) > maxLongerSide;
    const resized = isLarge
      ? await ImageManipulator.manipulate(image)
          .resize(width >= height ? { width: maxLongerSide } : { height: maxLongerSide })
          .renderAsync()
      : image;
    const { uri } = await resized.saveAsync({ format: SaveFormat.JPEG, compress: jpegQuality });
    return { status: 'ready', uri };
  } catch {
    return { status: 'rejected', message: photoMessages.damaged };
  }
}
