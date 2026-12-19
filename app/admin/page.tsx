"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, RotateCcw, ShieldAlert, Trash2 } from "lucide-react";
import { AuthGate } from "@/components/AuthGate";
import { EmptyState } from "@/components/EmptyState";
import { isCurrentUserAdmin, listAdminReports, moderateContent, reviewReport } from "@/lib/data";
import { useLanguage } from "@/lib/i18n";
import type { AdminReportRow, ReportTargetType } from "@/lib/types";

export default function AdminPage() {
  const { t, locale } = useLanguage();
  const formatter = new Intl.DateTimeFormat(locale, { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  const [isAdmin, setIsAdmin] = useState(false);
  const [reports, setReports] = useState<AdminReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  const loadAdmin = useCallback(async () => {
    setLoading(true);
    setMessage(null);

    try {
      const allowed = await isCurrentUserAdmin();
      setIsAdmin(allowed);
      setReports(allowed ? await listAdminReports() : []);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("加载失败，请重试。"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadAdmin();
  }, [loadAdmin]);

  async function handleModeration(targetType: ReportTargetType, targetId: string, action: "fold" | "delete" | "restore", banUser = false) {
    setMessage(null);
    try {
      await moderateContent({
        targetType,
        targetId,
        action,
        banUser,
        reason: banUser ? t("内容违反社区规则，账号已被暂时限制。") : t("内容已由站点管理者处理。")
      });
      await loadAdmin();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("操作失败，请重试。"));
    }
  }

  async function markReport(reportId: string, status: "reviewed" | "dismissed") {
    setMessage(null);
    try {
      await reviewReport(reportId, status);
      await loadAdmin();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("操作失败，请重试。"));
    }
  }

  return (
    <AuthGate>
      <main className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
        <Link href="/" scroll={false} className="mb-4 inline-flex items-center gap-2 rounded-md px-2 py-1 text-sm font-medium text-overlay/75 hover:bg-overlay/10 hover:text-overlay">
          <ArrowLeft size={16} aria-hidden="true" />
          {t("返回广场")}
        </Link>

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-overlay">{t("内容审核")}</h1>
          </div>
          {isAdmin ? (
            <button
              type="button"
              onClick={loadAdmin}
              className="inline-flex items-center gap-2 rounded-md border border-ink/10 bg-panel px-3 py-2 text-sm font-semibold text-ink/70 hover:bg-mist"
            >
              <RotateCcw size={16} aria-hidden="true" />
              {t("刷新")}
            </button>
          ) : null}
        </div>

        {loading ? <p className="text-sm text-overlay/70">{t("加载中...")}</p> : null}
        {message ? <p className="mb-4 rounded-md bg-clay/10 p-3 text-sm text-clay">{message}</p> : null}

        {!loading && !isAdmin ? (
          <div className="rounded-md border border-ink/10 bg-panel/90 p-5 shadow-soft">
            <div className="flex items-center gap-2 font-semibold text-ink">
              <ShieldAlert size={18} aria-hidden="true" />
              {t("仅管理员可访问")}
            </div>
          </div>
        ) : null}

        {!loading && isAdmin && reports.length === 0 ? <EmptyState title={t("暂无举报")} /> : null}

        <div className="space-y-4">
          {reports.map((report) => {
            const content = report.target_type === "post" ? report.post : report.comment;
            const contentLabel =
              report.target_type === "post" && report.post
                ? `#${report.post.public_no}`
                : report.target_type === "comment" && report.comment
                  ? `#${report.comment.sequence}`
                  : "";

            return (
              <article key={report.id} className="rounded-md border border-ink/10 bg-panel/90 p-4 shadow-soft">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-mist px-2 py-1 text-xs font-semibold text-moss">
                      {report.target_type === "post" ? t("树洞") : t("回复")}
                    </span>
                    <span className="rounded-md bg-clay/10 px-2 py-1 text-xs font-semibold text-clay">
                      {report.status === "open" ? t("待处理") : report.status === "reviewed" ? t("已处理") : t("已忽略")}
                    </span>
                    <span className="text-xs text-ink/55">{formatter.format(new Date(report.created_at))}</span>
                  </div>
                </div>

                <div className="mt-3 rounded-md bg-paper p-3">
                  <p className="text-xs font-semibold text-ink/50">{t("举报原因")}</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-ink">{report.reason}</p>
                </div>

                <div className="mt-3 rounded-md border border-ink/10 p-3">
                  {content ? (
                    <>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-ink/50">
                        <span>{contentLabel}</span>
                        <span>{t("状态：{status}", { status: content.status })}</span>
                        <span className="break-all">{t("作者 ID：{id}", { id: content.author_id })}</span>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-ink">{content.content}</p>
                    </>
                  ) : (
                    <p className="text-sm text-ink/55">{t("目标内容不存在或已删除。")}</p>
                  )}
                </div>

                {content ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleModeration(report.target_type, content.id, "fold")}
                      className="inline-flex items-center gap-2 rounded-md bg-moss px-3 py-2 text-sm font-semibold text-onmoss hover:bg-moss/90"
                    >
                      <EyeOff size={16} aria-hidden="true" />
                      {t("折叠")}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleModeration(report.target_type, content.id, "restore")}
                      className="inline-flex items-center gap-2 rounded-md border border-ink/10 px-3 py-2 text-sm font-semibold text-ink/70 hover:bg-mist"
                    >
                      <Eye size={16} aria-hidden="true" />
                      {t("恢复")}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleModeration(report.target_type, content.id, "delete")}
                      className="inline-flex items-center gap-2 rounded-md bg-clay px-3 py-2 text-sm font-semibold text-onclay hover:bg-clay/90"
                    >
                      <Trash2 size={16} aria-hidden="true" />
                      {t("删除")}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleModeration(report.target_type, content.id, "delete", true)}
                      className="inline-flex items-center gap-2 rounded-md bg-clay px-3 py-2 text-sm font-semibold text-onclay hover:bg-clay/90"
                    >
                      <ShieldAlert size={16} aria-hidden="true" />
                      {t("删除并限制 7 天")}
                    </button>
                    <button
                      type="button"
                      onClick={() => markReport(report.id, "reviewed")}
                      className="inline-flex items-center gap-2 rounded-md border border-ink/10 px-3 py-2 text-sm font-semibold text-ink/70 hover:bg-mist"
                    >
                      <CheckCircle2 size={16} aria-hidden="true" />
                      {t("标记已处理")}
                    </button>
                    <button
                      type="button"
                      onClick={() => markReport(report.id, "dismissed")}
                      className="rounded-md border border-ink/10 px-3 py-2 text-sm font-semibold text-ink/70 hover:bg-mist"
                    >
                      {t("忽略")}
                    </button>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      </main>
    </AuthGate>
  );
}
