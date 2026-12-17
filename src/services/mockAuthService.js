import { demoUser } from "../data/mockData";
// Session-memory only. Never send or persist passwords. Replace this boundary with an auth API.
const accounts = new Map([
  ["ayesha@example.com", { user: demoUser, password: "EcoValyze123" }],
]);
const pause = () => new Promise((resolve) => setTimeout(resolve, 350));
export async function login(email, password) {
  await pause();
  const account = accounts.get(email.trim().toLowerCase());
  if (!account || account.password !== password)
    throw new Error(
      "Email or password is incorrect. Try the demo account or create an account.",
    );
  return { ...account.user };
}
export async function register(values) {
  await pause();
  const email = values.email.trim().toLowerCase();
  if (accounts.has(email))
    throw new Error("This email already has an account. Please sign in.");
  const user = {
    id: `user-${Date.now()}`,
    name: values.name.trim(),
    email,
    phone: values.phone.trim(),
    city: "",
  };
  accounts.set(email, { user, password: values.password });
  return user;
}
export function updateAccount(user, changes) {
  const email = changes.email.trim().toLowerCase();
  if (email !== user.email && accounts.has(email))
    throw new Error("This email belongs to another local account.");
  const account = accounts.get(user.email);
  const updated = { ...user, ...changes, email };
  accounts.delete(user.email);
  accounts.set(email, { ...account, user: updated });
  return updated;
}
