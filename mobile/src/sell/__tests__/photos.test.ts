import { ImageManipulator } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { choosePhoto, photoMessages, takePhoto } from '../photos';

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: { manipulate: jest.fn() },
}));

const picker = jest.mocked(ImagePicker);
const resize = jest.fn();
const saveAsync = jest.fn();

function pickFile(file: { mimeType?: string; fileName?: string; uri?: string }) {
  picker.launchImageLibraryAsync.mockResolvedValue({
    canceled: false,
    assets: [{ uri: 'file:///original', width: 1, height: 1, ...file }],
  });
}
function decodeAs(width: number, height: number) {
  const context = {
    resize: resize.mockImplementation(() => context),
    renderAsync: async () => ({ width, height, saveAsync }),
  };
  jest
    .mocked(ImageManipulator.manipulate)
    .mockReturnValue(context as unknown as ReturnType<typeof ImageManipulator.manipulate>);
}

beforeEach(() => {
  jest.clearAllMocks();
  saveAsync.mockResolvedValue({ uri: 'file:///copy.jpg' });
  decodeAs(4000, 3000);
});

test.each(['image/jpeg', 'image/png', 'image/heic', 'image/heif'])('accepts %s', async (mimeType) => {
  pickFile({ mimeType });
  expect(await choosePhoto()).toEqual({ status: 'ready', uri: 'file:///copy.jpg' });
});

test('uses the file name when the phone does not say the type', async () => {
  pickFile({ fileName: 'IMG_1.HEIC' });
  expect(await choosePhoto()).toMatchObject({ status: 'ready' });
  pickFile({ fileName: 'scan.pdf' });
  expect(await choosePhoto()).toEqual({ status: 'rejected', message: photoMessages.wrongType });
});

test.each(['image/gif', 'image/webp', 'application/pdf'])('rejects %s', async (mimeType) => {
  pickFile({ mimeType });
  expect(await choosePhoto()).toEqual({ status: 'rejected', message: photoMessages.wrongType });
  expect(ImageManipulator.manipulate).not.toHaveBeenCalled();
});

test('always returns a new compressed JPEG, never the original file with its location', async () => {
  decodeAs(800, 600);
  pickFile({ mimeType: 'image/jpeg' });
  expect(await choosePhoto()).toEqual({ status: 'ready', uri: 'file:///copy.jpg' });
  expect(saveAsync).toHaveBeenCalledWith({ format: 'jpeg', compress: 0.8 });
  expect(resize).not.toHaveBeenCalled();
});

test('makes the longer side 1600 pixels', async () => {
  pickFile({ mimeType: 'image/jpeg' });
  await choosePhoto();
  expect(resize).toHaveBeenLastCalledWith({ width: 1600 });
  decodeAs(3000, 4000);
  await choosePhoto();
  expect(resize).toHaveBeenLastCalledWith({ height: 1600 });
});

test('rejects a photo under 600 pixels on its shorter side', async () => {
  pickFile({ mimeType: 'image/jpeg' });
  decodeAs(2000, 599);
  expect(await choosePhoto()).toEqual({ status: 'rejected', message: photoMessages.tooSmall });
});

test('rejects a damaged photo', async () => {
  pickFile({ mimeType: 'image/jpeg' });
  jest.mocked(ImageManipulator.manipulate).mockImplementation(() => {
    throw new Error('Could not decode');
  });
  expect(await choosePhoto()).toEqual({ status: 'rejected', message: photoMessages.damaged });
});

test('a denied camera does not open, and the gallery asks for no permission', async () => {
  picker.requestCameraPermissionsAsync.mockResolvedValue({
    granted: false,
  } as ImagePicker.CameraPermissionResponse);
  expect(await takePhoto()).toEqual({ status: 'denied' });
  expect(picker.launchCameraAsync).not.toHaveBeenCalled();
  picker.requestCameraPermissionsAsync.mockClear();
  pickFile({ mimeType: 'image/jpeg' });
  expect(await choosePhoto()).toMatchObject({ status: 'ready' });
  expect(picker.requestCameraPermissionsAsync).not.toHaveBeenCalled();
});

test('a phone without a camera gets a message', async () => {
  picker.requestCameraPermissionsAsync.mockResolvedValue({
    granted: true,
  } as ImagePicker.CameraPermissionResponse);
  picker.launchCameraAsync.mockRejectedValue(new Error('No camera'));
  expect(await takePhoto()).toEqual({ status: 'rejected', message: photoMessages.noCamera });
});
