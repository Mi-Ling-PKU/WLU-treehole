"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check, ImageIcon, LogOut, Moon, Plus, RotateCcw, Settings, Sun, UserRound } from "lucide-react";
import { ContactDeveloper } from "@/components/ContactDeveloper";
import { signOut } from "@/lib/auth-client";
import { DEFAULT_BACKGROUND_DIM } from "@/lib/appearance";
import { useLanguage } from "@/lib/i18n";
import { useAuthUser } from "@/lib/use-auth";

type Theme = "dark" | "light";
type Accent = "blue" | "green" | "amber" | "rose" | "slate" | "custom";

const accentOptions: Array<{ value: Exclude<Accent, "custom">; label: string; light: string; dark: string }> = [
  { value: "blue", label: "星蓝", light: "#4a5fd0", dark: "#8aa9ff" },
  { value: "green", label: "青绿", light: "#2f7a6b", dark: "#7fd6bd" },
  { value: "amber", label: "琥珀", light: "#996218", dark: "#f0b25a" },
  { value: "rose", label: "玫红", light: "#ad4766", dark: "#ff9bb8" },
  { value: "slate", label: "石墨", light: "#55616f", dark: "#a7b4c4" }
];

type BackgroundPresetId = "ink" | "ocean" | "pine" | "plum" | "warm";
type SolidBackground = { preset: BackgroundPresetId | "custom"; color: string };

const backgroundOptions: Array<{ id: BackgroundPresetId; label: string; light: string; dark: string }> = [
  { id: "ink", label: "墨黑", light: "#f5f4f0", dark: "#0e1117" },
  { id: "ocean", label: "深海", light: "#edf3f9", dark: "#0c1b2b" },
  { id: "pine", label: "松绿", light: "#eff5f0", dark: "#0f1e1a" },
  { id: "plum", label: "暮紫", light: "#f5f1f8", dark: "#1a1528" },
  { id: "warm", label: "暖棕", light: "#f8f2e9", dark: "#211b16" }
];

export function HeaderSettings() {
  const [open, setOpen] = useState(false);
  const { user } = useAuthUser();
  const { lang, setLanguage, t } = useLanguage();
  const [theme, setTheme] = useState<Theme>("dark");
  const [accent, setAccent] = useState<Accent>("blue");
  const [customColor, setCustomColor] = useState("#8aa9ff");
  const [solidBackground, setSolidBackground] = useState<SolidBackground | null>(null);
  const [backgroundDim, setBackgroundDim] = useState(DEFAULT_BACKGROUND_DIM);
  const [hasCustomBackground, setHasCustomBackground] = useState(false);
  const [backgroundStatus, setBackgroundStatus] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("theme") === "light" ? "light" : "dark";
    const savedAccent = readAccent(window.localStorage.getItem("accent"));
    const savedCustomColor = readColor(window.localStorage.getItem("customAccent"));
    const savedImage = window.localStorage.getItem("backgroundImage");
    const savedPreset = window.localStorage.getItem("backgroundPreset");
    const savedSolidColor = window.localStorage.getItem("backgroundSolid");
    const savedDimRaw = window.localStorage.getItem("backgroundDim");
    const savedDim = savedDimRaw === null ? DEFAULT_BACKGROUND_DIM : Number(savedDimRaw);
    const normalizedDim = Number.isFinite(savedDim) ? Math.min(100, Math.max(0, Math.round(savedDim))) : 0;
    let savedSolid: SolidBackground | null = null;

    applyTheme(savedTheme);
    applyAccent(savedAccent, savedCustomColor);
    applyBackgroundDim(normalizedDim);

    if (savedPreset === "custom" && isHexColor(savedSolidColor)) {
      savedSolid = { preset: "custom", color: savedSolidColor.toLowerCase() };
      applySolidBackground(savedSolid.color);
    } else {
      const preset = backgroundOptions.find((option) => option.id === savedPreset);
      if (preset) {
        const color = savedTheme === "dark" ? preset.dark : preset.light;
        savedSolid = { preset: preset.id, color };
        window.localStorage.setItem("backgroundSolid", color);
        applySolidBackground(color);
      } else if (savedImage) {
        applyBackground(savedImage);
      }
    }

    setTheme(savedTheme);
    setAccent(savedAccent);
    setCustomColor(savedCustomColor);
    setSolidBackground(savedSolid);
    setBackgroundDim(normalizedDim);
    setHasCustomBackground(Boolean(savedImage || savedSolid || (savedDimRaw !== null && normalizedDim !== DEFAULT_BACKGROUND_DIM)));
  }, []);

  useEffect(() => {
    function closeWhenOutside(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    if (open) {
      document.addEventListener("mousedown", closeWhenOutside);
    }

    return () => document.removeEventListener("mousedown", closeWhenOutside);
  }, [open]);

  async function handleSignOut() {
    await signOut();
    setOpen(false);
  }

  function chooseTheme(nextTheme: Theme) {
    applyTheme(nextTheme);
    setTheme(nextTheme);
    window.localStorage.setItem("theme", nextTheme);

    if (solidBackground && solidBackground.preset !== "custom") {
      const preset = backgroundOptions.find((option) => option.id === solidBackground.preset);
      if (preset) {
        const color = nextTheme === "dark" ? preset.dark : preset.light;
        applySolidBackground(color);
        window.localStorage.setItem("backgroundSolid", color);
        setSolidBackground({ preset: preset.id, color });
      }
    }
  }

  function chooseAccent(nextAccent: Accent) {
    applyAccent(nextAccent, customColor);
    setAccent(nextAccent);
    window.localStorage.setItem("accent", nextAccent);
  }

  function chooseCustomColor(nextColor: string) {
    const color = readColor(nextColor);
    setCustomColor(color);
    setAccent("custom");
    applyAccent("custom", color);
    window.localStorage.setItem("accent", "custom");
    window.localStorage.setItem("customAccent", color);
  }

  function chooseSolidBackground(id: BackgroundPresetId) {
    const preset = backgroundOptions.find((option) => option.id === id);
    if (!preset) {
      return;
    }
    const color = theme === "dark" ? preset.dark : preset.light;
    applySolidBackground(color);
    window.localStorage.setItem("backgroundPreset", id);
    window.localStorage.setItem("backgroundSolid", color);
    window.localStorage.removeItem("backgroundImage");
    setSolidBackground({ preset: id, color });
    setHasCustomBackground(true);
    setBackgroundStatus(null);
  }

  function chooseCustomBackground(nextColor: string) {
    const color = isHexColor(nextColor) ? nextColor.toLowerCase() : "#0e1117";
    const nextTheme: Theme = colorLuminance(color) > 0.4 ? "light" : "dark";
    applyTheme(nextTheme);
    setTheme(nextTheme);
    window.localStorage.setItem("theme", nextTheme);
    applySolidBackground(color);
    window.localStorage.setItem("backgroundPreset", "custom");
    window.localStorage.setItem("backgroundSolid", color);
    window.localStorage.removeItem("backgroundImage");
    setSolidBackground({ preset: "custom", color });
    setHasCustomBackground(true);
    setBackgroundStatus(null);
  }

  function chooseBackgroundDim(nextDim: number) {
    const value = Math.min(100, Math.max(0, Math.round(nextDim)));
    setBackgroundDim(value);
    applyBackgroundDim(value);
    const hasOtherBackground = Boolean(window.localStorage.getItem("backgroundImage")) || solidBackground !== null;
    setHasCustomBackground(value !== DEFAULT_BACKGROUND_DIM || hasOtherBackground);
    window.localStorage.setItem("backgroundDim", String(value));
  }

  function chooseBackground(file: File | undefined) {
    if (!file) {
      return;
    }

    if (!file.type.startsWith("image/")) {
      setBackgroundStatus(t("请选择图片文件。"));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        setBackgroundStatus(t("暂时无法读取这张图片。"));
        return;
      }

      try {
        window.localStorage.removeItem("backgroundPreset");
        window.localStorage.removeItem("backgroundSolid");
        window.localStorage.setItem("backgroundImage", reader.result);
        applyBackground(reader.result);
        setSolidBackground(null);
        setHasCustomBackground(true);
        setBackgroundStatus(t("背景已更新。"));
      } catch {
        setBackgroundStatus(t("图片太大，无法保存在浏览器中。"));
      }
    };
    reader.onerror = () => setBackgroundStatus(t("暂时无法读取这张图片。"));
    reader.readAsDataURL(file);
  }

  function resetBackground() {
    window.localStorage.removeItem("backgroundImage");
    window.localStorage.removeItem("backgroundPreset");
    window.localStorage.removeItem("backgroundSolid");
    window.localStorage.removeItem("backgroundDim");
    document.documentElement.style.removeProperty("--background-image");
    document.documentElement.style.removeProperty("--background-dim");
    document.documentElement.removeAttribute("data-surface");
    setSolidBackground(null);
    setBackgroundDim(DEFAULT_BACKGROUND_DIM);
    setHasCustomBackground(false);
    setBackgroundStatus(t("已恢复默认。"));
  }

  const customBackgroundColor =
    solidBackground?.preset === "custom" ? solidBackground.color : theme === "dark" ? "#101827" : "#f4f1ea";

  return (
    <div ref={containerRef} className="relative flex h-full flex-1 basis-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={`relative inline-flex h-9 w-full items-center justify-center gap-1 whitespace-nowrap rounded-md px-1.5 py-2 text-center sm:px-3 ${
          open
            ? "bg-moss font-semibold text-onmoss"
            : "text-ink/70 hover:bg-mist hover:text-ink dark:text-white/75 dark:hover:bg-white/10 dark:hover:text-white"
        }`}
        aria-label={t("设置")}
        title={t("设置")}
        aria-expanded={open}
      >
        <Settings size={15} aria-hidden="true" />
        {t("设置")}
      </button>

      {open ? (
        <div className="absolute right-0 top-[calc(100%+0.75rem)] z-50 max-h-[calc(100vh-5rem)] w-72 overflow-y-auto rounded-md border border-ink/10 bg-panel p-3 text-sm text-ink shadow-soft dark:border-white/10">
          <section className="border-b border-ink/10 pb-3 dark:border-white/10">
            <div className="flex min-w-0 items-center gap-2 text-ink/70">
              <UserRound size={16} aria-hidden="true" />
              <span className="truncate">{user?.email ?? t("未登录")}</span>
            </div>
            {user ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-md border border-ink/10 px-3 py-2 font-medium text-ink/70 hover:bg-mist hover:text-ink"
              >
                <LogOut size={15} aria-hidden="true" />
                {t("退出")}
              </button>
            ) : null}
          </section>

          <section className="pt-3">
            <div className="flex items-center justify-between gap-2 text-xs text-ink/55">
              <span>{t("语言/Language")}</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setLanguage("zh")}
                  className={lang === "zh" ? "font-semibold text-moss" : "text-ink/45 hover:text-ink"}
                  aria-pressed={lang === "zh"}
                >
                  中文
                </button>
                <span className="text-ink/20">/</span>
                <button
                  type="button"
                  onClick={() => setLanguage("en")}
                  className={lang === "en" ? "font-semibold text-moss" : "text-ink/45 hover:text-ink"}
                  aria-pressed={lang === "en"}
                >
                  English
                </button>
              </div>
            </div>

            <div className="mt-4 text-xs font-semibold tracking-wide text-ink/45">{t("主题")}</div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => chooseTheme("light")}
                className={`inline-flex items-center justify-center gap-2 rounded-md border px-3 py-2 font-medium ${
                  theme === "light" ? "border-moss/50 bg-moss/[0.12] text-moss" : "border-ink/10 hover:bg-mist"
                }`}
              >
                <Sun size={15} aria-hidden="true" />
                {t("白天")}
              </button>
              <button
                type="button"
                onClick={() => chooseTheme("dark")}
                className={`inline-flex items-center justify-center gap-2 rounded-md border px-3 py-2 font-medium ${
                  theme === "dark" ? "border-moss/50 bg-moss/[0.12] text-moss" : "border-ink/10 hover:bg-mist"
                }`}
              >
                <Moon size={15} aria-hidden="true" />
                {t("黑夜")}
              </button>
            </div>

            <div className="mt-4 text-xs font-semibold tracking-wide text-ink/45">{t("颜色")}</div>
            <div className="mt-2 grid grid-cols-6 gap-2">
              {accentOptions.map((option) => {
                const color = theme === "dark" ? option.dark : option.light;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => chooseAccent(option.value)}
                    className="group flex flex-col items-center gap-1 rounded-md p-1 hover:bg-mist"
                    title={t(option.label)}
                    aria-label={t(option.label)}
                  >
                    <span className="grid h-7 w-7 place-items-center rounded-full" style={{ backgroundColor: color }}>
                      {accent === option.value ? (
                        <Check size={15} color={`rgb(${readableOnColor(color)})`} aria-hidden="true" />
                      ) : null}
                    </span>
                  </button>
                );
              })}
              <label className="group flex cursor-pointer flex-col items-center gap-1 rounded-md p-1 hover:bg-mist" title={t("自定义颜色")}>
                <span className="grid h-7 w-7 place-items-center rounded-full border border-ink/15" style={{ backgroundColor: customColor }}>
                  {accent === "custom" ? (
                    <Check size={15} color={`rgb(${readableOnColor(customColor)})`} aria-hidden="true" />
                  ) : (
                    <Plus size={15} color={`rgb(${readableOnColor(customColor)})`} aria-hidden="true" />
                  )}
                </span>
                <input
                  type="color"
                  value={customColor}
                  onChange={(event) => chooseCustomColor(event.target.value)}
                  className="sr-only"
                  aria-label={t("自定义颜色")}
                />
              </label>
            </div>

            <div className="mt-4 text-xs font-semibold tracking-wide text-ink/45">{t("背景")}</div>
            <div className="mt-2 grid grid-cols-6 gap-2">
              {backgroundOptions.map((option) => {
                const color = theme === "dark" ? option.dark : option.light;
                const active = solidBackground?.preset === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => chooseSolidBackground(option.id)}
                    className="group flex flex-col items-center gap-1 rounded-md p-1 hover:bg-mist"
                    title={t("{color}纯色", { color: t(option.label) })}
                    aria-label={t("{color}纯色背景", { color: t(option.label) })}
                  >
                    <span className="grid h-7 w-7 place-items-center rounded-full border border-ink/15" style={{ backgroundColor: color }}>
                      {active ? <Check size={15} color={theme === "dark" ? "#f8fafc" : "#1f2937"} aria-hidden="true" /> : null}
                    </span>
                  </button>
                );
              })}
              <label className="group flex cursor-pointer flex-col items-center gap-1 rounded-md p-1 hover:bg-mist" title={t("自定义纯色")}>
                <span
                  className="grid h-7 w-7 place-items-center rounded-full border border-ink/15"
                  style={{ backgroundColor: customBackgroundColor }}
                >
                  {solidBackground?.preset === "custom" ? (
                    <Check size={15} color={`rgb(${readableOnColor(customBackgroundColor)})`} aria-hidden="true" />
                  ) : (
                    <Plus size={15} color={`rgb(${readableOnColor(customBackgroundColor)})`} aria-hidden="true" />
                  )}
                </span>
                <input
                  type="color"
                  value={customBackgroundColor}
                  onChange={(event) => chooseCustomBackground(event.target.value)}
                  className="sr-only"
                  aria-label={t("自定义纯色背景")}
                />
              </label>
            </div>
            <label className="mt-3 flex items-center gap-2 text-xs text-ink/60">
              <span className="shrink-0">{t("背景暗度")}</span>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={backgroundDim}
                onChange={(event) => chooseBackgroundDim(Number(event.target.value))}
                className="h-1 min-w-0 flex-1 cursor-pointer accent-moss"
                aria-label={t("背景暗度")}
              />
              <span className="w-8 shrink-0 text-right tabular-nums text-ink/50">{backgroundDim}%</span>
            </label>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-ink/10 px-3 py-2 font-medium text-ink/70 hover:bg-mist hover:text-ink">
                <ImageIcon size={15} aria-hidden="true" />
                {t("选择图片")}
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(event) => {
                    chooseBackground(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
              </label>
              <button
                type="button"
                onClick={resetBackground}
                disabled={!hasCustomBackground}
                className="inline-flex items-center gap-2 rounded-md border border-ink/10 px-3 py-2 font-medium text-ink/70 hover:bg-mist hover:text-ink disabled:opacity-45"
              >
                <RotateCcw size={15} aria-hidden="true" />
                {t("恢复默认")}
              </button>
            </div>
            {backgroundStatus ? <p className="mt-2 text-xs text-ink/55">{backgroundStatus}</p> : null}
          </section>
          <div className="mt-3 border-t border-ink/10 pt-3">
            <Link href="/account/password" onClick={() => setOpen(false)} className="block text-xs text-ink/55 transition-colors hover:text-ink">
              {t("重置密码")}
            </Link>
            <Link href="/notice" onClick={() => setOpen(false)} className="mt-2 block text-xs text-ink/55 transition-colors hover:text-ink">
              {t("用户须知")}
            </Link>
            <ContactDeveloper className="mt-2" />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function readAccent(value: string | null): Accent {
  return value === "custom" || accentOptions.some((option) => option.value === value) ? (value as Accent) : "blue";
}

function readColor(value: string | null) {
  return value && /^#[0-9a-f]{6}$/i.test(value) ? value : "#8aa9ff";
}

function isHexColor(value: string | null): value is string {
  return Boolean(value && /^#[0-9a-f]{6}$/i.test(value));
}

function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
}

function applyAccent(accent: Accent, customColor: string) {
  document.documentElement.dataset.accent = accent;
  if (accent === "custom") {
    document.documentElement.style.setProperty("--color-moss", hexToRgb(customColor));
    document.documentElement.style.setProperty("--color-on-moss", readableOnColor(customColor));
  } else {
    document.documentElement.style.removeProperty("--color-moss");
    document.documentElement.style.removeProperty("--color-on-moss");
  }
}

function applyBackground(background: string) {
  document.documentElement.style.setProperty("--background-image", `url("${background}") center / cover fixed`);
  document.documentElement.dataset.surface = "image";
}

function applySolidBackground(color: string) {
  document.documentElement.style.setProperty("--background-image", `linear-gradient(${color}, ${color})`);
  document.documentElement.dataset.surface = "solid";
}

function applyBackgroundDim(value: number) {
  document.documentElement.style.setProperty("--background-dim", String(value / 100));
}

function hexToRgb(hex: string) {
  const value = hex.replace("#", "");
  return `${parseInt(value.slice(0, 2), 16)} ${parseInt(value.slice(2, 4), 16)} ${parseInt(value.slice(4, 6), 16)}`;
}

function colorLuminance(hex: string) {
  const value = hex.replace("#", "");
  const channels = [0, 2, 4].map((offset) => {
    const channel = parseInt(value.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function readableOnColor(hex: string) {
  return colorLuminance(hex) > 0.25 ? "11 17 32" : "255 255 255";
}
