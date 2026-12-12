import { sendExpoPushNotifications } from "./expo-push.js";
import { sendNotificationEmails } from "./email.js";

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

  void sendExpoPushNotifications(
    database,
    `SELECT tokens.token
     FROM members.push_tokens tokens
     JOIN members.members members ON members.id = tokens.member_id
     WHERE tokens.member_id = $1 AND members.archived_at IS NULL`,
    [notification.memberId],
    notification,
    (token) => database.query(
      "DELETE FROM members.push_tokens WHERE member_id = $1 AND token = $2",
      [notification.memberId, token],
    ),
  );
  void sendNotificationEmails(
    database,
    "SELECT email FROM members.members WHERE id = $1 AND archived_at IS NULL",
    [notification.memberId],
    notification,
  );
}
