// Tiny build-time template engine (no dependencies). Runs in Node only.
//
// Tags
//   {{> partials/name}}                 include src/views/partials/name.html (same context)
//   {{t "key"}} / {{t this.titleKey}}   translated string, HTML-escaped
//   {{path}}                            value from the context, HTML-escaped
//   {{{path}}}                          raw value (trusted content only, e.g. JSON-LD)
//   {{#each list}} … {{/each}}          loop; inside: this, this.x, @index, @number (1-based), @first, @last, @root.x
//   {{#if path}} … {{else}} … {{/if}}   conditional (empty arrays/objects count as false)
//   {{#unless path}} … {{/unless}}      negated conditional
//   {{picture "id" sizes="…" class="…" eager}}   responsive <picture> (lazy unless eager)
//   {{icon "name" dir size="md" class="…"}}      inline SVG icon from src/icons/sprite.svg
//   {{asset "id"}}                      public URL of an asset (e.g. logo SVG)
//
// Errors include the file name and line number.

export class TemplateError extends Error {}

const TAG = /\{\{(\{)?\s*([\s\S]*?)\s*\}?\}\}/g;

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/** Split tag arguments: "quoted", key="value", key=path, bare words. */
function parseArgs(text) {
  const positional = [];
  const named = {};
  const flags = new Set();
  for (const m of text.matchAll(/([\w-]+)="([^"]*)"|([\w-]+)=([^\s"]+)|"([^"]*)"|([^\s"]+)/g)) {
    if (m[1]) named[m[1]] = { literal: m[2] };
    else if (m[3]) named[m[3]] = { path: m[4] };
    else if (m[5] !== undefined) positional.push({ literal: m[5] });
    else positional.push({ path: m[6] });
  }
  for (const p of positional) if (p.path && /^[a-z-]+$/.test(p.path)) flags.add(p.path);
  return { positional, named, flags };
}

/** Look up a dotted path in the scope chain. */
function resolve(path, scopes, where) {
  if (path === 'this') return scopes[0].this;
  if (path.startsWith('@root.')) return dig(scopes.at(-1).this, path.slice(6));
  if (path.startsWith('@')) {
    for (const s of scopes) if (path in s) return s[path];
    throw new TemplateError(`${where}: ${path} used outside {{#each}}`);
  }
  if (path.startsWith('this.')) return dig(scopes[0].this, path.slice(5));
  for (const s of scopes) {
    const value = dig(s.this, path);
    if (value !== undefined) return value;
  }
  return undefined;
}

function dig(obj, path) {
  return path.split('.').reduce((acc, key) => (acc == null ? undefined : acc[key]), obj);
}

const truthy = (v) => (Array.isArray(v) ? v.length > 0 : v && typeof v === 'object' ? Object.keys(v).length > 0 : Boolean(v));

/**
 * Render a template string.
 * @param {string} source
 * @param {object} context
 * @param {object} env  { file, loadPartial(name) → {source,file}, t(key, where), picture(id, args, where),
 *                        icon(name, args, where), asset(id, where) }
 */
export function render(source, context, env) {
  const tree = parseWithElse(source, env.file ?? 'template');
  return renderNodes(tree.children, [{ this: context }], env);
}

function renderNodes(nodes, scopes, env) {
  let out = '';
  for (const node of nodes) out += renderNode(node, scopes, env);
  return out;
}

function argValue(arg, scopes, where) {
  if (!arg) return undefined;
  return arg.literal !== undefined ? arg.literal : resolve(arg.path, scopes, where);
}

function renderNode(node, scopes, env) {
  switch (node.type) {
    case 'text':
      return node.value;
    case 'var': {
      const value = resolve(node.path, scopes, node.where);
      if (value === undefined) throw new TemplateError(`${node.where}: "${node.path}" is undefined`);
      return escapeHtml(value);
    }
    case 'raw': {
      const value = resolve(node.path, scopes, node.where);
      if (value === undefined) throw new TemplateError(`${node.where}: "${node.path}" is undefined`);
      return String(value);
    }
    case 't': {
      const key = argValue(node.args.positional[0], scopes, node.where);
      if (!key) throw new TemplateError(`${node.where}: {{t}} needs a key`);
      return escapeHtml(env.t(key, node.where));
    }
    case 'picture': {
      const id = argValue(node.args.positional[0], scopes, node.where);
      return env.picture(id, { ...namedValues(node.args.named, scopes, node.where), eager: node.args.flags.has('eager') }, node.where);
    }
    case 'icon': {
      const name = argValue(node.args.positional[0], scopes, node.where);
      return env.icon(name, { ...namedValues(node.args.named, scopes, node.where), dir: node.args.flags.has('dir') }, node.where);
    }
    case 'asset': {
      const id = argValue(node.args.positional[0], scopes, node.where);
      return escapeHtml(env.asset(id, node.where));
    }
    case 'partial': {
      const { source, file } = env.loadPartial(node.name, node.where);
      const tree = parseWithElse(source, file);
      return renderNodes(tree.children, scopes, { ...env, file });
    }
    case 'if':
    case 'unless': {
      const value = truthy(resolve(node.path, scopes, node.where));
      const pass = node.type === 'if' ? value : !value;
      return renderNodes(pass ? node.children : node.alternate ?? [], scopes, env);
    }
    case 'each': {
      const list = resolve(node.path, scopes, node.where);
      if (list == null) return '';
      if (!Array.isArray(list)) throw new TemplateError(`${node.where}: {{#each ${node.path}}} expects an array`);
      return list
        .map((item, index) =>
          renderNodes(node.children, [{ this: item, '@index': index, '@number': index + 1, '@first': index === 0, '@last': index === list.length - 1 }, ...scopes], env),
        )
        .join('');
    }
    default:
      throw new TemplateError(`${node.where}: unknown node ${node.type}`);
  }
}

/** Parse, routing nodes after {{else}} into the alternate branch. */
function parseWithElse(source, file) {
  const root = { type: 'root', children: [] };
  const stack = [{ node: root, target: root.children }];
  let last = 0;
  const lineAt = (index) => source.slice(0, index).split('\n').length;

  for (const m of source.matchAll(TAG)) {
    const [raw, triple, body] = m;
    const frame = stack[stack.length - 1];
    if (m.index > last) frame.target.push({ type: 'text', value: source.slice(last, m.index) });
    last = m.index + raw.length;
    const where = `${file}:${lineAt(m.index)}`;

    if (triple) {
      frame.target.push({ type: 'raw', path: body.trim(), where });
    } else if (body.startsWith('#')) {
      const [name, ...rest] = body.slice(1).split(/\s+/);
      if (!['each', 'if', 'unless'].includes(name)) throw new TemplateError(`${where}: unknown block "#${name}"`);
      const node = { type: name, path: rest.join(' '), children: [], alternate: null, where };
      frame.target.push(node);
      stack.push({ node, target: node.children });
    } else if (body === 'else') {
      if (frame.node.type !== 'if' && frame.node.type !== 'unless') throw new TemplateError(`${where}: {{else}} outside {{#if}}`);
      frame.node.alternate = [];
      frame.target = frame.node.alternate;
    } else if (body.startsWith('/')) {
      const name = body.slice(1).trim();
      if (frame.node.type !== name) throw new TemplateError(`${where}: unexpected {{/${name}}}`);
      stack.pop();
    } else if (body.startsWith('>')) {
      frame.target.push({ type: 'partial', name: body.slice(1).trim(), where });
    } else {
      const [head, ...rest] = body.split(/\s+/);
      frame.target.push(
        ['t', 'picture', 'icon', 'asset'].includes(head)
          ? { type: head, args: parseArgs(rest.join(' ')), where }
          : { type: 'var', path: body, where },
      );
    }
  }
  if (last < source.length) stack[stack.length - 1].target.push({ type: 'text', value: source.slice(last) });
  if (stack.length > 1) {
    const open = stack[stack.length - 1].node;
    throw new TemplateError(`${open.where}: {{#${open.type}}} is never closed`);
  }
  return root;
}

export { escapeHtml };

/** Resolve named tag arguments: key="literal" or key=context.path. */
function namedValues(named, scopes, where) {
  const out = {};
  for (const [key, arg] of Object.entries(named)) {
    const value = argValue(arg, scopes, where);
    if (value === undefined) throw new TemplateError(`${where}: ${key}=${arg.path} is undefined`);
    out[key] = value;
  }
  return out;
}
