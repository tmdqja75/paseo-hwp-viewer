import { SaxesParser } from "saxes";

const namespace = "http://www.w3.org/2000/svg";
const geometry = new Set(["rect", "circle", "ellipse", "line", "path", "polygon", "polyline"]);
const drawing = new Set([...geometry, "g", "text", "image"]);
// Only pictures embedded in the page as base64 rasters. An SVG-as-image document cannot fetch anything.
const embeddedPicture = /^data:image\/(?:png|jpeg|gif|webp|bmp);base64,[A-Za-z0-9+/]+={0,2}$/;
const dimensions = new Set(["x", "y", "x1", "y1", "x2", "y2", "cx", "cy", "r", "rx", "ry", "dx", "dy",
  "width", "height", "font-size", "stroke-width", "opacity", "fill-opacity", "stroke-opacity", "letter-spacing", "textLength"]);
const numberPattern = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
const escaped: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };

function escapeXml(value: string) {
  return value.replace(/[&<>"]/g, ch => escaped[ch]);
}

function invalid(): never {
  throw new Error("Cannot preview this page: invalid or unsupported SVG.");
}

function pageDimension(input: string) {
  const size = Number(input);
  if (!numberPattern.test(input) || size < 1 || size > 16384) invalid();
  return size;
}

function allowedChild(parent: string, child: string) {
  switch (parent) {
    case "svg": return drawing.has(child) || child === "defs";
    case "g": return drawing.has(child);
    case "defs": return child === "clipPath";
    case "clipPath": return geometry.has(child);
    case "text":
    case "tspan": return child === "tspan";
    default: return false;
  }
}

function allowedAttribute(element: string, attr: string, value: string, parent: string) {
  if (dimensions.has(attr)) return numberPattern.test(value) && Math.abs(Number(value)) <= 65536;
  switch (attr) {
    case "fill":
    case "stroke": return /^(?:#[a-fA-F0-9]{3,8}|none|black|white|transparent)$/.test(value);
    case "clip-path": return element === "g" && parent !== "clipPath" && /^url\(#[A-Za-z][\w-]{0,79}\)$/.test(value);
    case "href": return element === "image" && embeddedPicture.test(value);
    case "preserveAspectRatio": return element === "image" && /^(?:none|xM(?:in|id|ax)YM(?:in|id|ax)(?: meet| slice)?)$/.test(value);
    case "id": return element === "clipPath" && /^[A-Za-z][\w-]{0,79}$/.test(value);
    case "font-family": return value.length <= 2048 && /^[\p{L}\p{M}\p{N} ,'"_-]+$/u.test(value);
    case "font-style": return /^(normal|italic|oblique(?: [+-]?\d+(?:\.\d+)?deg)?)$/.test(value);
    case "lengthAdjust": return /^(spacing|spacingAndGlyphs)$/.test(value);
    case "font-weight": return /^(bold|normal|[1-9]00)$/.test(value);
    case "text-anchor": return /^(middle|start|end)$/.test(value);
    case "text-decoration": return /^(none|underline|line-through|overline)$/.test(value);
    case "fill-rule":
    case "clip-rule": return /^(nonzero|evenodd)$/.test(value);
    case "stroke-linecap": return /^(butt|round|square)$/.test(value);
    case "stroke-linejoin": return /^(bevel|round|miter)$/.test(value);
    case "points":
    case "stroke-dasharray": return /^[0-9eE.,+\s-]+$/.test(value);
    case "d": return element === "path" && /^[MmZzLlHhVvCcSsQqTtAa0-9eE.,+\s-]+$/.test(value);
    case "transform": return /^(?:(?:translate|rotate|scale|matrix|skewX|skewY)\([+0-9eE.,\s-]+\)\s*)+$/.test(value);
    default: return false;
  }
}

/** Decode XML tokens, then serialize a passive subset into a new image source. */
export function safePage(svg: string) {
  // Room for pages with large embedded photos.
  if (svg.length > 48 * 1024 * 1024) invalid();
  const parser = new SaxesParser({ xmlns: true });
  const parts: string[] = [];
  // An empty stack entry suppresses the entire unsupported subtree.
  const stack: string[] = [];
  let width = 0;
  let height = 0;
  let elements = 0;

  parser.on("error", invalid);
  parser.on("doctype", invalid);
  parser.on("processinginstruction", invalid);
  parser.on("opentag", tag => {
    if (++elements > 50000 || stack.length >= 64) invalid();
    const parent = stack[stack.length - 1];
    if (!stack.length) {
      if (tag.local !== "svg" || tag.uri !== namespace) invalid();
      width = pageDimension(tag.attributes.width?.value ?? "");
      height = pageDimension(tag.attributes.height?.value ?? "");
      let viewBox = `0 0 ${width} ${height}`;
      if (tag.attributes.viewBox) {
        const coords = tag.attributes.viewBox.value.trim().split(/[\s,]+/);
        if (coords.length !== 4 || !coords.every(v => numberPattern.test(v) && Math.abs(Number(v)) <= 65536)
          || Number(coords[2]) <= 0 || Number(coords[3]) <= 0) invalid();
        viewBox = coords.map(Number).join(" ");
      }
      parts.push(`<svg xmlns="${namespace}" width="${width}" height="${height}" viewBox="${viewBox}">`);
      stack.push("svg");
    } else if (tag.uri === namespace && allowedChild(parent, tag.local)
      && (tag.local !== "image" || embeddedPicture.test(tag.attributes.href?.value ?? ""))) {
      // SVG fills shapes black by default, so an unsupported fill (gradient, pattern) becomes none.
      const attrs = Object.values(tag.attributes).flatMap(a => {
        if (a.uri) return [];
        if (allowedAttribute(tag.local, a.local, a.value, parent)) return [` ${a.local}="${escapeXml(a.value)}"`];
        return a.local === "fill" && geometry.has(tag.local) ? [' fill="none"'] : [];
      });
      parts.push(`<${tag.local}${attrs.join("")}>`);
      stack.push(tag.local);
    } else {
      stack.push("");
    }
  });
  parser.on("closetag", () => {
    const element = stack.pop();
    if (element) parts.push(`</${element}>`);
  });
  function addText(value: string) {
    const parent = stack[stack.length - 1];
    if (parent === "text" || parent === "tspan") parts.push(escapeXml(value));
  }
  parser.on("text", addText);
  parser.on("cdata", addText);
  parser.write(svg).close();
  return { width, height, uri: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(parts.join("")) };
}

const a4 = { width: 793.7, height: 1122.5 };

/** safePage, or a same-size notice page when this page cannot be previewed. */
export function previewPage(svg: string, pageNumber: number) {
  try {
    return safePage(svg);
  } catch {
    const root = /<svg\b[^>]*>/.exec(svg.slice(0, 4096))?.[0] ?? "";
    const size = (name: string) => {
      const value = Number(new RegExp(`\\s${name}="([\\d.]+)"`).exec(root)?.[1]);
      return value >= 1 && value <= 16384 ? value : undefined;
    };
    const width = size("width") ?? a4.width;
    const height = size("height") ?? a4.height;
    return safePage(`<svg xmlns="${namespace}" width="${width}" height="${height}"><text x="${width / 2}" y="${height / 2}" `
      + `text-anchor="middle" font-size="16" fill="#555555">Page ${pageNumber} could not be previewed</text></svg>`);
  }
}
