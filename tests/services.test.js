const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const babel = require("@babel/core");
// Compile application JavaScript with Expo's installed Babel tooling for Node tests.
const original = Module._extensions[".js"];
Module._extensions[".js"] = function (module, filename) {
  if (filename.startsWith(path.resolve("src") + path.sep)) {
    const result = babel.transformSync(fs.readFileSync(filename, "utf8"), {
      filename,
      babelrc: false,
      configFile: false,
      plugins: ["@babel/plugin-transform-modules-commonjs"],
    });
    module._compile(result.code, filename);
  } else original(module, filename);
};
const {
  validateAuth,
  validPhone,
  validEmail,
  validateDevice,
  validatePickup,
  pkr,
} = require("../src/utils/validation");
const auth = require("../src/services/mockAuthService");
const {
  assessmentFor,
  createSubmission,
  assistantReply,
} = require("../src/services/mockSubmissionService");
const valid = {
  name: "Ali Raza",
  email: "ali@example.com",
  phone: "0300 1234567",
  password: "DemoPass123",
  confirm: "DemoPass123",
};
test("registration validates all required fields and matching passwords", () => {
  assert.deepEqual(validateAuth(valid, true), {});
  assert.deepEqual(
    Object.keys(
      validateAuth(
        { name: "", email: "bad", phone: "123", password: "x", confirm: "y" },
        true,
      ),
    ).sort(),
    ["confirm", "email", "name", "password", "phone"],
  );
  assert.ok(validateAuth({ ...valid, confirm: "no" }, true).confirm);
});
test("Pakistani phone and email validation accepts expected formats", () => {
  for (const phone of ["03001234567", "+923001234567", "0300-1234567"])
    assert.equal(validPhone(phone), true);
  for (const phone of ["123", "+12025551234", "030012345678"])
    assert.equal(validPhone(phone), false);
  assert.equal(validEmail(" ali@example.com "), true);
  assert.equal(validEmail("ali@invalid"), false);
});
test("device and pickup forms reject incomplete submissions", () => {
  assert.equal(Object.keys(validateDevice({})).length, 3);
  assert.deepEqual(
    validateDevice({
      brand: "Samsung",
      model: "Galaxy S21",
      storage: "Unknown",
    }),
    {},
  );
  assert.ok(validatePickup("short", "", ""));
  assert.ok(validatePickup("House 24, Johar Town, Lahore", "", ""));
  assert.equal(
    validatePickup(
      "House 24, Johar Town, Lahore",
      "2026-12-20",
      "10 AM – 1 PM",
    ),
    "",
  );
});
test("local registration, duplicate prevention, login and edited email work", async () => {
  const user = await auth.register(valid);
  assert.equal(user.name, "Ali Raza");
  assert.equal(user.password, undefined);
  await assert.rejects(() => auth.register(valid), /already has an account/);
  await assert.rejects(
    () => auth.login(valid.email, "wrong-password"),
    /incorrect/,
  );
  assert.equal(
    (await auth.login(" ALI@example.com ", valid.password)).id,
    user.id,
  );
  assert.throws(
    () => auth.updateAccount(user, { ...user, email: "ayesha@example.com" }),
    /another local account/,
  );
  const updated = auth.updateAccount(user, {
    name: "Ali Ahmed",
    email: "ali.updated@example.com",
    phone: "03011234567",
    city: "Karachi",
  });
  assert.equal(updated.name, "Ali Ahmed");
  await assert.rejects(
    () => auth.login(valid.email, valid.password),
    /incorrect/,
  );
  assert.equal(
    (await auth.login(updated.email, valid.password)).name,
    "Ali Ahmed",
  );
});
test("demo account only authenticates with matching credentials", async () => {
  assert.equal(
    (await auth.login("ayesha@example.com", "EcoValyze123")).id,
    "demo",
  );
  await assert.rejects(
    () => auth.login("nobody@example.com", "EcoValyze123"),
    /incorrect/,
  );
});
test("every category has a balanced, explicitly fixed PKR assessment", () => {
  for (const category of ["Smartphone", "Laptop", "Tablet"]) {
    const result = assessmentFor({ category });
    assert.equal(
      result.breakdown.reduce((sum, row) => sum + row.value, 0),
      result.value,
    );
    assert.ok(result.value > 0);
    assert.ok(result.repairability <= 100);
  }
  assert.equal(pkr(8500), "PKR 8,500");
});
test("submission copies images and retains device details", () => {
  const draft = {
    category: "Smartphone",
    brand: "Samsung",
    model: "Galaxy S21",
    storage: "128 GB",
    notes: "Cracked screen",
    images: [{ uri: "file:///phone.jpg" }],
  };
  const item = createSubmission(draft);
  assert.match(item.id, /^EV-/);
  assert.equal(item.model, draft.model);
  assert.equal(item.status, "Assessed");
  assert.equal(item.stage, 0);
  assert.equal(item.payment, "Not initiated");
  draft.images.push({ uri: "file:///other.jpg" });
  assert.equal(item.images.length, 1);
});
test("assistant provides relevant predefined replies and a fallback", () => {
  assert.match(assistantReply("How do I protect my data?"), /factory reset/);
  assert.match(assistantReply("How is value estimated?"), /sample PKR/);
  assert.match(
    assistantReply("How does pickup work?"),
    /does not book a real collection/,
  );
  assert.match(assistantReply("My battery is swollen"), /Do not charge/);
  assert.match(assistantReply("Can I repair this?"), /technician/);
  assert.match(assistantReply("Hello"), /predefined demo assistant/);
});
const { selectDevicePhotos } = require("../src/services/devicePhotoService");
function pickerMock(overrides = {}) {
  return {
    requestCameraPermissionsAsync: async () => ({ granted: true }),
    requestMediaLibraryPermissionsAsync: async () => ({ granted: true }),
    launchCameraAsync: async () => ({
      canceled: false,
      assets: [{ uri: "file:///camera.jpg", type: "image" }],
    }),
    launchImageLibraryAsync: async () => ({
      canceled: false,
      assets: [{ uri: "file:///gallery.jpg", type: "image" }],
    }),
    ...overrides,
  };
}
test("camera and gallery select actual returned asset URIs", async () => {
  assert.equal(
    (await selectDevicePhotos(pickerMock(), true, [])).photos[0].uri,
    "file:///camera.jpg",
  );
  assert.equal(
    (await selectDevicePhotos(pickerMock(), false, [])).photos[0].uri,
    "file:///gallery.jpg",
  );
});
test("denied permission does not launch camera and offers settings for permanent denial", async () => {
  let launched = false;
  const result = await selectDevicePhotos(
    pickerMock({
      requestCameraPermissionsAsync: async () => ({
        granted: false,
        canAskAgain: false,
      }),
      launchCameraAsync: async () => {
        launched = true;
      },
    }),
    true,
    [],
  );
  assert.equal(result.denied, true);
  assert.match(result.error, /Camera access/);
  assert.equal(launched, false);
});
test("picker cancellation preserves existing images", async () => {
  const existing = [{ uri: "file:///old.jpg" }];
  const result = await selectDevicePhotos(
    pickerMock({ launchImageLibraryAsync: async () => ({ canceled: true }) }),
    false,
    existing,
  );
  assert.equal(result.canceled, true);
  assert.equal(existing.length, 1);
  assert.equal(result.photos, undefined);
});
test("image validation filters oversized files, videos and duplicates, and caps at five", async () => {
  const assets = [
    { uri: "file:///too-large.jpg", fileSize: 16 * 1024 * 1024 },
    { uri: "file:///video.mp4", type: "video" },
    ...Array.from({ length: 8 }, (_, i) => ({
      uri: `file:///${i}.jpg`,
      type: "image",
    })),
    { uri: "file:///0.jpg", type: "image" },
  ];
  const result = await selectDevicePhotos(
    pickerMock({
      launchImageLibraryAsync: async () => ({ canceled: false, assets }),
    }),
    false,
    [],
  );
  assert.equal(result.photos.length, 5);
  assert.equal(new Set(result.photos.map((p) => p.uri)).size, 5);
  assert.match(result.error, /15 MB/);
  assert.ok(
    (await selectDevicePhotos(pickerMock(), false, result.photos)).error,
  );
});
test("gallery receives the remaining slot count and supports limited permission grants", async () => {
  let options;
  await selectDevicePhotos(
    pickerMock({
      requestMediaLibraryPermissionsAsync: async () => ({
        granted: true,
        accessPrivileges: "limited",
      }),
      launchImageLibraryAsync: async (args) => {
        options = args;
        return { canceled: true };
      },
    }),
    false,
    [{ uri: "file:///old.jpg" }],
  );
  assert.equal(options.selectionLimit, 4);
  assert.equal(options.allowsMultipleSelection, true);
  assert.deepEqual(options.mediaTypes, ["images"]);
});
