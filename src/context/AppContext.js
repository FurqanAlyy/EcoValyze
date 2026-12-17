import React, { createContext, useContext, useState } from "react";
import { mockSubmissions, mockNotifications } from "../data/mockData";
import * as auth from "../services/mockAuthService";
import { createSubmission } from "../services/mockSubmissionService";
const Context = createContext(null);
export const blankDraft = () => ({
  category: "Smartphone",
  brand: "",
  model: "",
  storage: "",
  notes: "",
  images: [],
});
export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [draft, setDraft] = useState(blankDraft);
  const [sessions, setSessions] = useState({});
  const [messages, setMessages] = useState([
    {
      id: "welcome",
      role: "assistant",
      text: "Assalam-o-Alaikum! I’m your recycling guide. Let’s give your electronics a thoughtful next chapter. What would you like to know?",
    },
  ]);
  function beginSession(next) {
    const saved = sessions[next.id];
    setSubmissions(
      saved?.submissions || (next.id === "demo" ? mockSubmissions : []),
    );
    setNotifications(
      saved?.notifications || (next.id === "demo" ? mockNotifications : []),
    );
    setUser(next);
  }
  function logout() {
    setSessions((previous) => ({
      ...previous,
      [user.id]: { submissions, notifications },
    }));
    setUser(null);
    setDraft(blankDraft());
    setSubmissions([]);
    setNotifications([]);
    setMessages([
      {
        id: "welcome",
        role: "assistant",
        text: "Assalam-o-Alaikum! How can I help you recycle thoughtfully?",
      },
    ]);
  }
  function addSubmission() {
    const item = createSubmission(draft);
    setSubmissions((previous) => [item, ...previous]);
    setDraft(blankDraft());
    setNotifications((previous) => [
      {
        id: `n-${item.id}`,
        title: "Demo assessment ready",
        body: `${item.brand} ${item.model} · explore your sample results.`,
        date: "Just now",
        icon: "sparkles-outline",
        read: false,
        submissionId: item.id,
      },
      ...previous,
    ]);
    return item;
  }
  function schedule(id, pickup) {
    setSubmissions((previous) =>
      previous.map((item) =>
        item.id === id
          ? {
              ...item,
              pickup,
              status: "Scheduled",
              stage: 1,
              payment: "Pending",
            }
          : item,
      ),
    );
    setNotifications((previous) => [
      {
        id: `pickup-${Date.now()}`,
        title: "Demo collection scheduled",
        body: "Your preferred date and address have been saved locally.",
        icon: "bicycle-outline",
        date: "Just now",
        read: false,
        submissionId: id,
      },
      ...previous,
    ]);
  }
  const value = {
    user,
    draft,
    setDraft,
    submissions,
    notifications,
    setNotifications,
    messages,
    setMessages,
    addSubmission,
    schedule,
    login: async (email, password) =>
      beginSession(await auth.login(email, password)),
    register: async (values) => beginSession(await auth.register(values)),
    updateProfile: (changes) => setUser(auth.updateAccount(user, changes)),
    logout,
    decline: (id) =>
      setSubmissions((previous) =>
        previous.map((item) =>
          item.id === id
            ? {
                ...item,
                status: "Declined",
                payment: "Not initiated",
                stage: 0,
                pickup: undefined,
              }
            : item,
        ),
      ),
  };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export const useApp = () => useContext(Context);
