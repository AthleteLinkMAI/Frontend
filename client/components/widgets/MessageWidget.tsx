import React, { useState } from "react";
import { api, ApiError } from "@/lib/apiClient";

type Mode = "private" | "activity-request";

interface MessageWidgetProps {
    targetId: string;
    mode?: Mode;
    label?: string;
}

export const MessageWidget: React.FC<MessageWidgetProps> = ({
    targetId,
    mode = "private",
    label,
}) => {
    const [open, setOpen] = useState(false);
    const [text, setText] = useState("");
    const [sending, setSending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [sent, setSent] = useState(false);

    const title =
        label ?? (mode === "private" ? "Написать пользователю" : "Написать в заявку");

    const send = async () => {
        if (!text.trim()) return;
        setSending(true);
        setError(null);
        try {
            if (mode === "private") {
                await api.post("message/private", {
                    recipientId: targetId,
                    message: text.trim(),
                });
            } else {
                await api.post("message/activity-request", {
                    activityRequestId: targetId,
                    message: text.trim(),
                });
            }
            setText("");
            setSent(true);
            setOpen(false);
            setTimeout(() => setSent(false), 2500);
        } catch (err) {
            const msg =
                err instanceof ApiError
                    ? err.body?.message ?? err.message
                    : "Не удалось отправить сообщение";
            setError(msg);
        } finally {
            setSending(false);
        }
    };

    return (
        <div className="w-[320px]">
            {!open ? (
                <button
                    onClick={() => setOpen(true)}
                    className="w-full rounded-2xl bg-[#304A7D] hover:bg-[#3d5a94] text-white px-4 py-3 shadow-lg text-sm font-medium transition-colors"
                >
                    {sent ? "Отправлено ✓" : title}
                </button>
            ) : (
                <div className="rounded-2xl bg-[#2a2a2a] border border-white/20 p-4 shadow-2xl">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-white text-sm font-medium">{title}</span>
                        <button
                            onClick={() => setOpen(false)}
                            className="text-white/60 hover:text-white text-lg leading-none"
                        >
                            ×
                        </button>
                    </div>
                    <textarea
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        maxLength={512}
                        rows={3}
                        placeholder="Введите сообщение (до 512 символов)"
                        className="w-full rounded-xl bg-black/40 text-white text-sm p-2 border border-white/20 focus:outline-none focus:border-[#4182F9] resize-none"
                    />
                    <div className="flex justify-between items-center mt-2 text-xs text-white/50">
                        <span>{text.length}/512</span>
                        <span>
                            {error ? <span className="text-red-400">{error}</span> : null}
                        </span>
                    </div>
                    <button
                        onClick={send}
                        disabled={sending || !text.trim()}
                        className={`mt-2 w-full rounded-xl px-3 py-2 text-sm font-semibold text-white transition-colors ${
                            sending || !text.trim()
                                ? "bg-gray-500 cursor-not-allowed"
                                : "bg-[#4182F9] hover:bg-[#3571e8]"
                        }`}
                    >
                        {sending ? "Отправка..." : "Отправить"}
                    </button>
                </div>
            )}
        </div>
    );
};