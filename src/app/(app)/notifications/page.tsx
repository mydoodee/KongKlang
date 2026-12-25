import type { Metadata } from "next";
import { NotificationsCenter } from "@/components/notifications/notifications-center";
import { requirePageUser } from "@/modules/auth/auth.guard";
import { createNotificationsService } from "@/modules/notifications/notifications.service";

export const metadata: Metadata = {
  title: "กิจกรรมและการแจ้งเตือน",
};

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const user = await requirePageUser();
  const items = await createNotificationsService().listUserNotifications(user.id);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#382D32]">
          กิจกรรมและการแจ้งเตือน
        </h1>
        <p className="mt-1 text-sm text-[#82747A]">
          ติดตามรายการเงินเข้า–ออก คำขออนุมัติ ยอดเงินต่ำ และการชำระคืนล่าสุด
        </p>
      </div>

      <NotificationsCenter notifications={items} timezone={user.timezone} />
    </div>
  );
}
