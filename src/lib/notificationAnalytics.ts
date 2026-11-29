// Notification analytics (as the mobile app's lib/notificationAnalytics.ts,
// phase 2): tell the backend when a student opens an item from the
// Notifications list. The backend works out the category from the
// notification id and records each once. Fire-and-forget. The web has no
// push notifications, so there are no push-tap events here.
import api from "@/api/axios";

export function reportNotificationEvent(body: { event: "inbox_open"; notificationId?: string }): void {
  if (!body.notificationId) return;
  api.post("/notifications/events", { ...body, platform: "web" }).catch(() => {
    /* analytics only */
  });
}
