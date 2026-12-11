export async function notifyMember(database, notification) {
  const result = await database.query(
    `INSERT INTO members.notifications (
       member_id, type, title, body, data, source_key
     ) VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (source_key) DO NOTHING
     RETURNING id`,
    [
      notification.memberId,
      notification.type,
      notification.title,
      notification.body,
      notification.data || {},
      notification.sourceKey || null,
    ],
  );
  if (!result.rowCount) return;

  const { rows } = await database.query(
    "SELECT token FROM members.push_tokens WHERE member_id = $1",
    [notification.memberId],
  );
  if (!rows.length) return;

  const messages = rows.map(({ token }) => ({
    to: token,
    sound: "default",
    title: notification.title,
    body: notification.body,
    data: notification.data || {},
  }));
  void fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(messages),
    signal: AbortSignal.timeout(8000),
  }).then(async (response) => {
    if (!response.ok) {
      console.error(`Expo push delivery failed with HTTP ${response.status}.`);
      return;
    }
    const payload = await response.json();
    const failures = (payload.data || []).filter((ticket) => ticket.status === "error");
    if (failures.length) console.error("Expo push delivery returned errors:", failures);
  }).catch((error) => {
    console.error("Expo push delivery could not be completed:", error.message);
  });
}
