// Picker is injected so permission and selection behavior can be tested without native hardware.
export async function selectDevicePhotos(picker, camera, existing) {
  if (existing.length >= 5)
    return { error: "You can add up to 5 photos. Remove one to add another." };
  const permission = camera
    ? await picker.requestCameraPermissionsAsync()
    : await picker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    return {
      denied: !permission.canAskAgain,
      error: `${camera ? "Camera" : "Photo library"} access is needed to select device photos. You can enable it in Settings or try the other option.`,
    };
  }
  const options = {
    mediaTypes: ["images"],
    quality: 0.8,
    ...(!camera
      ? { allowsMultipleSelection: true, selectionLimit: 5 - existing.length }
      : {}),
  };
  const result = camera
    ? await picker.launchCameraAsync(options)
    : await picker.launchImageLibraryAsync(options);
  if (result.canceled) return { canceled: true };
  const assets = result.assets || [];
  const valid = assets.filter(
    (asset) =>
      asset.uri &&
      (!asset.fileSize || asset.fileSize <= 15 * 1024 * 1024) &&
      (!asset.type || asset.type === "image"),
  );
  const seen = new Set(existing.map((photo) => photo.uri));
  const photos = [...existing];
  valid.forEach((asset) => {
    if (!seen.has(asset.uri) && photos.length < 5) {
      photos.push({
        uri: asset.uri,
        width: asset.width,
        height: asset.height,
        fileSize: asset.fileSize,
      });
      seen.add(asset.uri);
    }
  });
  return {
    photos,
    error:
      valid.length !== assets.length
        ? "Some photos could not be added. Choose images under 15 MB each."
        : "",
  };
}
