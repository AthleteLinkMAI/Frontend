import React, { useState } from "react";
import { api, ApiError } from "@/lib/apiClient";

type Violation = "FRAUD" | "OFFENCE";

interface ReportWidgetProps {
    responderId: string;
    activityRequestId: string;
    defaultMessageId?: string;
}

export const ReportWidget: React.FC<ReportWidgetProps> = ({
    responderId,
    activityRequestId,
    defaultMessageId,
}) => {
    const [open, setOpen] = useState(false);
    const [messageId, setMessageId] = useState(defaultMessageId ?? "");
    const [violation, setViolation] = useState<Violation>("OFFENCE");
    const [description, setDescription] = useState("");
    const [sending, setSending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [sent, setSent] = useState(false);

    const canSubmit =
        !sending && messageId.trim().length > 0 && description.trim().length > 0;

    const send = async () => {
        if (!canSubmit) return;
        setSending(true);
        setError(null);
        try {
            await api.post("report", {
                responderId,
                activityRequestId,
                messageId: messageId.trim(),
                violation,
                description: description.trim(),
            });
            setSent(true);
            setOpen(false);
            setMessageId("");
            setDescription("");
            setTimeout(() => setSent(false), 2500);
        } catch (err) {
            const msg =
                err instanceof ApiError
                    ? err.body?.message ?? err.message
                    : "Не удалось отправить жалобу";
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
                    className="w-full rounded-2xl bg-[#7D3030] hover:bg-[#994040] text-white px-4 py-3 shadow-lg text-sm font-medium transition-colors"
                >
                    {sent ? "Жалоба отправлена ✓" : "Пожаловаться"}
                </button>
            ) : (
                <div className="rounded-2xl bg-[#2a2a2a] border border-white/20 p-4 shadow-2xl">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-white text-sm font-medium">Жалоба</span>
                        <button
                            onClick={() => setOpen(false)}
                            className="text-white/60 hover:text-white text-lg leading-none"
                        >
                            ×
                        </button>
                    </div>

                    <label className="block text-white/70 text-xs mb-1">
                        id сообщения
                    </label>
                    <input
                        value={messageId}
                        onChange={(e) => setMessageId(e.target.value)}
                        placeholder="UUID сообщения"
                        className="w-full mb-2 rounded-lg bg-black/40 text-white text-xs p-2 border border-white/20 focus:outline-none focus:border-[#4182F9]"
                    />

                    <label className="block text-white/70 text-xs mb-1">
                        Нарушение
                    </label>
                    <select
                        value={violation}
                        onChange={(e) => setViolation(e.target.value as Violation)}
                        className="w-full mb-2 rounded-lg bg-black/40 text-white text-xs p-2 border border-white/20 focus:outline-none focus:border-[#4182F9]"
                    >
                        <option value="OFFENCE">Оскорбление</option>
                        <option value="FRAUD">Мошенничество</option>
                    </select>

                    <label className="block text-white/70 text-xs mb-1">
                        Описание
                    </label>
                    <textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        rows={3}
                        maxLength={512}
                        placeholder="Что случилось?"
                        className="w-full rounded-lg bg-black/40 text-white text-xs p-2 border border-white/20 focus:outline-none focus:border-[#4182F9] resize-none"
                    />

                    {error && (
                        <p className="text-red-400 text-xs mt-1">{error}</p>
                    )}

                    <button
                        onClick={send}
                        disabled={!canSubmit}
                        className={`mt-2 w-full rounded-xl px-3 py-2 text-sm font-semibold text-white transition-colors ${
                            !canSubmit
                                ? "bg-gray-500 cursor-not-allowed"
                                : "bg-[#7D3030] hover:bg-[#994040]"
                        }`}
                    >
                        {sending ? "Отправка..." : "Отправить жалобу"}
                    </button>
                </div>
            )}
        </div>
    );
};