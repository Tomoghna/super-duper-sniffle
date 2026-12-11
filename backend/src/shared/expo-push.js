const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

export async function sendExpoPushNotifications(database, tokenQuery, queryValues, notification, onInvalidToken) {
  try {
    const { rows } = await database.query(tokenQuery, queryValues);
    const tokens = [...new Set(rows.map(({ token }) => token))];

    for (let offset = 0; offset < tokens.length; offset += 100) {
      const batch = tokens.slice(offset, offset + 100);
      const response = await fetch(EXPO_PUSH_URL, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(batch.map((token) => ({
          to: token,
          sound: "default",
          channelId: "default",
          title: notification.title,
          body: notification.body,
          data: notification.data || {},
        }))),
        signal: AbortSignal.timeout(8000),
      });

      if (!response.ok) {
        console.error(`Expo push delivery failed with HTTP ${response.status}.`);
        continue;
      }

      const payload = await response.json();
      const tickets = Array.isArray(payload.data) ? payload.data : [payload.data];
      for (const [index, ticket] of tickets.entries()) {
        if (ticket?.status !== "error") continue;
        if (ticket.details?.error === "DeviceNotRegistered") {
          await onInvalidToken?.(batch[index]);
        } else {
          console.error("Expo push delivery returned an error:", ticket.message || "Unknown error.");
        }
      }
    }
  } catch (error) {
    console.error("Expo push delivery could not be completed:", error.message);
  }
}
