import React, { useState } from "react";
import { View, Text } from "react-native";
import {
  Screen,
  Title,
  Body,
  Caption,
  Button,
  Field,
  Header,
  Icon,
  Card,
  DemoNote,
  s,
} from "../../components/UI";
import { colors as c } from "../../constants/theme";
import { useApp } from "../../context/AppContext";
import { validateAuth, validEmail } from "../../utils/validation";
export function LoginScreen({ navigation }) {
  const { login } = useApp();
  const [values, setValues] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  async function submit(demo = false) {
    const data = demo
      ? { email: "ayesha@example.com", password: "EcoValyze123" }
      : values;
    const next = validateAuth(data);
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      await login(data.email, data.password);
    } catch (e) {
      setErrors({ form: e.message });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Screen>
      <View style={[s.row, { justifyContent: "flex-start", marginTop: 12 }]}>
        <View style={s.iconTile}>
          <Icon name="leaf" size={28} />
        </View>
        <Text style={s.heading}>
          EcoValyze<Text style={{ color: c.emerald }}>.</Text>
        </Text>
      </View>
      <View style={[s.hero, { marginTop: 12, paddingVertical: 30 }]}>
        <Caption style={{ color: "#BDE4C8", letterSpacing: 2 }}>
          LESS WASTE. MORE POSSIBILITY.
        </Caption>
        <Title style={[s.white, { fontSize: 35 }]}>
          Your old tech.{"\n"}A new beginning.
        </Title>
        <Body style={{ color: "#D0E7D7" }}>
          Turn unused electronics into value — for you and the planet.
        </Body>
        <View style={s.row}>
          <Icon name="phone-portrait-outline" size={55} color="#C7EBD1" />
          <Icon name="arrow-forward" color="#BDE4C8" />
          <Icon name="leaf-outline" size={50} color="#C7EBD1" />
        </View>
      </View>
      <View style={{ gap: 5 }}>
        <Title>Welcome back</Title>
        <Body>A little action. A lasting impact.</Body>
      </View>
      <Field
        label="Email address"
        placeholder="you@example.com"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        value={values.email}
        onChangeText={(email) => setValues({ ...values, email })}
        error={errors.email}
      />
      <Field
        label="Password"
        placeholder="At least 8 characters"
        password
        autoComplete="current-password"
        value={values.password}
        onChangeText={(password) => setValues({ ...values, password })}
        error={errors.password}
      />
      <Button
        title="Forgot password?"
        variant="ghost"
        onPress={() => navigation.navigate("ForgotPassword")}
        style={{ alignSelf: "flex-end", minHeight: 44, paddingVertical: 4 }}
      />
      {errors.form && (
        <Text accessibilityRole="alert" style={s.error}>
          {errors.form}
        </Text>
      )}
      <Button
        title="Sign in"
        icon="arrow-forward"
        loading={busy}
        onPress={() => submit()}
      />
      <Button
        title="Explore the demo"
        variant="secondary"
        disabled={busy}
        onPress={() => submit(true)}
      />
      <Button
        title="New here? Create an account"
        variant="ghost"
        onPress={() => navigation.navigate("Register")}
      />
      <Caption style={{ textAlign: "center" }}>
        Frontend preview · Accounts live in memory for this app session.
      </Caption>
    </Screen>
  );
}
export function RegisterScreen({ navigation }) {
  const { register } = useApp();
  const [values, setValues] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirm: "",
  });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  async function submit() {
    const next = validateAuth(values, true);
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      await register(values);
    } catch (e) {
      setErrors({ form: e.message });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Screen>
      <Header title="Join the change" navigation={navigation} />
      <Title>Good for you.{"\n"}Better for the planet.</Title>
      <Body>
        Create your EcoValyze account to start your recycling journey.
      </Body>
      {[
        {
          key: "name",
          label: "Full name",
          placeholder: "Ayesha Khan",
          autoComplete: "name",
        },
        {
          key: "email",
          label: "Email address",
          placeholder: "you@example.com",
          keyboardType: "email-address",
          autoCapitalize: "none",
          autoComplete: "email",
        },
        {
          key: "phone",
          label: "Phone number",
          placeholder: "0300 1234567",
          keyboardType: "phone-pad",
          autoComplete: "tel",
        },
        {
          key: "password",
          label: "Password",
          placeholder: "At least 8 characters",
          password: true,
        },
        {
          key: "confirm",
          label: "Confirm password",
          placeholder: "Re-enter your password",
          password: true,
        },
      ].map(({ key, ...props }) => (
        <Field
          key={key}
          {...props}
          value={values[key]}
          onChangeText={(value) => setValues({ ...values, [key]: value })}
          error={errors[key]}
        />
      ))}
      {errors.form && (
        <Text accessibilityRole="alert" style={s.error}>
          {errors.form}
        </Text>
      )}
      <DemoNote text="Local demo account. Use a sample password; account data resets when the app restarts." />
      <Button title="Create account" loading={busy} onPress={submit} />
      <Button
        title="Already a member? Sign in"
        variant="ghost"
        onPress={() => navigation.goBack()}
      />
    </Screen>
  );
}
export function ForgotPasswordScreen({ navigation }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  return (
    <Screen>
      <Header title="Reset password" navigation={navigation} />
      <View style={[s.iconTile, { width: 72, height: 72 }]}>
        <Icon
          name={sent ? "mail-open-outline" : "lock-closed-outline"}
          size={34}
        />
      </View>
      <Title>{sent ? "Recovery preview" : "Forgot your password?"}</Title>
      <Body>
        {sent
          ? "This is the confirmation you would see after requesting a reset. No email has been sent in this frontend demo."
          : "It happens. Enter your email to preview the recovery flow."}
      </Body>
      {sent ? (
        <Card>
          <Text style={s.label}>{email.trim()}</Text>
          <Body>
            A connected authentication service will send a secure reset link
            here.
          </Body>
          <Button
            title="Back to sign in"
            onPress={() => navigation.popToTop()}
          />
          <Button
            title="Use a different email"
            variant="ghost"
            onPress={() => setSent(false)}
          />
        </Card>
      ) : (
        <>
          <Field
            label="Email address"
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
            error={error}
          />
          <Button
            title="Request reset link"
            onPress={() => {
              if (!validEmail(email)) setError("Enter a valid email address.");
              else {
                setError("");
                setSent(true);
              }
            }}
          />
        </>
      )}
    </Screen>
  );
}
