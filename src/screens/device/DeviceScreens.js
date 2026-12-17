import React, { useState } from "react";
import { View, Text, Pressable, Image, Linking } from "react-native";
import * as ImagePicker from "expo-image-picker";
import {
  Screen,
  Header,
  Title,
  Body,
  Caption,
  Button,
  Field,
  Card,
  Icon,
  IconButton,
  Chip,
  Badge,
  DemoNote,
  DeviceArt,
  s,
} from "../../components/UI";
import { colors as c } from "../../constants/theme";
import { categories } from "../../data/mockData";
import { useApp } from "../../context/AppContext";
import { validateDevice } from "../../utils/validation";
import { selectDevicePhotos } from "../../services/devicePhotoService";
function Steps({ step }) {
  return (
    <View style={{ gap: 9 }}>
      <View style={s.row}>
        <Caption>DEVICE SUBMISSION</Caption>
        <Caption>Step {step} of 4</Caption>
      </View>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {[1, 2, 3, 4].map((n) => (
          <View
            key={n}
            style={{
              flex: 1,
              height: 4,
              borderRadius: 4,
              backgroundColor: n <= step ? c.emerald : c.border,
            }}
          />
        ))}
      </View>
    </View>
  );
}
export function CategoryScreen({ navigation }) {
  const { draft, setDraft } = useApp();
  return (
    <Screen>
      <Header title="Give tech a second life" />
      <Steps step={1} />
      <View style={{ gap: 8 }}>
        <Title>What are you{"\n"}passing on?</Title>
        <Body>Start with your device. We’ll guide you through the rest.</Body>
      </View>
      {categories.map((category) => (
        <Pressable
          key={category.name}
          accessibilityRole="radio"
          accessibilityState={{ checked: draft.category === category.name }}
          onPress={() =>
            setDraft((previous) =>
              previous.category === category.name
                ? previous
                : {
                    ...previous,
                    category: category.name,
                    brand: "",
                    model: "",
                    storage: "",
                  },
            )
          }
        >
          <Card
            style={{
              borderColor:
                draft.category === category.name ? c.primary : c.border,
              backgroundColor:
                draft.category === category.name ? "#F0F7EF" : "white",
              padding: 22,
            }}
          >
            <View style={s.row}>
              <View style={s.iconTile}>
                <Icon name={category.icon} size={32} />
              </View>
              <Icon
                name={
                  draft.category === category.name
                    ? "radio-button-on"
                    : "radio-button-off"
                }
                size={22}
              />
            </View>
            <Text style={s.heading}>{category.name}</Text>
            <Body>{category.detail}</Body>
            <Caption>{category.note}</Caption>
          </Card>
        </Pressable>
      ))}
      <Button
        title="Continue"
        icon="arrow-forward"
        onPress={() => navigation.navigate("DeviceDetails")}
      />
      <Caption style={{ textAlign: "center" }}>
        Smartphones first. Laptop and tablet flows are previews.
      </Caption>
    </Screen>
  );
}
export function DeviceDetailsScreen({ navigation, route }) {
  const { draft, setDraft } = useApp();
  const [errors, setErrors] = useState({});
  const update = (key, value) =>
    setDraft((previous) => ({ ...previous, [key]: value }));
  function next() {
    const e = validateDevice(draft);
    setErrors(e);
    if (!Object.keys(e).length) {
      if (route.params?.editing) navigation.goBack();
      else navigation.navigate("DeviceImages");
    }
  }
  return (
    <Screen>
      <Header title="Device details" navigation={navigation} />
      <Steps step={2} />
      <Title>Tell us a little more.</Title>
      <View style={s.row}>
        <Badge>{draft.category}</Badge>
        <Caption>Fields marked * are required</Caption>
      </View>
      <Field
        label="Brand *"
        placeholder={draft.category === "Laptop" ? "e.g. Dell" : "e.g. Samsung"}
        value={draft.brand}
        onChangeText={(v) => update("brand", v)}
        error={errors.brand}
        maxLength={50}
      />
      <Field
        label="Model *"
        placeholder={
          draft.category === "Laptop" ? "e.g. Latitude 5400" : "e.g. Galaxy S21"
        }
        value={draft.model}
        onChangeText={(v) => update("model", v)}
        error={errors.model}
        maxLength={80}
      />
      <View style={{ gap: 10 }}>
        <Text style={s.label}>Storage capacity *</Text>
        <View style={s.wrap}>
          {[
            "32 GB",
            "64 GB",
            "128 GB",
            "256 GB",
            "512 GB",
            "1 TB",
            "Unknown",
          ].map((value) => (
            <Chip
              key={value}
              title={value}
              selected={draft.storage === value}
              onPress={() => update("storage", value)}
            />
          ))}
        </View>
        {errors.storage && <Text style={s.error}>{errors.storage}</Text>}
      </View>
      <Field
        label="Anything we should know?"
        placeholder="Does it turn on? Any damage, battery issues or missing parts?"
        multiline
        maxLength={500}
        value={draft.notes}
        onChangeText={(v) => update("notes", v)}
      />
      <Caption>{draft.notes.length}/500 · Optional</Caption>
      <DemoNote text="You don't need to know everything. Choose Unknown if you're unsure about storage." />
      <Button
        title={route.params?.editing ? "Save details" : "Continue to photos"}
        icon="arrow-forward"
        onPress={next}
      />
    </Screen>
  );
}
export function DeviceImagesScreen({ navigation, route }) {
  const { draft, setDraft } = useApp();
  const [error, setError] = useState("");
  const [denied, setDenied] = useState(false);
  const [busy, setBusy] = useState(false);
  async function pick(camera) {
    setError("");
    setDenied(false);
    if (draft.images.length >= 5) {
      setError("You can add up to 5 photos. Remove one to add another.");
      return;
    }
    setBusy(true);
    try {
      const result = await selectDevicePhotos(
        ImagePicker,
        camera,
        draft.images,
      );
      if (result.error) setError(result.error);
      if (result.denied) setDenied(true);
      if (result.photos)
        setDraft((previous) => ({ ...previous, images: result.photos }));
    } catch (e) {
      setError(
        "Could not open the image picker. Check permissions and try again on your device.",
      );
    } finally {
      setBusy(false);
    }
  }
  function next() {
    if (!draft.images.length) {
      setError("Add at least one clear photo to continue.");
      return;
    }
    if (route.params?.editing) navigation.goBack();
    else navigation.navigate("Review");
  }
  return (
    <Screen>
      <Header title="Device photos" navigation={navigation} />
      <Steps step={3} />
      <Title>A clearer picture.{"\n"}A better beginning.</Title>
      <Body>
        Add 1–5 photos showing the front, back and any damage. Maximum 15 MB per
        photo.
      </Body>
      <Card
        style={{
          borderStyle: "dashed",
          borderColor: "#A3B8A8",
          alignItems: "center",
          paddingVertical: 28,
        }}
      >
        <View style={[s.iconTile, { width: 72, height: 72, borderRadius: 24 }]}>
          <Icon name="camera-outline" size={34} />
        </View>
        <Text style={s.heading}>Let your device be seen</Text>
        <Caption>Use natural light and a plain background.</Caption>
        <View style={{ width: "100%", gap: 10 }}>
          <Button
            title="Take a photo"
            icon="camera-outline"
            loading={busy}
            onPress={() => pick(true)}
          />
          <Button
            title="Choose from gallery"
            icon="images-outline"
            variant="secondary"
            disabled={busy}
            onPress={() => pick(false)}
          />
        </View>
      </Card>
      {error && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
      {denied && (
        <Button
          title="Open app settings"
          variant="secondary"
          onPress={() =>
            Linking.openSettings().catch(() =>
              setError(
                "Open your device settings and enable camera or photo permissions.",
              ),
            )
          }
        />
      )}
      <View style={s.row}>
        <Text style={s.label}>Your photos</Text>
        <Caption>{draft.images.length}/5 added</Caption>
      </View>
      <View style={s.wrap}>
        {draft.images.map((photo, i) => (
          <View
            key={photo.uri}
            style={{
              width: "47%",
              aspectRatio: 1,
              borderRadius: 18,
              overflow: "hidden",
              backgroundColor: c.pale,
            }}
          >
            <Image
              source={{ uri: photo.uri }}
              accessibilityLabel={`Device photo ${i + 1}`}
              style={{ width: "100%", height: "100%" }}
            />
            <View style={{ position: "absolute", top: 6, right: 6 }}>
              <IconButton
                name="close"
                label={`Remove photo ${i + 1}`}
                onPress={() =>
                  setDraft((previous) => ({
                    ...previous,
                    images: previous.images.filter((p) => p.uri !== photo.uri),
                  }))
                }
              />
            </View>
          </View>
        ))}
      </View>
      <Card>
        {[
          "Include the whole device in the frame.",
          "Show cracks, dents and scratches clearly.",
          "Keep personal information out of your photos.",
        ].map((text) => (
          <View key={text} style={{ flexDirection: "row", gap: 10 }}>
            <Icon name="checkmark-circle-outline" size={19} />
            <Caption style={{ flex: 1 }}>{text}</Caption>
          </View>
        ))}
      </Card>
      <Button
        title={route.params?.editing ? "Save photos" : "Review submission"}
        icon="arrow-forward"
        onPress={next}
        disabled={busy}
      />
    </Screen>
  );
}
export function ReviewScreen({ navigation }) {
  const { draft, addSubmission } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function submit() {
    if (busy) return;
    if (Object.keys(validateDevice(draft)).length || !draft.images.length) {
      setError("Complete your device details and add at least one photo.");
      return;
    }
    setBusy(true);
    const item = addSubmission();
    navigation.reset({
      index: 1,
      routes: [
        { name: "Main", params: { screen: "Activity" } },
        { name: "Assessment", params: { id: item.id, submitted: true } },
      ],
    });
  }
  return (
    <Screen>
      <Header title="Review submission" navigation={navigation} />
      <Steps step={4} />
      <Title>Ready for its{"\n"}next chapter?</Title>
      <Body>
        Take a moment to check your details before creating a local submission.
      </Body>
      <Card>
        <View style={s.row}>
          <DeviceArt category={draft.category} />
          <View style={{ flex: 1 }}>
            <Text style={s.heading}>
              {draft.brand} {draft.model}
            </Text>
            <Caption>
              {draft.category} · {draft.storage}
            </Caption>
          </View>
        </View>
        <View style={s.divider} />
        <Body>{draft.notes || "No additional notes."}</Body>
        <Button
          title="Edit device details"
          variant="ghost"
          icon="create-outline"
          onPress={() =>
            navigation.navigate("DeviceDetails", { editing: true })
          }
        />
      </Card>
      <View style={s.row}>
        <Text style={s.heading}>Device photos</Text>
        <Button
          title="Edit"
          variant="ghost"
          onPress={() => navigation.navigate("DeviceImages", { editing: true })}
        />
      </View>
      <View style={s.wrap}>
        {draft.images.map((photo, i) => (
          <Image
            key={photo.uri}
            source={{ uri: photo.uri }}
            accessibilityLabel={`Device photo ${i + 1}`}
            style={{ width: 90, height: 100, borderRadius: 16 }}
          />
        ))}
      </View>
      <DemoNote text="Photos stay on your device. Submitting generates a fixed sample assessment, not an AI prediction. No images are uploaded." />
      {error && <Text style={s.error}>{error}</Text>}
      <Button
        title="Submit for demo assessment"
        icon="sparkles-outline"
        loading={busy}
        onPress={submit}
      />
      <Caption style={{ textAlign: "center" }}>
        No commitment. You choose what happens next.
      </Caption>
    </Screen>
  );
}
