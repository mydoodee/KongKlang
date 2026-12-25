"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { StateView } from "@/components/ui/state-view";
import { formatDateTime } from "@/lib/utils";
import type { NotificationDTO } from "@/modules/notifications/notifications.service";

interface NotificationsCenterProps {
  notifications: NotificationDTO[];
  timezone: string;
}

export function NotificationsCenter({
  notifications,
  timezone,
}: NotificationsCenterProps) {
  const router = useRouter();
  const [markingAll, setMarkingAll] = React.useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  async function handleReadAll() {
    setMarkingAll(true);
    try {
      await fetch("/api/v1/notifications/read-all", { method: "POST" });
      router.refresh();
    } finally {
      setMarkingAll(false);
    }
  }

  async function handleOpen(item: NotificationDTO) {
    if (!item.isRead) {
      await fetch(`/api/v1/notifications/${item.id}/read`, { method: "POST" });
    }
    if (item.linkUrl) {
      router.push(item.linkUrl);
    }
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge variant={unreadCount > 0 ? "primary" : "neutral"}>
            ยังไม่อ่าน {unreadCount} รายการ
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="md"
            onClick={() => router.refresh()}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            รีเฟรช
          </Button>
          {unreadCount > 0 ? (
            <Button
              variant="secondary"
              size="md"
              loading={markingAll}
              onClick={handleReadAll}
            >
              <CheckCheck className="h-4 w-4" aria-hidden="true" />
              อ่านทั้งหมด
            </Button>
          ) : null}
        </div>
      </div>

      {notifications.length === 0 ? (
        <StateView
          kind="empty"
          title="ยังไม่มีการแจ้งเตือน"
          description="เมื่อมีรายการเงินเข้า–ออก คำขออนุมัติ ยอดเงินต่ำกว่าเกณฑ์ หรือการชำระคืน ระบบจะแจ้งเตือนที่นี่"
        />
      ) : (
        <div className="space-y-2.5">
          {notifications.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleOpen(item)}
              className="block w-full text-left cursor-pointer"
            >
              <Card
                className={
                  item.isRead
                    ? "opacity-80 hover:border-[#D96C91]/40"
                    : "border-[#D96C91]/45 bg-[#FFF9FA] hover:border-[#D96C91]"
                }
              >
                <CardContent className="flex items-start gap-3 p-4">
                  <div
                    className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      item.isRead
                        ? "bg-[#F0E4E8]/60 text-[#82747A]"
                        : "bg-[#FBE8EF] text-[#D96C91]"
                    }`}
                  >
                    <Bell className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-[#382D32]">
                        {item.title}
                      </p>
                      {!item.isRead ? (
                        <span className="h-2.5 w-2.5 rounded-full bg-[#D96C91]" />
                      ) : null}
                    </div>
                    <p className="mt-1 text-sm text-[#82747A]">{item.body}</p>
                    <p className="mt-1.5 text-xs text-[#82747A]/80">
                      {formatDateTime(item.createdAt, "th", timezone)}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
