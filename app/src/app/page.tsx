"use client";

import {
  type ChangeEvent,
  type DragEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import imageCompression from "browser-image-compression";
import type { Options as ImageCompressionOptions } from "browser-image-compression";
import Image from "next/image";

type ImageMeta = {
  file: File;
  url: string;
  size: number;
  width?: number;
  height?: number;
};

const qualityMarks = [
  { value: 30, label: "Low" },
  { value: 60, label: "Balanced" },
  { value: 90, label: "High" },
];

export default function Home() {
  const [original, setOriginal] = useState<ImageMeta | null>(null);
  const [compressed, setCompressed] = useState<ImageMeta | null>(null);
  const [quality, setQuality] = useState(70);
  const [maxDimension, setMaxDimension] = useState(1920);
  const [targetSizeMB, setTargetSizeMB] = useState(1.5);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetCompressed = useCallback(() => {
    setCompressed((prev) => {
      if (prev) {
        URL.revokeObjectURL(prev.url);
      }
      return null;
    });
  }, []);

  useEffect(() => {
    return () => {
      if (original) {
        URL.revokeObjectURL(original.url);
      }
      if (compressed) {
        URL.revokeObjectURL(compressed.url);
      }
    };
  }, [original, compressed]);

  const formatBytes = useCallback((bytes: number) => {
    if (bytes <= 0 || Number.isNaN(bytes)) return "0 B";
    const units = ["B", "KB", "MB", "GB"];
    const idx = Math.min(
      units.length - 1,
      Math.floor(Math.log(bytes) / Math.log(1024))
    );
    const value = bytes / Math.pow(1024, idx);
    return `${value.toFixed(idx === 0 ? 0 : 2)} ${units[idx]}`;
  }, []);

  const compressionRatio = useMemo(() => {
    if (!original || !compressed || original.size === 0) return null;
    const delta = original.size - compressed.size;
    const percent = (delta / original.size) * 100;
    return {
      delta,
      percent,
    };
  }, [compressed, original]);

  const handleFile = useCallback(
    (file: File | null) => {
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        setError("Please choose a valid image file.");
        return;
      }
      setError(null);
      resetCompressed();
      setOriginal((prev) => {
        if (prev) URL.revokeObjectURL(prev.url);
        return null;
      });
      const url = URL.createObjectURL(file);
      const baseMeta: ImageMeta = {
        file,
        url,
        size: file.size,
      };
      setOriginal(baseMeta);
      const probe = new window.Image();
      probe.onload = () => {
        setOriginal((prev) =>
          prev
            ? {
                ...prev,
                width: probe.width,
                height: probe.height,
              }
            : prev
        );
      };
      probe.src = url;
    },
    [resetCompressed]
  );

  const onInputChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0] ?? null;
      handleFile(file);
      event.target.value = "";
    },
    [handleFile]
  );

  const onDrop = useCallback(
    (event: DragEvent<HTMLLabelElement>) => {
      event.preventDefault();
      setIsDragging(false);
      const file = event.dataTransfer.files?.[0];
      handleFile(file ?? null);
    },
    [handleFile]
  );

  const compress = useCallback(async () => {
    if (!original) return;
    try {
      setIsProcessing(true);
      setError(null);

      const opts: ImageCompressionOptions = {
        initialQuality: Math.min(Math.max(quality / 100, 0.05), 1),
        maxWidthOrHeight:
          Number.isFinite(maxDimension) && maxDimension > 0
            ? maxDimension
            : undefined,
        maxSizeMB:
          Number.isFinite(targetSizeMB) && targetSizeMB > 0
            ? targetSizeMB
            : undefined,
        useWebWorker: true,
      };

      const compressedFile = await imageCompression(original.file, opts);
      const url = URL.createObjectURL(compressedFile);

      setCompressed((prev) => {
        if (prev) {
          URL.revokeObjectURL(prev.url);
        }
        return {
          file: compressedFile,
          url,
          size: compressedFile.size,
        };
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to compress image. Please try again."
      );
    } finally {
      setIsProcessing(false);
    }
  }, [maxDimension, original, quality, targetSizeMB]);

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 px-4 py-16 text-slate-50">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 rounded-3xl border border-white/5 bg-slate-950/70 p-8 shadow-2xl backdrop-blur">
        <header className="flex flex-col gap-4 text-center md:text-left">
          <h1 className="text-4xl font-semibold tracking-tight text-white md:text-5xl">
            Instant Image Compressor
          </h1>
          <p className="text-lg text-slate-300 md:max-w-2xl">
            Shrink image file sizes without losing clarity. Upload, tune quality
            and dimensions, then download the optimized result ready for the web.
          </p>
        </header>

        <section className="grid gap-6 lg:grid-cols-[1.2fr_minmax(0,1fr)]">
          <div className="flex flex-col gap-6">
            <label
              onDragOver={(event) => {
                event.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={onDrop}
              className={`relative flex min-h-[220px] cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed transition-all ${
                isDragging
                  ? "border-cyan-400 bg-cyan-400/10"
                  : "border-white/10 bg-white/5 hover:border-cyan-300/60"
              }`}
            >
              <input
                type="file"
                accept="image/*"
                onChange={onInputChange}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
              <div className="flex flex-col items-center gap-3 px-6 text-center">
                <span className="rounded-full border border-cyan-300/50 px-3 py-1 text-xs font-medium uppercase tracking-[0.2em] text-cyan-200">
                  Upload
                </span>
                <p className="text-xl font-medium text-white">
                  Drag & drop an image or select a file
                </p>
                <p className="text-sm text-slate-400">
                  JPG, PNG, WebP, HEIC up to 15MB
                </p>
              </div>
            </label>

            {original && (
              <div className="grid gap-4 rounded-2xl border border-white/10 bg-white/10 p-6 shadow-lg">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <h2 className="text-lg font-semibold text-white">
                    Original Preview
                  </h2>
                  <p className="text-sm text-slate-300">
                    {formatBytes(original.size)}
                    {original.width && original.height
                      ? ` • ${original.width} × ${original.height}px`
                      : null}
                  </p>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="relative min-h-[240px] overflow-hidden rounded-xl border border-white/10 bg-black/40">
                    <Image
                      src={original.url}
                      alt="Original upload"
                      fill
                      unoptimized
                      className="object-contain"
                      sizes="(max-width: 768px) 100vw, 50vw"
                    />
                  </div>
                  <div className="flex flex-col gap-5 text-sm text-slate-200">
                    <div>
                      <span className="text-xs uppercase tracking-[0.2em] text-slate-400">
                        Quality
                      </span>
                      <div className="mt-2">
                        <input
                          type="range"
                          min={10}
                          max={100}
                          step={1}
                          value={quality}
                          onChange={(event) =>
                            setQuality(Number(event.target.value))
                          }
                          className="h-2 w-full cursor-pointer appearance-none rounded-full bg-slate-700 accent-cyan-400"
                        />
                        <div className="mt-1 flex items-center justify-between text-[0.7rem] uppercase tracking-[0.2em] text-slate-400">
                          {qualityMarks.map((mark) => (
                            <span key={mark.value}>{mark.label}</span>
                          ))}
                        </div>
                        <p className="mt-2 text-sm text-slate-200">
                          {quality}% quality
                        </p>
                      </div>
                    </div>

                    <div>
                      <span className="text-xs uppercase tracking-[0.2em] text-slate-400">
                        Max Dimension (px)
                      </span>
                      <input
                        type="number"
                        min={320}
                        step={10}
                        value={maxDimension}
                        onChange={(event) =>
                          setMaxDimension((prev) => {
                            const next = Number(event.target.value);
                            return Number.isNaN(next) ? prev : next;
                          })
                        }
                        className="mt-2 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
                      />
                      <p className="mt-1 text-xs text-slate-400">
                        Longest edge limit. Leave as is for original size.
                      </p>
                    </div>

                    <div>
                      <span className="text-xs uppercase tracking-[0.2em] text-slate-400">
                        Target Size (MB)
                      </span>
                      <input
                        type="number"
                        min={0}
                        step={0.1}
                        value={targetSizeMB}
                        onChange={(event) =>
                          setTargetSizeMB((prev) => {
                            const next = Number(event.target.value);
                            return Number.isNaN(next) ? prev : next;
                          })
                        }
                        className="mt-2 w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
                      />
                      <p className="mt-1 text-xs text-slate-400">
                        Set to 0 to disable file size targeting.
                      </p>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={compress}
                  disabled={isProcessing}
                  className="inline-flex items-center justify-center rounded-xl bg-cyan-500 px-5 py-3 text-base font-medium text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:bg-cyan-500/60"
                >
                  {isProcessing ? "Compressing…" : "Compress Image"}
                </button>
              </div>
            )}
          </div>

          <aside className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-slate-900/70 p-6">
            <h2 className="text-lg font-semibold text-white">
              Optimization Summary
            </h2>

            {!original && (
              <p className="text-sm text-slate-400">
                Upload an image to view compression stats, compare previews, and
                download the optimized output.
              </p>
            )}

            {original && (
              <div className="space-y-4">
                <div className="rounded-xl border border-white/5 bg-black/30 p-4">
                  <h3 className="text-sm font-medium text-slate-200">
                    Original
                  </h3>
                  <p className="text-sm text-slate-300">
                    {formatBytes(original.size)}
                  </p>
                  {original.width && original.height && (
                    <p className="text-xs text-slate-400">
                      {original.width} × {original.height}px
                    </p>
                  )}
                  <p className="mt-2 text-xs text-slate-500">
                    {original.file.name}
                  </p>
                </div>

                {compressed && (
                  <div className="rounded-xl border border-cyan-500/60 bg-cyan-500/10 p-4">
                    <h3 className="text-sm font-medium text-cyan-200">
                      Compressed
                    </h3>
                    <p className="text-sm text-cyan-100">
                      {formatBytes(compressed.size)}
                    </p>
                    {compressionRatio && (
                      <p className="text-xs text-cyan-200/80">
                        Saved {formatBytes(compressionRatio.delta)} (
                        {compressionRatio.percent.toFixed(1)}%)
                      </p>
                    )}
                    <div className="relative mt-3 min-h-[200px] overflow-hidden rounded-lg border border-white/10">
                      <Image
                        src={compressed.url}
                        alt="Compressed preview"
                        fill
                        unoptimized
                        className="object-contain"
                        sizes="(max-width: 768px) 100vw, 400px"
                      />
                    </div>
                    <a
                      download={`compressed-${compressed.file.name}`}
                      href={compressed.url}
                      className="mt-4 inline-flex w-full items-center justify-center rounded-lg bg-cyan-400 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-cyan-300"
                    >
                      Download
                    </a>
                  </div>
                )}
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-rose-500/60 bg-rose-500/10 p-3 text-sm text-rose-200">
                {error}
              </div>
            )}
          </aside>
        </section>
      </div>
    </main>
  );
}
