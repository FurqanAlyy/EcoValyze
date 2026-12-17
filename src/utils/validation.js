const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const validEmail = (value) => emailPattern.test(value.trim());
export const validPhone = (value) =>
  /^(?:\+92|0)3\d{9}$/.test(value.replace(/[\s-]/g, ""));
export function validateAuth(values, register = false) {
  const errors = {};
  if (!validEmail(values.email || ""))
    errors.email = "Enter a valid email address.";
  if ((values.password || "").length < 8)
    errors.password = "Use at least 8 characters.";
  if (register) {
    if ((values.name || "").trim().length < 2)
      errors.name = "Enter your full name.";
    if (!validPhone(values.phone || ""))
      errors.phone = "Use a Pakistani number, e.g. 0300 1234567.";
    if (values.confirm !== values.password)
      errors.confirm = "Passwords do not match.";
  }
  return errors;
}
export function validateDevice(values) {
  const errors = {};
  if (!values.brand?.trim()) errors.brand = "Enter the device brand.";
  if (!values.model?.trim()) errors.model = "Enter the device model.";
  if (!values.storage) errors.storage = "Choose a storage capacity or Unknown.";
  return errors;
}
export function validatePickup(address, date, time) {
  if (address.trim().length < 15)
    return "Enter a complete street address, area and city (at least 15 characters).";
  if (!date || !time) return "Choose a collection date and time window.";
  return "";
}
export const pkr = (amount) => `PKR ${Number(amount).toLocaleString("en-PK")}`;
export const dateLabel = (value) =>
  new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
