export function assessmentFor(device) {
  const value =
    device.value ||
    { Smartphone: 8500, Laptop: 12000, Tablet: 5400 }[device.category] ||
    8500;
  return {
    value,
    confidence: 94,
    repairability: 72,
    condition: "Fair · signs of wear",
    damage: [
      "Screen surface scratches",
      "Minor frame wear",
      "Battery health requires inspection",
    ],
    breakdown: [
      { label: "Recoverable metals", value: Math.round(value * 0.5) },
      { label: "Reusable components", value: Math.round(value * 0.35) },
      {
        label: "Other recoverable materials",
        value: value - Math.round(value * 0.5) - Math.round(value * 0.35),
      },
    ],
  };
}
export function createSubmission(draft) {
  return {
    ...draft,
    images: [...draft.images],
    id: `EV-${Date.now()}`,
    date: new Date().toISOString(),
    value: assessmentFor(draft).value,
    status: "Assessed",
    payment: "Not initiated",
    stage: 0,
  };
}
export function assistantReply(message) {
  const text = message.toLowerCase();
  if (/data|privacy|reset/.test(text))
    return "Before handing over a device, back up your files, sign out of accounts, remove your SIM and memory card, and perform a factory reset. If the device cannot turn on, tell your collection partner that it still contains personal data.";
  if (/price|value|pkr|money/.test(text))
    return "The amounts in this prototype are sample PKR valuations. A future assessment would consider the model, condition and recoverable materials. A final offer would depend on physical verification.";
  if (/pickup|collect/.test(text))
    return "Open a submission, review its demo offer, then select your address, collection date and time. This prototype saves the schedule locally; it does not book a real collection.";
  if (/battery|swollen|fire/.test(text))
    return "Do not charge, puncture or dismantle a swollen battery. Keep the device away from heat and ask a qualified local e-waste handler about safe collection. Mention the battery condition before arranging transport.";
  if (/repair|broken/.test(text))
    return "Repair or refurbishment can extend a device’s useful life. Our repairability screen shows a sample recommendation. A technician would need to inspect the device before confirming repair costs or safety.";
  return "I can help with preparing a device, understanding sample valuations, collection steps and repair options. This is a predefined demo assistant. Try “How do I protect my data?” or “How does pickup work?”";
}
