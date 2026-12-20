import "server-only";
import { mkdir, readFile, unlink, writeFile } from "fs/promises";
import path from "path";
import { token } from "./crypto";

// Local-disk storage. To use S3/R2 later, keep this interface and swap the body.
const dir = () => path.resolve(process.env.UPLOAD_DIR || "./uploads");

export const storage = {
  async put(bytes: Buffer, ext: string) {
    await mkdir(dir(), { recursive: true });
    const key = `${Date.now()}-${token(9)}.${ext}`;
    await writeFile(path.join(dir(), key), bytes);
    return key;
  },
  async get(key: string) {
    if (!/^[\w.-]+$/.test(key)) throw new Error("bad key");
    return readFile(path.join(dir(), key));
  },
  async remove(key: string) {
    if (/^[\w.-]+$/.test(key)) await unlink(path.join(dir(), key)).catch(() => {});
  },
};

const DEMO = [
  ["#f8dcd9", "#fbf0cf", "🔑"],
  ["#dbeef4", "#d6f1ec", "🏖️"],
  ["#fbf0cf", "#fde3cf", "🥞"],
  ["#e6e0f3", "#f8dcd9", "🎶"],
  ["#f8dcd9", "#e6e0f3", "💕"],
  ["#dcefe0", "#fbf0cf", "🥕"],
];

/** Soft gradient placeholder art for demo photos. */
export function demoSvg(n: number, tall: boolean) {
  const [a, b, e] = DEMO[n % DEMO.length];
  const h = tall ? 1000 : 800;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="${h}" viewBox="0 0 800 ${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="800" height="${h}" fill="url(#g)"/><circle cx="620" cy="160" r="120" fill="#fff" opacity=".35"/><circle cx="140" cy="${h - 140}" r="180" fill="#fff" opacity=".25"/><text x="400" y="${h / 2 + 70}" font-size="220" text-anchor="middle">${e}</text></svg>`;
}
