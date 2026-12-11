export async function notifyAdmins(database, notification) {
  try {
    await database.query(
      `INSERT INTO identity.admin_notifications (
         admin_id, type, title, body, data, source_key
       )
       SELECT id, $1, $2, $3, $4, $5
       FROM identity.admin_users
       WHERE role IN ('admin', 'trainer')
       ON CONFLICT (admin_id, source_key) DO NOTHING`,
      [
        notification.type,
        notification.title,
        notification.body,
        notification.data || {},
        notification.sourceKey,
      ],
    );
  } catch (error) {
    console.error("Could not save an admin notification:", error.message);
  }
}
