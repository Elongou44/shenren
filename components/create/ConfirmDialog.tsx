"use client";

import { useI18n } from "@/lib/i18n";

/**
 * 发布神人前的分步确认弹窗（纯展示 + 交互，不写库）。
 * 每步展示一段对象摘要（昵称或简介）、一组规则条款与一个勾选确认框；
 * 未勾选时确认按钮禁用，全部步骤走完才由父组件真正提交。
 */
export default function ConfirmDialog({
  open,
  step,
  totalSteps,
  title,
  subjectLabel,
  subjectValue,
  rules,
  rulesIntro,
  notice,
  confirmText,
  confirmLabel,
  checked,
  onCheckedChange,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  step: number;
  totalSteps: number;
  title: string;
  subjectLabel: string;
  subjectValue: string;
  rules: string[];
  /** 规则列表前的引导句，默认沿用发布神人的「不符合将禁言封号」；吐槽等场景可覆盖 */
  rulesIntro?: string;
  /** 规则列表上方的醒目提示段落（如自荐劝导语），可选 */
  notice?: string;
  confirmText: string;
  confirmLabel: string;
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  if (!open) return null;

  return (
    <div className="veil-glass fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onCancel}>
      <div
        className="glass-panel card-comic glass-pop p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-1">
          <h2 className="font-comic text-2xl text-marvel-red">⚠️ {t(title)}</h2>
          <span className="text-xs font-bold text-gray-500">
            {t("第 {n} 步 / 共 {m} 步").replace("{n}", String(step)).replace("{m}", String(totalSteps))}
          </span>
        </div>

        <div className="bg-marvel-yellow/40 border-2 border-black cut-corner p-3 mb-4">
          <p className="text-xs font-bold text-marvel-red mb-1">{t(subjectLabel)}</p>
          <p className="text-sm text-gray-800 whitespace-pre-wrap break-all">{subjectValue || t("（未填写）")}</p>
        </div>

        {notice && (
          <div className="bg-marvel-red/10 border-2 border-marvel-red cut-corner p-3 mb-4">
            <p className="text-sm text-gray-900 leading-relaxed font-bold">{t(notice)}</p>
          </div>
        )}

        {rules.length > 0 && (
          <>
            <p className="font-bold text-sm text-marvel-red mb-2">{t(rulesIntro ?? "如果不符合以下情况将禁言甚至封号")}：</p>
            <ol className="list-decimal list-inside space-y-1.5 mb-4 text-sm text-gray-800 leading-relaxed">
              {rules.map((rule) => (
                <li key={rule}>{t(rule)}</li>
              ))}
            </ol>
          </>
        )}

        <label className="flex items-start gap-2 bg-white border-2 border-black p-3 cursor-pointer mb-4 leading-snug">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => onCheckedChange(e.target.checked)}
            className="mt-0.5 w-4 h-4 shrink-0 accent-marvel-red"
          />
          <span className="text-sm font-bold">{t(confirmText)}</span>
        </label>

        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="btn-comic bg-white px-4 py-2 flex-1">
            {t("取消")}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={!checked}
            className="btn-comic bg-marvel-red text-white px-4 py-2 flex-1 disabled:opacity-50"
          >
            {t(confirmLabel)}
          </button>
        </div>
        {!checked && <p className="text-xs text-gray-500 mt-2 text-center">{t("请先勾选确认后再继续")}</p>}
      </div>
    </div>
  );
}
