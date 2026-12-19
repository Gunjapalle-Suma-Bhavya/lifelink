import React, { useState, useRef, useEffect } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useLifeLink } from '../../context/LifeLinkContext';
import { formatDateTime } from '../../utils/helpers';

export function NotificationBell({ onViewAll }) {
  const { currentUser, notifications, markNotificationRead, markAllNotificationsRead } = useLifeLink();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  if (!currentUser) return null;

  const myNotifs = notifications.filter((n) => n.recipientId === currentUser._id);
  const unreadCount = myNotifs.filter((n) => !n.isRead).length;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="relative p-2.5 rounded-xl bg-white border border-[#E7E4DC] text-[#525866] hover:text-[#15171A] hover:border-[#D5D1C8] transition-colors"
        aria-label="Notifications"
      >
        <Bell className="w-4.5 h-4.5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EE4B56] text-white text-[10px] font-bold flex items-center justify-center shadow-sm">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-[#E7E4DC] shadow-2xl z-40 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#EFECE6] bg-[#FAF9F6]">
            <div>
              <p className="text-sm font-bold text-[#15171A]">Notifications</p>
              <p className="text-[11px] text-[#525866]">{unreadCount} unread real-time alerts</p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllNotificationsRead(currentUser._id)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#EE4B56] hover:text-[#D93844]"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-[#F2EFE9]">
            {myNotifs.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#868C98]">No notifications yet.</div>
            ) : (
              myNotifs.slice(0, 6).map((n) => (
                <button
                  key={n._id}
                  type="button"
                  onClick={() => markNotificationRead(n._id)}
                  className={`w-full text-left px-4 py-3 hover:bg-[#FAF9F6] transition-colors ${
                    !n.isRead ? 'bg-[#FFF8F8]' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#EE4B56] uppercase tracking-wide">
                      {n.notificationType}
                    </span>
                    {!n.isRead && <span className="w-2 h-2 rounded-full bg-[#EE4B56] mt-1 shrink-0" />}
                  </div>
                  <p className="text-xs font-semibold text-[#15171A] mt-0.5">{n.title}</p>
                  <p className="text-xs text-[#525866] mt-0.5 line-clamp-2">{n.message}</p>
                  <p className="text-[10px] text-[#868C98] mt-1">{formatDateTime(n.createdAt)}</p>
                </button>
              ))
            )}
          </div>

          {onViewAll && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onViewAll();
              }}
              className="w-full py-2.5 text-xs font-semibold text-center text-[#15171A] bg-[#FAF9F6] border-t border-[#EFECE6] hover:bg-[#F4F2EC]"
            >
              View full notification feed
            </button>
          )}
        </div>
      )}
    </div>
  );
}
