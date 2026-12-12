import { sendExpoPushNotifications } from "./expo-push.js";
import { sendNotificationEmails } from "./email.js";

export async function notifyAdmins(database, notification) {
  try {
    const result = await database.query(
      `INSERT INTO identity.admin_notifications (
         admin_id, type, title, body, data, source_key
       )
       SELECT id, $1, $2, $3, $4, $5
       FROM identity.admin_users
       WHERE role IN ('admin', 'trainer')
       ON CONFLICT (admin_id, source_key) DO NOTHING
       RETURNING admin_id`,
      [
        notification.type,
        notification.title,
        notification.body,
        notification.data || {},
        notification.sourceKey,
      ],
    );
    if (result.rowCount) {
      const adminIds = result.rows.map(({ admin_id }) => admin_id);
      void sendExpoPushNotifications(
        database,
        "SELECT token FROM identity.admin_push_tokens WHERE admin_id = ANY($1::uuid[])",
        [adminIds],
        notification,
        (token) => database.query(
          "DELETE FROM identity.admin_push_tokens WHERE token = $1",
          [token],
        ),
      );
      void sendNotificationEmails(
        database,
        "SELECT email FROM identity.admin_users WHERE id = ANY($1::uuid[])",
        [adminIds],
        notification,
      );
    }
  } catch (error) {
    console.error("Could not save an admin notification:", error.message);
  }
}
