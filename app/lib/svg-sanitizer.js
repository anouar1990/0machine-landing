const CANONICAL_ALLOWED_TAGS = new Map([
  ['svg', 'svg'],
  ['g', 'g'],
  ['path', 'path'],
  ['rect', 'rect'],
  ['circle', 'circle'],
  ['ellipse', 'ellipse'],
  ['line', 'line'],
  ['polyline', 'polyline'],
  ['polygon', 'polygon'],
  ['defs', 'defs'],
  ['clippath', 'clipPath'],
  ['title', 'title'],
  ['desc', 'desc'],
  ['style', 'style'],
  ['use', 'use'],
]);

const VOID_OR_LEAF_GEOMETRY_TAGS = new Set([
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
  'use',
]);

const ALLOWED_ATTRS = new Map([
  ['id', 'id'],
  ['class', 'class'],
  ['xmlns', 'xmlns'],
  ['xmlns:xlink', 'xmlns:xlink'],
  ['viewbox', 'viewBox'],
  ['width', 'width'],
  ['height', 'height'],
  ['x', 'x'],
  ['y', 'y'],
  ['x1', 'x1'],
  ['y1', 'y1'],
  ['x2', 'x2'],
  ['y2', 'y2'],
  ['cx', 'cx'],
  ['cy', 'cy'],
  ['r', 'r'],
  ['rx', 'rx'],
  ['ry', 'ry'],
  ['d', 'd'],
  ['points', 'points'],
  ['fill', 'fill'],
  ['fill-opacity', 'fill-opacity'],
  ['fill-rule', 'fill-rule'],
  ['stroke', 'stroke'],
  ['stroke-width', 'stroke-width'],
  ['stroke-opacity', 'stroke-opacity'],
  ['stroke-linecap', 'stroke-linecap'],
  ['stroke-linejoin', 'stroke-linejoin'],
  ['stroke-miterlimit', 'stroke-miterlimit'],
  ['stroke-dasharray', 'stroke-dasharray'],
  ['stroke-dashoffset', 'stroke-dashoffset'],
  ['opacity', 'opacity'],
  ['transform', 'transform'],
  ['preserveaspectratio', 'preserveAspectRatio'],
  ['vector-effect', 'vector-effect'],
  ['clip-path', 'clip-path'],
  ['clip-rule', 'clip-rule'],
  ['display', 'display'],
  ['visibility', 'visibility'],
  ['version', 'version'],
  ['role', 'role'],
  ['aria-label', 'aria-label'],
  ['style', 'style'],
  ['href', 'href'],
  ['xlink:href', 'xlink:href'],
]);

const ALLOWED_STYLE_PROPERTIES = new Set([
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-opacity',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-dasharray',
  'opacity',
  'display',
  'visibility',
  'vector-effect',
]);

const NAMED_ENTITIES = new Map([
  ['amp', '&'],
  ['lt', '<'],
  ['gt', '>'],
  ['quot', '"'],
  ['apos', "'"],
  ['colon', ':'],
  ['tab', '\t'],
  ['newline', '\n'],
  ['nbsp', ' '],
]);

const SAFE_FRAGMENT_ID_RE = /^#[A-Za-z_][A-Za-z0-9_.:-]*$/;
const SAFE_CLIP_PATH_RE = /^url\(\s*(#[A-Za-z_][A-Za-z0-9_.:-]*)\s*\)$/i;
const DANGEROUS_CSS_RE =
  /@import|@charset|url\s*\(|expression\s*\(|javascript:|vbscript:|behavior\s*:|-moz-binding|data:|\\[0-9a-f]/i;

export function decodeHtmlEntities(value) {
  if (typeof value !== 'string' || !value) return '';
  let decoded = value;
  for (let pass = 0; pass < 2; pass++) {
    decoded = decoded
      .replace(/&#x([0-9a-f]+);?/gi, (_, hex) => {
        const cp = Number.parseInt(hex, 16);
        return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
      })
      .replace(/&#([0-9]+);?/g, (_, dec) => {
        const cp = Number.parseInt(dec, 10);
        return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
      })
      .replace(/&([a-z]+);/gi, (full, name) => {
        const replacement = NAMED_ENTITIES.get(name.toLowerCase());
        return replacement !== undefined ? replacement : full;
      });
  }
  return decoded;
}

function normalizeForProtocolCheck(value) {
  return decodeHtmlEntities(String(value || ''))
    .replace(/[\u0000-\u0020\u007f]+/g, '')
    .toLowerCase();
}

function normalizeCssForCheck(value) {
  return decodeHtmlEntities(String(value || '')).replace(/[\u0000-\u001f\u007f]+/g, ' ');
}

function escapeXmlText(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeXmlAttr(value) {
  return escapeXmlText(value).replace(/"/g, '&quot;');
}

function sanitizeInlineStyleAttribute(rawValue) {
  const normalized = normalizeCssForCheck(rawValue);
  if (!normalized || DANGEROUS_CSS_RE.test(normalized)) {
    return null;
  }

  const safeDecls = [];
  for (const part of normalized.split(';')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx <= 0) continue;
    const prop = trimmed.slice(0, colonIdx).trim().toLowerCase();
    const val = trimmed.slice(colonIdx + 1).trim();
    if (!ALLOWED_STYLE_PROPERTIES.has(prop) || !val) continue;
    if (/[<>]|url\s*\(|expression|javascript|vbscript|data:|@import/i.test(val)) {
      continue;
    }
    safeDecls.push(`${prop}:${val}`);
  }

  return safeDecls.length > 0 ? safeDecls.join(';') : null;
}

function sanitizeStyleElementText(rawCss) {
  const normalized = normalizeCssForCheck(rawCss).trim();
  if (!normalized) return null;
  if (/[<>]/.test(normalized) || DANGEROUS_CSS_RE.test(normalized)) {
    return null;
  }
  return normalized;
}

function sanitizeAttribute(tagName, rawAttrName, rawAttrValue) {
  const lowerName = String(rawAttrName || '').toLowerCase();
  if (!lowerName || lowerName.startsWith('on')) return null;

  const canonicalName = ALLOWED_ATTRS.get(lowerName);
  if (!canonicalName) return null;

  const decodedVal = decodeHtmlEntities(String(rawAttrValue ?? '')).trim();
  const compactProtocolVal = normalizeForProtocolCheck(rawAttrValue);

  if (
    compactProtocolVal.includes('javascript:') ||
    compactProtocolVal.includes('vbscript:') ||
    compactProtocolVal.includes('data:image/svg+xml') ||
    compactProtocolVal.includes('data:text/html')
  ) {
    return null;
  }

  if (canonicalName === 'href' || canonicalName === 'xlink:href') {
    if (tagName !== 'use') return null;
    if (!SAFE_FRAGMENT_ID_RE.test(decodedVal)) return null;
    return [canonicalName, decodedVal];
  }

  if (canonicalName === 'xmlns' || canonicalName === 'xmlns:xlink') {
    if (
      canonicalName === 'xmlns' &&
      decodedVal !== 'http://www.w3.org/2000/svg'
    ) {
      return null;
    }
    if (
      canonicalName === 'xmlns:xlink' &&
      decodedVal !== 'http://www.w3.org/1999/xlink'
    ) {
      return null;
    }
    return [canonicalName, decodedVal];
  }

  if (canonicalName === 'clip-path') {
    if (decodedVal.toLowerCase() === 'none') {
      return [canonicalName, 'none'];
    }
    const m = decodedVal.match(SAFE_CLIP_PATH_RE);
    return m ? [canonicalName, `url(${m[1]})`] : null;
  }

  if (canonicalName === 'fill' || canonicalName === 'stroke') {
    if (
      /expression\s*\(|@import|data:|javascript:|vbscript:/i.test(decodedVal) ||
      /url\s*\(/i.test(decodedVal)
    ) {
      const m = decodedVal.match(SAFE_CLIP_PATH_RE);
      return m ? [canonicalName, `url(${m[1]})`] : null;
    }
    return [canonicalName, decodedVal];
  }

  if (canonicalName === 'style') {
    const cleanStyle = sanitizeInlineStyleAttribute(rawAttrValue);
    return cleanStyle ? [canonicalName, cleanStyle] : null;
  }

  return [canonicalName, decodedVal];
}

function parseAttributes(input, startPos) {
  const attrs = [];
  let i = startPos;
  const len = input.length;
  let selfClosing = false;

  while (i < len) {
    while (i < len && /\s/.test(input[i])) i++;
    if (i >= len) break;

    if (input[i] === '/' && input[i + 1] === '>') {
      selfClosing = true;
      i += 2;
      return { attrs, selfClosing, nextPos: i };
    }
    if (input[i] === '>') {
      i += 1;
      return { attrs, selfClosing, nextPos: i };
    }

    const nameStart = i;
    while (i < len && !/[\s=/>]/.test(input[i])) i++;
    const name = input.slice(nameStart, i);
    if (!name) {
      i += 1;
      continue;
    }

    while (i < len && /\s/.test(input[i])) i++;
    let value = '';
    if (i < len && input[i] === '=') {
      i += 1;
      while (i < len && /\s/.test(input[i])) i++;
      if (i < len && (input[i] === '"' || input[i] === "'")) {
        const quote = input[i];
        i += 1;
        const valStart = i;
        while (i < len && input[i] !== quote) i++;
        value = input.slice(valStart, i);
        if (i < len && input[i] === quote) i += 1;
      } else {
        const valStart = i;
        while (i < len && !/[\s>]/.test(input[i])) {
          if (input[i] === '/' && input[i + 1] === '>') break;
          i++;
        }
        value = input.slice(valStart, i);
      }
    }

    attrs.push([name, value]);
  }

  return { attrs, selfClosing, nextPos: i };
}

function tokenizeAndBuildSvgAst(input) {
  const root = { tag: '__root__', attrs: [], children: [] };
  const stack = [root];
  let i = 0;
  const len = input.length;

  while (i < len) {
    const lt = input.indexOf('<', i);
    if (lt === -1) {
      const text = input.slice(i);
      if (text) stack[stack.length - 1].children.push({ type: 'text', text });
      break;
    }

    if (lt > i) {
      stack[stack.length - 1].children.push({
        type: 'text',
        text: input.slice(i, lt),
      });
    }

    // Comments
    if (input.startsWith('<!--', lt)) {
      const endComment = input.indexOf('-->', lt + 4);
      i = endComment === -1 ? len : endComment + 3;
      continue;
    }

    // CDATA sections (ignored so active payloads cannot smuggle markup)
    if (input.startsWith('<![CDATA[', lt)) {
      const endCdata = input.indexOf(']]>', lt + 9);
      i = endCdata === -1 ? len : endCdata + 3;
      continue;
    }

    // Processing instructions <?xml ...?>
    if (input.startsWith('<?', lt)) {
      const endPi = input.indexOf('?>', lt + 2);
      i = endPi === -1 ? len : endPi + 2;
      continue;
    }

    // DOCTYPE / ENTITY declarations
    if (input.startsWith('<!', lt)) {
      let cursor = lt + 2;
      let bracketDepth = 0;
      while (cursor < len) {
        if (input[cursor] === '[') bracketDepth += 1;
        else if (input[cursor] === ']' && bracketDepth > 0) bracketDepth -= 1;
        else if (input[cursor] === '>' && bracketDepth === 0) {
          cursor += 1;
          break;
        }
        cursor += 1;
      }
      i = cursor;
      continue;
    }

    // Closing tag </tag>
    if (input.startsWith('</', lt)) {
      let cursor = lt + 2;
      while (cursor < len && /\s/.test(input[cursor])) cursor++;
      const nameStart = cursor;
      while (cursor < len && !/[\s>]/.test(input[cursor])) cursor++;
      const closeName = input.slice(nameStart, cursor).toLowerCase();
      const gt = input.indexOf('>', cursor);
      i = gt === -1 ? len : gt + 1;

      if (closeName) {
        for (let idx = stack.length - 1; idx >= 1; idx--) {
          if (stack[idx].rawTag === closeName) {
            stack.length = idx;
            break;
          }
        }
      }
      continue;
    }

    // Opening tag <tag ...>
    let cursor = lt + 1;
    while (cursor < len && /\s/.test(input[cursor])) cursor++;
    const nameStart = cursor;
    while (cursor < len && !/[\s=/>]/.test(input[cursor])) cursor++;
    const rawTagName = input.slice(nameStart, cursor).toLowerCase();

    if (!rawTagName || !/^[a-z][a-z0-9:_-]*$/i.test(rawTagName)) {
      i = lt + 1;
      continue;
    }

    const { attrs, selfClosing, nextPos } = parseAttributes(input, cursor);
    i = nextPos;

    // For raw text script/style elements, skip until closing tag so nested markup doesn't break tree
    const node = {
      type: 'element',
      rawTag: rawTagName,
      canonicalTag: CANONICAL_ALLOWED_TAGS.get(rawTagName) || null,
      attrs,
      children: [],
    };
    stack[stack.length - 1].children.push(node);

    if (!selfClosing) {
      if (rawTagName === 'script' || rawTagName === 'style') {
        const closeRe = rawTagName === 'script' ? /<\s*\/\s*script\s*>/i : /<\s*\/\s*style\s*>/i;
        const closeIdx = input.slice(i).search(closeRe);
        if (closeIdx !== -1) {
          if (rawTagName === 'style') {
            node.children.push({ type: 'text', text: input.slice(i, i + closeIdx) });
          }
          const gtIdx = input.indexOf('>', i + closeIdx);
          i = gtIdx === -1 ? len : gtIdx + 1;
        } else {
          i = len;
        }
      } else {
        stack.push(node);
      }
    }
  }

  return root;
}

function findFirstSvgNode(node) {
  if (!node || !Array.isArray(node.children)) return null;
  for (const child of node.children) {
    if (child.type === 'element' && child.canonicalTag === 'svg') {
      return child;
    }
    if (child.type === 'element' && child.canonicalTag) {
      const nested = findFirstSvgNode(child);
      if (nested) return nested;
    }
  }
  return null;
}

function serializeSanitizedNode(node, depth = 0) {
  if (!node || node.type !== 'element' || !node.canonicalTag) {
    return '';
  }

  const tag = node.canonicalTag;
  // Drop nested <svg> unless at root depth 0
  if (tag === 'svg' && depth > 0) {
    return '';
  }

  const cleanAttrs = [];
  const seenAttrNames = new Set();
  for (const [rawName, rawValue] of node.attrs) {
    const sanitized = sanitizeAttribute(tag, rawName, rawValue);
    if (!sanitized) continue;
    const [attrName, attrValue] = sanitized;
    if (seenAttrNames.has(attrName)) continue;
    seenAttrNames.add(attrName);
    cleanAttrs.push(`${attrName}="${escapeXmlAttr(attrValue)}"`);
  }

  if (tag === 'use' && !seenAttrNames.has('href') && !seenAttrNames.has('xlink:href')) {
    return '';
  }

  if (tag === 'style') {
    const rawCss = node.children
      .filter((c) => c.type === 'text')
      .map((c) => c.text)
      .join('');
    const safeCss = sanitizeStyleElementText(rawCss);
    if (!safeCss) return '';
    const attrStr = cleanAttrs.length ? ` ${cleanAttrs.join(' ')}` : '';
    return `<style${attrStr}>${safeCss}</style>`;
  }

  if (tag === 'title' || tag === 'desc') {
    const safeText = decodeHtmlEntities(
      node.children
        .filter((c) => c.type === 'text')
        .map((c) => c.text)
        .join('')
    ).trim();
    const attrStr = cleanAttrs.length ? ` ${cleanAttrs.join(' ')}` : '';
    return `<${tag}${attrStr}>${escapeXmlText(safeText)}</${tag}>`;
  }

  const serializedChildren = [];
  for (const child of node.children) {
    if (child.type === 'element' && child.canonicalTag) {
      const childOut = serializeSanitizedNode(child, depth + 1);
      if (childOut) serializedChildren.push(childOut);
    }
  }

  const attrStr = cleanAttrs.length ? ` ${cleanAttrs.join(' ')}` : '';
  if (VOID_OR_LEAF_GEOMETRY_TAGS.has(tag) && serializedChildren.length === 0) {
    return `<${tag}${attrStr} />`;
  }

  return `<${tag}${attrStr}>${serializedChildren.join('')}</${tag}>`;
}

/**
 * Strict parser-backed SVG allowlist sanitizer.
 * Preserves laser vector geometry (<path>, <rect>, <circle>, <polygon>, <g>, <defs>, <clipPath>, safe <style>, local <use href="#id">)
 * while dropping disallowed tags/subtrees, event handlers, entity/control-char obfuscated URIs, and external/scriptable references.
 */
export function sanitizeLaserSvg(rawSvg) {
  if (typeof rawSvg !== 'string' || !rawSvg.trim()) {
    return '';
  }

  const ast = tokenizeAndBuildSvgAst(rawSvg);
  const svgNode = findFirstSvgNode(ast);
  if (!svgNode) {
    return '';
  }

  return serializeSanitizedNode(svgNode, 0).trim();
}
