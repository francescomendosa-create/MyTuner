var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// node_modules/unenv/dist/runtime/_internal/utils.mjs
// @__NO_SIDE_EFFECTS__
function createNotImplementedError(name) {
  return new Error(`[unenv] ${name} is not implemented yet!`);
}
__name(createNotImplementedError, "createNotImplementedError");
// @__NO_SIDE_EFFECTS__
function notImplemented(name) {
  const fn = /* @__PURE__ */ __name(() => {
    throw /* @__PURE__ */ createNotImplementedError(name);
  }, "fn");
  return Object.assign(fn, { __unenv__: true });
}
__name(notImplemented, "notImplemented");

// node_modules/unenv/dist/runtime/node/internal/perf_hooks/performance.mjs
var _timeOrigin = globalThis.performance?.timeOrigin ?? Date.now();
var _performanceNow = globalThis.performance?.now ? globalThis.performance.now.bind(globalThis.performance) : () => Date.now() - _timeOrigin;
var nodeTiming = {
  name: "node",
  entryType: "node",
  startTime: 0,
  duration: 0,
  nodeStart: 0,
  v8Start: 0,
  bootstrapComplete: 0,
  environment: 0,
  loopStart: 0,
  loopExit: 0,
  idleTime: 0,
  uvMetricsInfo: {
    loopCount: 0,
    events: 0,
    eventsWaiting: 0
  },
  detail: void 0,
  toJSON() {
    return this;
  }
};
var PerformanceEntry = class {
  static {
    __name(this, "PerformanceEntry");
  }
  __unenv__ = true;
  detail;
  entryType = "event";
  name;
  startTime;
  constructor(name, options) {
    this.name = name;
    this.startTime = options?.startTime || _performanceNow();
    this.detail = options?.detail;
  }
  get duration() {
    return _performanceNow() - this.startTime;
  }
  toJSON() {
    return {
      name: this.name,
      entryType: this.entryType,
      startTime: this.startTime,
      duration: this.duration,
      detail: this.detail
    };
  }
};
var PerformanceMark = class PerformanceMark2 extends PerformanceEntry {
  static {
    __name(this, "PerformanceMark");
  }
  entryType = "mark";
  constructor() {
    super(...arguments);
  }
  get duration() {
    return 0;
  }
};
var PerformanceMeasure = class extends PerformanceEntry {
  static {
    __name(this, "PerformanceMeasure");
  }
  entryType = "measure";
};
var PerformanceResourceTiming = class extends PerformanceEntry {
  static {
    __name(this, "PerformanceResourceTiming");
  }
  entryType = "resource";
  serverTiming = [];
  connectEnd = 0;
  connectStart = 0;
  decodedBodySize = 0;
  domainLookupEnd = 0;
  domainLookupStart = 0;
  encodedBodySize = 0;
  fetchStart = 0;
  initiatorType = "";
  name = "";
  nextHopProtocol = "";
  redirectEnd = 0;
  redirectStart = 0;
  requestStart = 0;
  responseEnd = 0;
  responseStart = 0;
  secureConnectionStart = 0;
  startTime = 0;
  transferSize = 0;
  workerStart = 0;
  responseStatus = 0;
};
var PerformanceObserverEntryList = class {
  static {
    __name(this, "PerformanceObserverEntryList");
  }
  __unenv__ = true;
  getEntries() {
    return [];
  }
  getEntriesByName(_name, _type) {
    return [];
  }
  getEntriesByType(type) {
    return [];
  }
};
var Performance = class {
  static {
    __name(this, "Performance");
  }
  __unenv__ = true;
  timeOrigin = _timeOrigin;
  eventCounts = /* @__PURE__ */ new Map();
  _entries = [];
  _resourceTimingBufferSize = 0;
  navigation = void 0;
  timing = void 0;
  timerify(_fn, _options) {
    throw createNotImplementedError("Performance.timerify");
  }
  get nodeTiming() {
    return nodeTiming;
  }
  eventLoopUtilization() {
    return {};
  }
  markResourceTiming() {
    return new PerformanceResourceTiming("");
  }
  onresourcetimingbufferfull = null;
  now() {
    if (this.timeOrigin === _timeOrigin) {
      return _performanceNow();
    }
    return Date.now() - this.timeOrigin;
  }
  clearMarks(markName) {
    this._entries = markName ? this._entries.filter((e) => e.name !== markName) : this._entries.filter((e) => e.entryType !== "mark");
  }
  clearMeasures(measureName) {
    this._entries = measureName ? this._entries.filter((e) => e.name !== measureName) : this._entries.filter((e) => e.entryType !== "measure");
  }
  clearResourceTimings() {
    this._entries = this._entries.filter((e) => e.entryType !== "resource" || e.entryType !== "navigation");
  }
  getEntries() {
    return this._entries;
  }
  getEntriesByName(name, type) {
    return this._entries.filter((e) => e.name === name && (!type || e.entryType === type));
  }
  getEntriesByType(type) {
    return this._entries.filter((e) => e.entryType === type);
  }
  mark(name, options) {
    const entry = new PerformanceMark(name, options);
    this._entries.push(entry);
    return entry;
  }
  measure(measureName, startOrMeasureOptions, endMark) {
    let start;
    let end;
    if (typeof startOrMeasureOptions === "string") {
      start = this.getEntriesByName(startOrMeasureOptions, "mark")[0]?.startTime;
      end = this.getEntriesByName(endMark, "mark")[0]?.startTime;
    } else {
      start = Number.parseFloat(startOrMeasureOptions?.start) || this.now();
      end = Number.parseFloat(startOrMeasureOptions?.end) || this.now();
    }
    const entry = new PerformanceMeasure(measureName, {
      startTime: start,
      detail: {
        start,
        end
      }
    });
    this._entries.push(entry);
    return entry;
  }
  setResourceTimingBufferSize(maxSize) {
    this._resourceTimingBufferSize = maxSize;
  }
  addEventListener(type, listener, options) {
    throw createNotImplementedError("Performance.addEventListener");
  }
  removeEventListener(type, listener, options) {
    throw createNotImplementedError("Performance.removeEventListener");
  }
  dispatchEvent(event) {
    throw createNotImplementedError("Performance.dispatchEvent");
  }
  toJSON() {
    return this;
  }
};
var PerformanceObserver = class {
  static {
    __name(this, "PerformanceObserver");
  }
  __unenv__ = true;
  static supportedEntryTypes = [];
  _callback = null;
  constructor(callback) {
    this._callback = callback;
  }
  takeRecords() {
    return [];
  }
  disconnect() {
    throw createNotImplementedError("PerformanceObserver.disconnect");
  }
  observe(options) {
    throw createNotImplementedError("PerformanceObserver.observe");
  }
  bind(fn) {
    return fn;
  }
  runInAsyncScope(fn, thisArg, ...args) {
    return fn.call(thisArg, ...args);
  }
  asyncId() {
    return 0;
  }
  triggerAsyncId() {
    return 0;
  }
  emitDestroy() {
    return this;
  }
};
var performance = globalThis.performance && "addEventListener" in globalThis.performance ? globalThis.performance : new Performance();

// node_modules/@cloudflare/unenv-preset/dist/runtime/polyfill/performance.mjs
if (!("__unenv__" in performance)) {
  const proto = Performance.prototype;
  for (const key of Object.getOwnPropertyNames(proto)) {
    if (key !== "constructor" && !(key in performance)) {
      const desc = Object.getOwnPropertyDescriptor(proto, key);
      if (desc) {
        Object.defineProperty(performance, key, desc);
      }
    }
  }
}
globalThis.performance = performance;
globalThis.Performance = Performance;
globalThis.PerformanceEntry = PerformanceEntry;
globalThis.PerformanceMark = PerformanceMark;
globalThis.PerformanceMeasure = PerformanceMeasure;
globalThis.PerformanceObserver = PerformanceObserver;
globalThis.PerformanceObserverEntryList = PerformanceObserverEntryList;
globalThis.PerformanceResourceTiming = PerformanceResourceTiming;

// node_modules/unenv/dist/runtime/node/internal/process/hrtime.mjs
var hrtime = /* @__PURE__ */ Object.assign(/* @__PURE__ */ __name(function hrtime2(startTime) {
  const now = Date.now();
  const seconds = Math.trunc(now / 1e3);
  const nanos = now % 1e3 * 1e6;
  if (startTime) {
    let diffSeconds = seconds - startTime[0];
    let diffNanos = nanos - startTime[0];
    if (diffNanos < 0) {
      diffSeconds = diffSeconds - 1;
      diffNanos = 1e9 + diffNanos;
    }
    return [diffSeconds, diffNanos];
  }
  return [seconds, nanos];
}, "hrtime"), { bigint: /* @__PURE__ */ __name(function bigint() {
  return BigInt(Date.now() * 1e6);
}, "bigint") });

// node_modules/unenv/dist/runtime/node/internal/process/process.mjs
import { EventEmitter } from "node:events";

// node_modules/unenv/dist/runtime/node/internal/tty/read-stream.mjs
var ReadStream = class {
  static {
    __name(this, "ReadStream");
  }
  fd;
  isRaw = false;
  isTTY = false;
  constructor(fd) {
    this.fd = fd;
  }
  setRawMode(mode) {
    this.isRaw = mode;
    return this;
  }
};

// node_modules/unenv/dist/runtime/node/internal/tty/write-stream.mjs
var WriteStream = class {
  static {
    __name(this, "WriteStream");
  }
  fd;
  columns = 80;
  rows = 24;
  isTTY = false;
  constructor(fd) {
    this.fd = fd;
  }
  clearLine(dir, callback) {
    callback && callback();
    return false;
  }
  clearScreenDown(callback) {
    callback && callback();
    return false;
  }
  cursorTo(x, y, callback) {
    callback && typeof callback === "function" && callback();
    return false;
  }
  moveCursor(dx, dy, callback) {
    callback && callback();
    return false;
  }
  getColorDepth(env2) {
    return 1;
  }
  hasColors(count, env2) {
    return false;
  }
  getWindowSize() {
    return [this.columns, this.rows];
  }
  write(str, encoding, cb) {
    if (str instanceof Uint8Array) {
      str = new TextDecoder().decode(str);
    }
    try {
      console.log(str);
    } catch {
    }
    cb && typeof cb === "function" && cb();
    return false;
  }
};

// node_modules/unenv/dist/runtime/node/internal/process/node-version.mjs
var NODE_VERSION = "22.14.0";

// node_modules/unenv/dist/runtime/node/internal/process/process.mjs
var Process = class _Process extends EventEmitter {
  static {
    __name(this, "Process");
  }
  env;
  hrtime;
  nextTick;
  constructor(impl) {
    super();
    this.env = impl.env;
    this.hrtime = impl.hrtime;
    this.nextTick = impl.nextTick;
    for (const prop of [...Object.getOwnPropertyNames(_Process.prototype), ...Object.getOwnPropertyNames(EventEmitter.prototype)]) {
      const value = this[prop];
      if (typeof value === "function") {
        this[prop] = value.bind(this);
      }
    }
  }
  // --- event emitter ---
  emitWarning(warning, type, code) {
    console.warn(`${code ? `[${code}] ` : ""}${type ? `${type}: ` : ""}${warning}`);
  }
  emit(...args) {
    return super.emit(...args);
  }
  listeners(eventName) {
    return super.listeners(eventName);
  }
  // --- stdio (lazy initializers) ---
  #stdin;
  #stdout;
  #stderr;
  get stdin() {
    return this.#stdin ??= new ReadStream(0);
  }
  get stdout() {
    return this.#stdout ??= new WriteStream(1);
  }
  get stderr() {
    return this.#stderr ??= new WriteStream(2);
  }
  // --- cwd ---
  #cwd = "/";
  chdir(cwd2) {
    this.#cwd = cwd2;
  }
  cwd() {
    return this.#cwd;
  }
  // --- dummy props and getters ---
  arch = "";
  platform = "";
  argv = [];
  argv0 = "";
  execArgv = [];
  execPath = "";
  title = "";
  pid = 200;
  ppid = 100;
  get version() {
    return `v${NODE_VERSION}`;
  }
  get versions() {
    return { node: NODE_VERSION };
  }
  get allowedNodeEnvironmentFlags() {
    return /* @__PURE__ */ new Set();
  }
  get sourceMapsEnabled() {
    return false;
  }
  get debugPort() {
    return 0;
  }
  get throwDeprecation() {
    return false;
  }
  get traceDeprecation() {
    return false;
  }
  get features() {
    return {};
  }
  get release() {
    return {};
  }
  get connected() {
    return false;
  }
  get config() {
    return {};
  }
  get moduleLoadList() {
    return [];
  }
  constrainedMemory() {
    return 0;
  }
  availableMemory() {
    return 0;
  }
  uptime() {
    return 0;
  }
  resourceUsage() {
    return {};
  }
  // --- noop methods ---
  ref() {
  }
  unref() {
  }
  // --- unimplemented methods ---
  umask() {
    throw createNotImplementedError("process.umask");
  }
  getBuiltinModule() {
    return void 0;
  }
  getActiveResourcesInfo() {
    throw createNotImplementedError("process.getActiveResourcesInfo");
  }
  exit() {
    throw createNotImplementedError("process.exit");
  }
  reallyExit() {
    throw createNotImplementedError("process.reallyExit");
  }
  kill() {
    throw createNotImplementedError("process.kill");
  }
  abort() {
    throw createNotImplementedError("process.abort");
  }
  dlopen() {
    throw createNotImplementedError("process.dlopen");
  }
  setSourceMapsEnabled() {
    throw createNotImplementedError("process.setSourceMapsEnabled");
  }
  loadEnvFile() {
    throw createNotImplementedError("process.loadEnvFile");
  }
  disconnect() {
    throw createNotImplementedError("process.disconnect");
  }
  cpuUsage() {
    throw createNotImplementedError("process.cpuUsage");
  }
  setUncaughtExceptionCaptureCallback() {
    throw createNotImplementedError("process.setUncaughtExceptionCaptureCallback");
  }
  hasUncaughtExceptionCaptureCallback() {
    throw createNotImplementedError("process.hasUncaughtExceptionCaptureCallback");
  }
  initgroups() {
    throw createNotImplementedError("process.initgroups");
  }
  openStdin() {
    throw createNotImplementedError("process.openStdin");
  }
  assert() {
    throw createNotImplementedError("process.assert");
  }
  binding() {
    throw createNotImplementedError("process.binding");
  }
  // --- attached interfaces ---
  permission = { has: /* @__PURE__ */ notImplemented("process.permission.has") };
  report = {
    directory: "",
    filename: "",
    signal: "SIGUSR2",
    compact: false,
    reportOnFatalError: false,
    reportOnSignal: false,
    reportOnUncaughtException: false,
    getReport: /* @__PURE__ */ notImplemented("process.report.getReport"),
    writeReport: /* @__PURE__ */ notImplemented("process.report.writeReport")
  };
  finalization = {
    register: /* @__PURE__ */ notImplemented("process.finalization.register"),
    unregister: /* @__PURE__ */ notImplemented("process.finalization.unregister"),
    registerBeforeExit: /* @__PURE__ */ notImplemented("process.finalization.registerBeforeExit")
  };
  memoryUsage = Object.assign(() => ({
    arrayBuffers: 0,
    rss: 0,
    external: 0,
    heapTotal: 0,
    heapUsed: 0
  }), { rss: /* @__PURE__ */ __name(() => 0, "rss") });
  // --- undefined props ---
  mainModule = void 0;
  domain = void 0;
  // optional
  send = void 0;
  exitCode = void 0;
  channel = void 0;
  getegid = void 0;
  geteuid = void 0;
  getgid = void 0;
  getgroups = void 0;
  getuid = void 0;
  setegid = void 0;
  seteuid = void 0;
  setgid = void 0;
  setgroups = void 0;
  setuid = void 0;
  // internals
  _events = void 0;
  _eventsCount = void 0;
  _exiting = void 0;
  _maxListeners = void 0;
  _debugEnd = void 0;
  _debugProcess = void 0;
  _fatalException = void 0;
  _getActiveHandles = void 0;
  _getActiveRequests = void 0;
  _kill = void 0;
  _preload_modules = void 0;
  _rawDebug = void 0;
  _startProfilerIdleNotifier = void 0;
  _stopProfilerIdleNotifier = void 0;
  _tickCallback = void 0;
  _disconnect = void 0;
  _handleQueue = void 0;
  _pendingMessage = void 0;
  _channel = void 0;
  _send = void 0;
  _linkedBinding = void 0;
};

// node_modules/@cloudflare/unenv-preset/dist/runtime/node/process.mjs
var globalProcess = globalThis["process"];
var getBuiltinModule = globalProcess.getBuiltinModule;
var workerdProcess = getBuiltinModule("node:process");
var unenvProcess = new Process({
  env: globalProcess.env,
  hrtime,
  // `nextTick` is available from workerd process v1
  nextTick: workerdProcess.nextTick
});
var { exit, features, platform } = workerdProcess;
var {
  _channel,
  _debugEnd,
  _debugProcess,
  _disconnect,
  _events,
  _eventsCount,
  _exiting,
  _fatalException,
  _getActiveHandles,
  _getActiveRequests,
  _handleQueue,
  _kill,
  _linkedBinding,
  _maxListeners,
  _pendingMessage,
  _preload_modules,
  _rawDebug,
  _send,
  _startProfilerIdleNotifier,
  _stopProfilerIdleNotifier,
  _tickCallback,
  abort,
  addListener,
  allowedNodeEnvironmentFlags,
  arch,
  argv,
  argv0,
  assert,
  availableMemory,
  binding,
  channel,
  chdir,
  config,
  connected,
  constrainedMemory,
  cpuUsage,
  cwd,
  debugPort,
  disconnect,
  dlopen,
  domain,
  emit,
  emitWarning,
  env,
  eventNames,
  execArgv,
  execPath,
  exitCode,
  finalization,
  getActiveResourcesInfo,
  getegid,
  geteuid,
  getgid,
  getgroups,
  getMaxListeners,
  getuid,
  hasUncaughtExceptionCaptureCallback,
  hrtime: hrtime3,
  initgroups,
  kill,
  listenerCount,
  listeners,
  loadEnvFile,
  mainModule,
  memoryUsage,
  moduleLoadList,
  nextTick,
  off,
  on,
  once,
  openStdin,
  permission,
  pid,
  ppid,
  prependListener,
  prependOnceListener,
  rawListeners,
  reallyExit,
  ref,
  release,
  removeAllListeners,
  removeListener,
  report,
  resourceUsage,
  send,
  setegid,
  seteuid,
  setgid,
  setgroups,
  setMaxListeners,
  setSourceMapsEnabled,
  setuid,
  setUncaughtExceptionCaptureCallback,
  sourceMapsEnabled,
  stderr,
  stdin,
  stdout,
  throwDeprecation,
  title,
  traceDeprecation,
  umask,
  unref,
  uptime,
  version,
  versions
} = unenvProcess;
var _process = {
  abort,
  addListener,
  allowedNodeEnvironmentFlags,
  hasUncaughtExceptionCaptureCallback,
  setUncaughtExceptionCaptureCallback,
  loadEnvFile,
  sourceMapsEnabled,
  arch,
  argv,
  argv0,
  chdir,
  config,
  connected,
  constrainedMemory,
  availableMemory,
  cpuUsage,
  cwd,
  debugPort,
  dlopen,
  disconnect,
  emit,
  emitWarning,
  env,
  eventNames,
  execArgv,
  execPath,
  exit,
  finalization,
  features,
  getBuiltinModule,
  getActiveResourcesInfo,
  getMaxListeners,
  hrtime: hrtime3,
  kill,
  listeners,
  listenerCount,
  memoryUsage,
  nextTick,
  on,
  off,
  once,
  pid,
  platform,
  ppid,
  prependListener,
  prependOnceListener,
  rawListeners,
  release,
  removeAllListeners,
  removeListener,
  report,
  resourceUsage,
  setMaxListeners,
  setSourceMapsEnabled,
  stderr,
  stdin,
  stdout,
  title,
  throwDeprecation,
  traceDeprecation,
  umask,
  uptime,
  version,
  versions,
  // @ts-expect-error old API
  domain,
  initgroups,
  moduleLoadList,
  reallyExit,
  openStdin,
  assert,
  binding,
  send,
  exitCode,
  channel,
  getegid,
  geteuid,
  getgid,
  getgroups,
  getuid,
  setegid,
  seteuid,
  setgid,
  setgroups,
  setuid,
  permission,
  mainModule,
  _events,
  _eventsCount,
  _exiting,
  _maxListeners,
  _debugEnd,
  _debugProcess,
  _fatalException,
  _getActiveHandles,
  _getActiveRequests,
  _kill,
  _preload_modules,
  _rawDebug,
  _startProfilerIdleNotifier,
  _stopProfilerIdleNotifier,
  _tickCallback,
  _disconnect,
  _handleQueue,
  _pendingMessage,
  _channel,
  _send,
  _linkedBinding
};
var process_default = _process;

// node_modules/wrangler/_virtual_unenv_global_polyfill-@cloudflare-unenv-preset-node-process
globalThis.process = process_default;

// web-push.js
var enc = new TextEncoder();
var MAX_PLAINTEXT = 3993;
function toB64u(bytes) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
__name(toB64u, "toB64u");
function fromB64u(s) {
  return Uint8Array.from(atob(String(s || "").replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
}
__name(fromB64u, "fromB64u");
function concat(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of parts) {
    out.set(p, i);
    i += p.length;
  }
  return out;
}
__name(concat, "concat");
async function signVapidJwt(claims, vapid) {
  const pub = fromB64u(vapid.publicKey);
  if (pub.length !== 65 || pub[0] !== 4) throw new Error("VAPID public key invalid");
  const key = await crypto.subtle.importKey(
    "jwk",
    { kty: "EC", crv: "P-256", x: toB64u(pub.slice(1, 33)), y: toB64u(pub.slice(33)), d: vapid.privateKey },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );
  const unsigned = `${toB64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })))}.${toB64u(enc.encode(JSON.stringify(claims)))}`;
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(unsigned));
  return `${unsigned}.${toB64u(new Uint8Array(sig))}`;
}
__name(signVapidJwt, "signVapidJwt");
async function vapidAuthorization(endpoint, vapid) {
  const exp = Math.floor(Date.now() / 1e3) + 12 * 60 * 60;
  const jwt = await signVapidJwt({ aud: new URL(endpoint).origin, exp, sub: vapid.subject }, vapid);
  return `vapid t=${jwt}, k=${vapid.publicKey}`;
}
__name(vapidAuthorization, "vapidAuthorization");
async function hkdf(salt, ikm, info, bytes) {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, bytes * 8));
}
__name(hkdf, "hkdf");
async function encryptPayload(plaintext, sub) {
  if (plaintext.length > MAX_PLAINTEXT) throw new Error("payload troppo grande");
  const uaPublic = fromB64u(sub.keys.p256dh);
  const authSecret = fromB64u(sub.keys.auth);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const as = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", as.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdhSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, as.privateKey, 256));
  const ikm = await hkdf(authSecret, ecdhSecret, concat(enc.encode("WebPush: info\0"), uaPublic, asPublic), 32);
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const aes = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, concat(plaintext, new Uint8Array([2])));
  const header = new Uint8Array(86);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, 4096);
  header[20] = 65;
  header.set(asPublic, 21);
  return concat(header, new Uint8Array(ciphertext));
}
__name(encryptPayload, "encryptPayload");
async function sendPush(sub, payload, vapid, opts = {}) {
  const headers = {
    Authorization: await vapidAuthorization(sub.endpoint, vapid),
    TTL: String(opts.ttl ?? 86400)
  };
  if (opts.urgency) headers.Urgency = opts.urgency;
  if (opts.topic) headers.Topic = opts.topic;
  let body = null;
  if (payload != null) {
    body = await encryptPayload(enc.encode(typeof payload === "string" ? payload : JSON.stringify(payload)), sub);
    headers["Content-Encoding"] = "aes128gcm";
    headers["Content-Type"] = "application/octet-stream";
  }
  return fetch(sub.endpoint, { method: "POST", headers, body });
}
__name(sendPush, "sendPush");
function isPushSubscription(x) {
  if (!x || typeof x.endpoint !== "string") return false;
  if (!x.keys || typeof x.keys.p256dh !== "string" || typeof x.keys.auth !== "string") return false;
  try {
    const u = new URL(x.endpoint);
    if (u.protocol !== "https:") return false;
    const h = u.hostname;
    return h === "fcm.googleapis.com" || h.endsWith(".notify.windows.com") || h.endsWith(".push.apple.com") || h === "updates.push.services.mozilla.com" || h.endsWith(".googleapis.com");
  } catch (e) {
    return false;
  }
}
__name(isPushSubscription, "isPushSubscription");

// fcm-send.js
var enc2 = new TextEncoder();
function toB64u2(bytes) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
__name(toB64u2, "toB64u");
function pemToArrayBuffer(pem) {
  const b64 = String(pem || "").replace(/-----BEGIN [^-]+-----/g, "").replace(/-----END [^-]+-----/g, "").replace(/\s+/g, "");
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out.buffer;
}
__name(pemToArrayBuffer, "pemToArrayBuffer");
async function importPrivateKey(pem) {
  return crypto.subtle.importKey(
    "pkcs8",
    pemToArrayBuffer(pem),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
}
__name(importPrivateKey, "importPrivateKey");
async function googleAccessToken(serviceAccount) {
  const now = Math.floor(Date.now() / 1e3);
  const header = { alg: "RS256", typ: "JWT" };
  const claim = {
    iss: serviceAccount.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600
  };
  const unsigned = `${toB64u2(enc2.encode(JSON.stringify(header)))}.${toB64u2(enc2.encode(JSON.stringify(claim)))}`;
  const key = await importPrivateKey(serviceAccount.private_key);
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, enc2.encode(unsigned)));
  const jwt = `${unsigned}.${toB64u2(sig)}`;
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `grant_type=${encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer")}&assertion=${encodeURIComponent(jwt)}`
  });
  const json3 = await res.json().catch(() => ({}));
  if (!res.ok || !json3.access_token) {
    throw new Error(`oauth ${res.status}: ${JSON.stringify(json3)}`);
  }
  return json3.access_token;
}
__name(googleAccessToken, "googleAccessToken");
function parseServiceAccount(raw) {
  if (!raw) return null;
  if (typeof raw === "object") return raw;
  try {
    return JSON.parse(String(raw));
  } catch (e) {
    return null;
  }
}
__name(parseServiceAccount, "parseServiceAccount");
async function sendFcmDataMessage(envOrKey, token, data = {}) {
  if (!token) return { ok: false, reason: "missing_token" };
  const sa = parseServiceAccount(envOrKey?.FCM_SERVICE_ACCOUNT || envOrKey);
  if (sa?.client_email && sa?.private_key && sa?.project_id) {
    try {
      const access = await googleAccessToken(sa);
      const body = {
        message: {
          token: String(token),
          android: {
            priority: "HIGH",
            ttl: "120s"
          },
          data: {
            action: String(data.action || "power"),
            value: String(data.value ?? "fcm")
          }
        }
      };
      const res = await fetch(
        `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(sa.project_id)}/messages:send`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${access}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify(body)
        }
      );
      const text = await res.text();
      let json3 = null;
      try {
        json3 = JSON.parse(text);
      } catch (e) {
      }
      return { ok: res.ok, status: res.status, body: json3 || text, api: "v1" };
    } catch (e) {
      return { ok: false, reason: String(e?.message || e), api: "v1" };
    }
  }
  const serverKey = typeof envOrKey === "string" ? envOrKey : envOrKey?.FCM_SERVER_KEY || "";
  if (!serverKey) return { ok: false, reason: "missing_credentials" };
  try {
    const res = await fetch("https://fcm.googleapis.com/fcm/send", {
      method: "POST",
      headers: {
        Authorization: `key=${serverKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        to: token,
        priority: "high",
        content_available: true,
        data: {
          action: String(data.action || "power"),
          value: String(data.value ?? "fcm")
        }
      })
    });
    const text = await res.text();
    let json3 = null;
    try {
      json3 = JSON.parse(text);
    } catch (e) {
    }
    const ok = res.ok && (!json3 || json3.success !== 0);
    return { ok, status: res.status, body: json3 || text, api: "legacy" };
  } catch (e) {
    return { ok: false, reason: String(e?.message || e), api: "legacy" };
  }
}
__name(sendFcmDataMessage, "sendFcmDataMessage");

// remote-hub.js
function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-store"
    }
  });
}
__name(json, "json");
var STICKY_MS = 24 * 60 * 60 * 1e3;
var LIVE_SEEN_MS = 10 * 60 * 1e3;
function wsOpen(ws) {
  return Boolean(ws && ws.readyState === 1);
}
__name(wsOpen, "wsOpen");
var RemoteHub = class {
  static {
    __name(this, "RemoteHub");
  }
  constructor(state, env2) {
    this.state = state;
    this.env = env2;
    this.radios = /* @__PURE__ */ new Map();
    this.controls = /* @__PURE__ */ new Map();
    this._loaded = false;
  }
  vapid() {
    const publicKey = this.env?.VAPID_PUBLIC_KEY || "";
    const privateKey = this.env?.VAPID_PRIVATE_KEY || "";
    const subject = this.env?.VAPID_SUBJECT || "mailto:mytuner@workers.dev";
    if (!publicKey || !privateKey) return null;
    return { publicKey, privateKey, subject };
  }
  async ensureLoaded() {
    if (this._loaded) return;
    this._loaded = true;
    try {
      const saved = await this.state.storage.get("radios");
      if (!saved || typeof saved !== "object") return;
      for (const [id, row] of Object.entries(saved)) {
        if (!id || !row) continue;
        this.radios.set(id, {
          id,
          name: String(row.name || "MyTuner").slice(0, 48),
          kind: String(row.kind || "device").slice(0, 32),
          ws: null,
          guardWs: null,
          seen: Number(row.seen) || Date.now(),
          stickyUntil: Number(row.stickyUntil) || Date.now() + STICKY_MS,
          snapshot: row.snapshot && typeof row.snapshot === "object" ? row.snapshot : { standby: true, power: false },
          pendingCmds: Array.isArray(row.pendingCmds) ? row.pendingCmds.slice(-8) : [],
          pushSub: row.pushSub && isPushSubscription(row.pushSub) ? row.pushSub : null,
          fcmToken: typeof row.fcmToken === "string" ? row.fcmToken : null
        });
      }
    } catch (e) {
    }
  }
  async persistRadios() {
    const out = {};
    for (const r of this.radios.values()) {
      out[r.id] = {
        id: r.id,
        name: r.name,
        kind: r.kind,
        seen: r.seen,
        stickyUntil: r.stickyUntil || 0,
        snapshot: r.snapshot || null,
        pendingCmds: Array.isArray(r.pendingCmds) ? r.pendingCmds.slice(-8) : [],
        pushSub: r.pushSub || null,
        fcmToken: r.fcmToken || null
      };
    }
    try {
      await this.state.storage.put("radios", out);
    } catch (e) {
    }
  }
  isLive(r) {
    return wsOpen(r?.ws) || wsOpen(r?.guardWs);
  }
  touch(r) {
    if (!r) return;
    r.seen = Date.now();
    r.stickyUntil = Date.now() + STICKY_MS;
  }
  listRadios() {
    const now = Date.now();
    const out = [];
    for (const r of this.radios.values()) {
      const live = this.isLive(r);
      const sticky = Number(r.stickyUntil) > now;
      const recent = now - Number(r.seen || 0) < LIVE_SEEN_MS;
      const hasPush = Boolean(r.pushSub) || Boolean(r.fcmToken);
      if (!live && !sticky && !recent && !hasPush) continue;
      out.push({
        id: r.id,
        name: r.name,
        kind: r.kind || "device",
        seen: r.seen,
        live,
        push: hasPush,
        native: Boolean(r.fcmToken),
        standby: Boolean(r.snapshot?.standby) || !wsOpen(r.ws),
        state: r.snapshot || null
      });
    }
    out.sort((a, b) => {
      const score = /* @__PURE__ */ __name((x) => (x.native ? 4 : 0) + (x.live ? 2 : 0) + (x.standby ? 0 : 1), "score");
      const d = score(b) - score(a);
      if (d) return d;
      return String(a.name).localeCompare(String(b.name), "it");
    });
    return out;
  }
  broadcastRadios() {
    const list = this.listRadios();
    const msg = JSON.stringify({ type: "radios", radios: list });
    for (const c of this.controls.values()) {
      try {
        c.ws.send(msg);
      } catch (e) {
      }
    }
  }
  /*
    Ripulisci = svuota TUTTA la lista hub.
    Chiude i socket: solo i device davvero attivi si ripresentano da soli.
  */
  purgeStaleRadios() {
    let removed = 0;
    for (const [id, r] of [...this.radios.entries()]) {
      try {
        r.ws?.close(1e3, "purged");
      } catch (e) {
      }
      try {
        r.guardWs?.close(1e3, "purged");
      } catch (e) {
      }
      r.ws = null;
      r.guardWs = null;
      this.radios.delete(id);
      removed += 1;
    }
    this.persistRadios();
    this.broadcastRadios();
    return removed;
  }
  queueCmd(radioId, payload) {
    const r = this.radios.get(radioId);
    if (!r) return;
    if (!Array.isArray(r.pendingCmds)) r.pendingCmds = [];
    r.pendingCmds.push({
      type: "cmd",
      action: String(payload?.action || "").slice(0, 40),
      value: payload?.value,
      at: Date.now()
    });
    if (r.pendingCmds.length > 8) r.pendingCmds = r.pendingCmds.slice(-8);
    this.persistRadios();
  }
  deliverRaw(r, payload) {
    const raw = typeof payload === "string" ? payload : JSON.stringify(payload);
    if (wsOpen(r.ws)) {
      try {
        r.ws.send(raw);
        return true;
      } catch (e) {
      }
    }
    if (wsOpen(r.guardWs)) {
      try {
        r.guardWs.send(raw);
        return true;
      } catch (e) {
      }
    }
    return false;
  }
  flushPending(radioId) {
    const r = this.radios.get(radioId);
    if (!r || !this.isLive(r) || !r.pendingCmds?.length) return;
    const cmds = r.pendingCmds.slice();
    r.pendingCmds = [];
    this.persistRadios();
    for (const cmd of cmds) this.deliverRaw(r, cmd);
  }
  /* Sveglia schermo su qualsiasi tasto telecomando, mai su spegnimento / list / reconnect */
  wantsScreenWake(action, value) {
    const a = String(action || "");
    const v = String(value ?? "").toLowerCase();
    if (!a) return false;
    if (a === "unlink" || a === "disconnect" || a === "select" || a === "reconnect") return false;
    if (a === "exit") return false;
    if (v === "off" || v === "0" || v === "false" || v === "nag" || v === "select" || v === "reconnect") {
      return false;
    }
    if (a === "power" && !(v === "on" || v === "1" || v === "true" || v === "fcm" || v === "remote" || v === "manual" || v === "need-display" || v === "native" || v === "native-fcm" || v === "visible" || v === "push")) {
      return false;
    }
    return true;
  }
  async wakePush(radioId, action, value) {
    const r = this.radios.get(radioId);
    if (!r) return false;
    if (!this.wantsScreenWake(action, value)) return false;
    const act = String(action || "wake");
    const v = String(value ?? "").toLowerCase();
    const powerOn = act === "power" && (v === "on" || v === "1" || v === "true" || v === "fcm" || v === "remote" || v === "manual" || v === "need-display" || v === "native" || v === "native-fcm" || v === "visible" || v === "push");
    const fcmAction = powerOn ? "power" : "wake";
    const fcmValue = powerOn ? "on" : "display";
    let ok = false;
    if (r.fcmToken && (this.env?.FCM_SERVICE_ACCOUNT || this.env?.FCM_SERVER_KEY)) {
      const fcm = await sendFcmDataMessage(this.env, r.fcmToken, {
        action: fcmAction,
        value: fcmValue
      });
      if (fcm.ok) {
        return true;
      }
      if (fcm.status === 404 || fcm.status === 410) {
        r.fcmToken = null;
        this.persistRadios();
      }
    }
    if (r.fcmToken) return ok;
    const vapid = this.vapid();
    if (r.pushSub && vapid) {
      try {
        const res = await sendPush(
          r.pushSub,
          {
            title: "MyTuner",
            body: "Telecomando: apri MyTuner",
            tag: "mytuner-remote-wake",
            action: fcmAction,
            value: fcmValue,
            url: "/?pwa=fullscreen-v8&wake=1"
          },
          vapid,
          { ttl: 60, urgency: "high", topic: "mytuner-wake" }
        );
        if (res.status === 404 || res.status === 410) {
          r.pushSub = null;
          this.persistRadios();
        } else if (res.status >= 200 && res.status < 300) {
          ok = true;
        }
        try {
          await res.body?.cancel?.();
        } catch (e) {
        }
      } catch (e) {
      }
    }
    return ok;
  }
  sendToTarget(targetId, payload) {
    const r = this.radios.get(targetId);
    if (!r) return false;
    const action = String(payload?.action || "");
    const delivered = this.deliverRaw(r, payload);
    if (this.wantsScreenWake(action, payload?.value)) {
      try {
        this.state.waitUntil(this.wakePush(targetId, action, payload?.value));
      } catch (e) {
        this.wakePush(targetId, action, payload?.value);
      }
    }
    if (delivered) return true;
    if (action) this.queueCmd(targetId, payload);
    this.touch(r);
    try {
      if (!r.snapshot || typeof r.snapshot !== "object") r.snapshot = {};
      r.snapshot = { ...r.snapshot, standby: true };
    } catch (e) {
    }
    this.persistRadios();
    this.broadcastRadios();
    return false;
  }
  forwardState(radioId, snapshot) {
    const msg = JSON.stringify({ type: "state", id: radioId, state: snapshot });
    for (const c of this.controls.values()) {
      if (c.target && c.target !== radioId) continue;
      try {
        c.ws.send(msg);
      } catch (e) {
      }
    }
  }
  dropPrimary(id, closingWs) {
    const cur = this.radios.get(id);
    if (!cur) return;
    if (cur.ws !== closingWs) return;
    cur.ws = null;
    this.touch(cur);
    try {
      if (!cur.snapshot || typeof cur.snapshot !== "object") cur.snapshot = {};
      cur.snapshot = { ...cur.snapshot, standby: true, power: false };
    } catch (e) {
    }
    this.persistRadios();
    this.broadcastRadios();
  }
  dropGuard(id, closingWs) {
    const cur = this.radios.get(id);
    if (!cur) return;
    if (cur.guardWs !== closingWs) return;
    cur.guardWs = null;
    this.touch(cur);
    this.persistRadios();
    this.broadcastRadios();
  }
  countControlsFor(targetId) {
    let n = 0;
    for (const c of this.controls.values()) {
      if (c.target && c.target === targetId) n += 1;
    }
    return n;
  }
  dropControl(id) {
    const entry = this.controls.get(id);
    const target = entry?.target || "";
    this.controls.delete(id);
    if (target && this.countControlsFor(target) === 0) {
      this.sendToTarget(target, { type: "cmd", action: "unlink", value: "control_gone" });
    }
  }
  attachRadioSocket(id, name, kind, server, asGuard) {
    let entry = this.radios.get(id);
    if (!entry) {
      entry = {
        id,
        name,
        kind,
        ws: null,
        guardWs: null,
        seen: Date.now(),
        stickyUntil: Date.now() + STICKY_MS,
        snapshot: { standby: true, power: false },
        pendingCmds: [],
        pushSub: null,
        fcmToken: null
      };
      this.radios.set(id, entry);
    }
    entry.name = name || entry.name;
    entry.kind = kind || entry.kind;
    this.touch(entry);
    if (asGuard) {
      if (entry.guardWs && entry.guardWs !== server) {
        try {
          entry.guardWs.close(1e3, "guard_replaced");
        } catch (e) {
        }
      }
      entry.guardWs = server;
    } else {
      if (entry.ws && entry.ws !== server) {
        try {
          entry.ws.close(1e3, "replaced");
        } catch (e) {
        }
      }
      entry.ws = server;
    }
    server.addEventListener("message", (event) => {
      let data = null;
      try {
        data = JSON.parse(String(event.data || ""));
      } catch (e) {
        return;
      }
      if (!data || typeof data !== "object") return;
      this.touch(entry);
      if (data.type === "push_sub" && isPushSubscription(data.subscription)) {
        entry.pushSub = {
          endpoint: data.subscription.endpoint,
          keys: {
            p256dh: data.subscription.keys.p256dh,
            auth: data.subscription.keys.auth
          }
        };
        this.persistRadios();
        this.broadcastRadios();
        try {
          server.send(JSON.stringify({ type: "ok", push: true }));
        } catch (e) {
        }
        return;
      }
      if (data.type === "fcm_token" && typeof data.token === "string" && data.token.length > 20) {
        entry.fcmToken = data.token.slice(0, 4096);
        this.persistRadios();
        this.broadcastRadios();
        try {
          server.send(JSON.stringify({ type: "ok", fcm: true }));
        } catch (e) {
        }
        return;
      }
      if (data.type === "hello" || data.type === "ping") {
        if (data.name) entry.name = String(data.name).slice(0, 48);
        if (data.kind) entry.kind = String(data.kind).slice(0, 32);
        this.persistRadios();
        this.broadcastRadios();
        try {
          server.send(JSON.stringify({ type: "ok" }));
        } catch (e) {
        }
        this.flushPending(id);
        return;
      }
      if (data.type === "stations") {
        const msg = JSON.stringify({
          type: "stations",
          id,
          radio: Array.isArray(data.radio) ? data.radio.slice(0, 120) : [],
          tv: Array.isArray(data.tv) ? data.tv.slice(0, 60) : []
        });
        for (const c of this.controls.values()) {
          if (c.target && c.target !== id) continue;
          try {
            c.ws.send(msg);
          } catch (e) {
          }
        }
        return;
      }
      if (data.type === "settings") {
        const settings = data.settings && typeof data.settings === "object" ? data.settings : null;
        if (!settings) return;
        const msg = JSON.stringify({ type: "settings", id, settings });
        if (msg.length > 64e3) return;
        for (const c of this.controls.values()) {
          if (c.target && c.target !== id) continue;
          try {
            c.ws.send(msg);
          } catch (e) {
          }
        }
        return;
      }
      if (data.type === "state") {
        entry.snapshot = data.state && typeof data.state === "object" ? data.state : null;
        this.forwardState(id, entry.snapshot);
        this.persistRadios();
        this.broadcastRadios();
        this.flushPending(id);
      }
    });
    server.addEventListener("close", () => {
      if (asGuard) this.dropGuard(id, server);
      else this.dropPrimary(id, server);
    });
    server.addEventListener("error", () => {
      if (asGuard) this.dropGuard(id, server);
      else this.dropPrimary(id, server);
    });
    try {
      server.send(JSON.stringify({ type: "welcome", role: asGuard ? "guard" : "radio", id }));
    } catch (e) {
    }
    this.persistRadios();
    this.broadcastRadios();
    this.flushPending(id);
  }
  async fetch(request) {
    await this.ensureLoaded();
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
          "Access-Control-Allow-Headers": "*"
        }
      });
    }
    if (url.pathname === "/list" || url.pathname.endsWith("/list")) {
      return json({ radios: this.listRadios() });
    }
    if (url.pathname === "/vapid" || url.pathname.endsWith("/vapid")) {
      const pub = this.env?.VAPID_PUBLIC_KEY || "";
      return json({ publicKey: pub });
    }
    const upgrade = request.headers.get("Upgrade") || "";
    if (upgrade.toLowerCase() !== "websocket") {
      return json({ error: "WebSocket richiesto" }, 426);
    }
    const role = String(url.searchParams.get("role") || "").toLowerCase();
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    server.accept();
    if (role === "radio" || role === "guard") {
      const id = String(url.searchParams.get("id") || crypto.randomUUID()).slice(0, 64);
      const name = String(url.searchParams.get("name") || "MyTuner").slice(0, 48) || "MyTuner";
      const kind = String(url.searchParams.get("kind") || "device").slice(0, 32);
      this.attachRadioSocket(id, name, kind, server, role === "guard");
      return new Response(null, { status: 101, webSocket: client });
    }
    if (role === "control") {
      const id = crypto.randomUUID();
      let target = String(url.searchParams.get("target") || "").slice(0, 64);
      const entry = { id, target, ws: server };
      this.controls.set(id, entry);
      server.addEventListener("message", (event) => {
        let data = null;
        try {
          data = JSON.parse(String(event.data || ""));
        } catch (e) {
          return;
        }
        if (!data || typeof data !== "object") return;
        if (data.type === "select") {
          const prev = entry.target;
          entry.target = String(data.target || "").slice(0, 64);
          try {
            server.send(JSON.stringify({ type: "selected", target: entry.target }));
            const radio = this.radios.get(entry.target);
            if (radio?.snapshot) {
              server.send(JSON.stringify({ type: "state", id: entry.target, state: radio.snapshot }));
            }
            if (entry.target) {
              this.sendToTarget(entry.target, { type: "cmd", action: "link", value: "select" });
            }
            if (prev && prev !== entry.target && this.countControlsFor(prev) === 0) {
              this.sendToTarget(prev, { type: "cmd", action: "unlink", value: "select_other" });
            }
          } catch (e) {
          }
          return;
        }
        if (data.type === "unlink" || data.type === "disconnect") {
          const prev = entry.target;
          entry.target = "";
          if (prev && this.countControlsFor(prev) === 0) {
            this.sendToTarget(prev, { type: "cmd", action: "unlink", value: "manual" });
          }
          try {
            server.send(JSON.stringify({ type: "selected", target: "" }));
          } catch (e) {
          }
          return;
        }
        if (data.type === "list") {
          try {
            server.send(JSON.stringify({ type: "radios", radios: this.listRadios() }));
          } catch (e) {
          }
          return;
        }
        if (data.type === "purge" || data.type === "cleanup") {
          const removed = this.purgeStaleRadios();
          entry.target = "";
          try {
            server.send(JSON.stringify({ type: "selected", target: "" }));
            server.send(JSON.stringify({
              type: "info",
              message: removed ? `Lista azzerata (${removed}) \u2014 attendi chi si ripresenta` : "Lista gi\xE0 vuota"
            }));
            server.send(JSON.stringify({ type: "radios", radios: [] }));
            setTimeout(() => {
              try {
                server.send(JSON.stringify({ type: "radios", radios: this.listRadios() }));
              } catch (e) {
              }
            }, 1200);
          } catch (e) {
          }
          return;
        }
        if (data.type === "cmd") {
          const tid = String(data.target || entry.target || "").slice(0, 64);
          if (!tid) {
            try {
              server.send(JSON.stringify({ type: "error", message: "Nessuna radio selezionata" }));
            } catch (e) {
            }
            return;
          }
          const ok = this.sendToTarget(tid, {
            type: "cmd",
            action: String(data.action || "").slice(0, 40),
            value: data.value
          });
          if (!ok) {
            try {
              server.send(JSON.stringify({
                type: "info",
                message: "Standby: push inviata \u2014 tocca la notifica sul tablet"
              }));
            } catch (e) {
            }
          }
        }
      });
      server.addEventListener("close", () => this.dropControl(id));
      server.addEventListener("error", () => this.dropControl(id));
      try {
        server.send(JSON.stringify({ type: "welcome", role: "control", id }));
        server.send(JSON.stringify({ type: "radios", radios: this.listRadios() }));
      } catch (e) {
      }
      return new Response(null, { status: 101, webSocket: client });
    }
    try {
      server.close(1008, "role invalid");
    } catch (e) {
    }
    return json({ error: "role=radio|control|guard" }, 400);
  }
};

// worker.js
var UA = "MyTuner/1.0 (cloudflare)";
var API = "https://de1.api.radio-browser.info/json/stations/search";
var VIDEO_BY_NAME = [
  { re: /^(radio\s*)?105(\s+network)?$/i, video: "https://live02-col.msr.cdn.mediaset.net/live/ch-ec/ec-clr.isml/index.m3u8" },
  { re: /^virgin\s*radio(\s+italia)?$/i, video: "https://live02-col.msr.cdn.mediaset.net/live/ch-ew/ew-clr.isml/index.m3u8" },
  { re: /^(r\s*101|radio\s*101)(\s*(fm|radio))?$/i, video: "https://live02-col.msr.cdn.mediaset.net/live/ch-er/er-clr.isml/index.m3u8" },
  { re: /^(rmc\s+)?radio\s*monte\s*carlo(\s+fm)?$|^rmc$/i, video: "https://live02-col.msr.cdn.mediaset.net/live/ch-bb/bb-clr.isml/index.m3u8" },
  { re: /^radio\s*deejay$/i, video: "https://4c4b867c89244861ac216426883d1ad0.msvdn.net/live/S85984808/sMO0tz9Sr2Rk/playlist.m3u8" },
  { re: /^m\s*2\s*o(\s+radio)?$|^m2o$/i, video: "https://4c4b867c89244861ac216426883d1ad0.msvdn.net/live/S62628868/uhdWBlkC1AoO/playlist.m3u8" },
  { re: /^(gedi\s*[-–]\s*)?radio\s*capital$/i, video: "https://4c4b867c89244861ac216426883d1ad0.msvdn.net/live/S35394734/Z6U2wGoDYANk/playlist.m3u8" },
  { re: /^rtl\s*102\.?\s*5$/i, video: "https://dd782ed59e2a4e86aabf6fc508674b59.msvdn.net/live/S97044836/tbbP8T1ZRPBL/playlist_video.m3u8" },
  { re: /^radio\s*freccia$/i, video: "https://dd782ed59e2a4e86aabf6fc508674b59.msvdn.net/live/S3160845/0tuSetc8UFkF/playlist_video.m3u8" },
  { re: /^radio\s*zeta$/i, video: "https://dd782ed59e2a4e86aabf6fc508674b59.msvdn.net/live/S9346184/XEx1LqlYbNic/playlist_video.m3u8" },
  { re: /^rds(\s*100%?\s*grandi\s*successi)?(\s+social(\s+tv)?)?$|^rds\s*[-–]\s*radio\s*dimensione\s*suono$/i, video: "https://stream.rdstv.radio/index.m3u8" },
  { re: /^radio\s*italia(\s+solo\s+musica\s+italiana)?$/i, video: "https://radioitaliatv.akamaized.net/hls/live/2093117/RadioitaliaTV/master.m3u8" },
  { re: /^radio\s*kiss\s*kiss$/i, video: "https://kk.fluid.stream/KKMulti/smil:KissKissTV.smil/playlist.m3u8" },
  { re: /^radio\s*ibiza$/i, video: "https://5929b138b139d.streamlock.net/RadioIbizaTV/livestream/playlist.m3u8" }
];
var VIDEO_ZOO = "https://live02-col.msr.cdn.mediaset.net/live/ch-r1/r1-clr.isml/index.m3u8";
var VIDEO_SPINOFF_RE = /\b(classic|ballads?|hits?|hip\s*hop|r'?n'?b|rock\s*'?\d{2}|love\s*songs?|buddha|dance|italia\s*\d|relax|next|napoli|originals|funky|disco|miami|rap|anni\s*\d|sanremo|trend|history|latina|groove|news|best)\b|\brmc\s+(?!radio\b)|\bradio\s*monte\s*carlo\s+(?!fm\b)\S|105\s*[-–]\s*(?!zoo)/i;
function videoForStation(name) {
  const n = String(name || "").replace(/\s+/g, " ").trim();
  if (!n) return "";
  if (/105/i.test(n) && /zoo/i.test(n)) return VIDEO_ZOO;
  if (VIDEO_SPINOFF_RE.test(n)) return "";
  for (const row of VIDEO_BY_NAME) {
    if (row.re.test(n)) return row.video;
  }
  return "";
}
__name(videoForStation, "videoForStation");
var AUDIO_BY_NAME = [
  { re: /^(radio\s*)?105(\s+network)?$/i, url: "https://icecast.unitedradio.it/Radio105.mp3" },
  { re: /^virgin\s*radio(\s+italia)?$/i, url: "https://icecast.unitedradio.it/Virgin.mp3" },
  { re: /^(r\s*101|radio\s*101)(\s*(fm|radio))?$/i, url: "https://icecast.unitedradio.it/r101" },
  { re: /^(rmc\s+)?radio\s*monte\s*carlo(\s+fm)?$|^rmc$/i, url: "https://icecast.unitedradio.it/RMC.mp3" },
  { re: /^radio\s*kiss\s*kiss$/i, url: "https://ice07.fluidstream.net/KissKiss.aac" },
  { re: /^radio\s*ibiza$/i, url: "http://wma08.fluidstream.net:5010/;stream.aac" },
  { re: /^rds(\s*100%?\s*grandi\s*successi)?(\s+social(\s+tv)?)?$|^rds\s*[-–]\s*radio\s*dimensione\s*suono$/i, url: "https://stream.rds.radio/audio/rds.stream_aac64/playlist.m3u8" },
  { re: /^rtl\s*102\.?\s*5$/i, url: "https://stream.rcast.net/210096" },
  { re: /^radio\s*freccia$/i, url: "https://dd782ed59e2a4e86aabf6fc508674b59.msvdn.net/live/S3160845/0tuSetc8UFkF/playlist_audio.m3u8" },
  { re: /^radio\s*zeta$/i, url: "https://streamcdnb1-dd782ed59e2a4e86aabf6fc508674b59.msvdn.net/live/S9346184/XEx1LqlYbNic/playlist_audio.m3u8" },
  { re: /^radio\s*marte$/i, url: "https://stream1.xdevel.com/audio0s975753-313/stream/icecast.audio" },
  { re: /^fm\s*italia$/i, url: "https://stream5.xdevel.com/audio1s975817-360/stream/icecast.audio" },
  { re: /^(rsc|r\.?\s*s\.?\s*c\.?)(\s*[-–]\s*)?(radio\s*)?studio\s*centrale$/i, url: "https://stream.studiocentrale.it/radio/8020/radio.mp3" },
  { re: /^radio\s*studio\s*centrale$/i, url: "https://stream.studiocentrale.it/radio/8020/radio.mp3" }
];
function audioForStation(name) {
  const n = String(name || "").replace(/\s+/g, " ").trim();
  if (!n || VIDEO_SPINOFF_RE.test(n)) return "";
  if (/105/i.test(n) && /zoo/i.test(n)) return "";
  for (const row of AUDIO_BY_NAME) {
    if (row.re.test(n)) return row.url;
  }
  return "";
}
__name(audioForStation, "audioForStation");
var FREQ_BY_BRAND = [
  { re: /^(radio\s*)?105(\s+network)?$/i, freq: 100.3 },
  { re: /^virgin\s*radio(\s+italia)?$/i, freq: 88.8 },
  { re: /^(r\s*101|radio\s*101)(\s*(fm|radio))?$/i, freq: 92.7 },
  { re: /^(rmc\s+)?radio\s*monte\s*carlo(\s+fm)?$|^rmc$/i, freq: 91.8 },
  { re: /^radio\s*deejay$/i, freq: 95.6 },
  { re: /^(gedi\s*[-–]\s*)?radio\s*capital$/i, freq: 100.4 },
  { re: /^m\s*2\s*o(\s+radio)?$|^m2o$/i, freq: 97.7 },
  { re: /^rtl\s*102\.?\s*5$/i, freq: 102.7 },
  { re: /^radio\s*freccia$/i, freq: 103 },
  { re: /^radio\s*zeta$/i, freq: 101.4 },
  { re: /^rds(\s*100%?\s*grandi\s*successi)?(\s+social(\s+tv)?)?$|^rds\s*[-–]\s*radio\s*dimensione\s*suono$/i, freq: 100.5 },
  { re: /^radio\s*italia(\s+solo\s+musica\s+italiana)?$/i, freq: 93.5 },
  { re: /^radio\s*kiss\s*kiss$/i, freq: 98.4 },
  { re: /^radio\s*ibiza$/i, freq: 96.3 },
  { re: /^radio\s*marte$/i, freq: 93.6 },
  { re: /^fm\s*italia$/i, freq: 99.5 },
  { re: /^(rsc|r\.?\s*s\.?\s*c\.?)(\s*[-–]\s*)?(radio\s*)?studio\s*centrale$/i, freq: 104.3 },
  { re: /^radio\s*studio\s*centrale$/i, freq: 104.3 }
];
function brandFreq(name) {
  const n = String(name || "").replace(/\s+/g, " ").trim();
  if (!n || VIDEO_SPINOFF_RE.test(n)) return null;
  if (/105/i.test(n) && /zoo/i.test(n)) return 99;
  for (const row of FREQ_BY_BRAND) {
    if (row.re.test(n)) return row.freq;
  }
  return null;
}
__name(brandFreq, "brandFreq");
var SEED_MAINS = [
  { name: "Radio 105 Network", url: "https://icecast.unitedradio.it/Radio105.mp3", bitrate: 128, codec: "MP3", votes: 2e9 },
  { name: "Virgin Radio", url: "https://icecast.unitedradio.it/Virgin.mp3", bitrate: 128, codec: "MP3", votes: 2e9 },
  { name: "R101", url: "https://icecast.unitedradio.it/r101", bitrate: 128, codec: "AAC", votes: 2e9 },
  { name: "Radio Monte Carlo", url: "https://icecast.unitedradio.it/RMC.mp3", bitrate: 128, codec: "MP3", votes: 2e9 },
  { name: "Radio Kiss Kiss", url: "https://ice07.fluidstream.net/KissKiss.aac", bitrate: 128, codec: "AAC", votes: 2e9 },
  { name: "Radio Ibiza", url: "http://wma08.fluidstream.net:5010/;stream.aac", bitrate: 128, codec: "AAC", votes: 2e9 },
  { name: "RDS", url: "https://stream.rds.radio/audio/rds.stream_aac64/playlist.m3u8", bitrate: 64, codec: "AAC", votes: 2e9 },
  { name: "RTL 102.5", url: "https://stream.rcast.net/210096", bitrate: 256, codec: "MP3", votes: 2e9 },
  { name: "Radio Freccia", url: "https://dd782ed59e2a4e86aabf6fc508674b59.msvdn.net/live/S3160845/0tuSetc8UFkF/playlist_audio.m3u8", bitrate: 192, codec: "AAC", votes: 2e9 },
  { name: "Radio Zeta", url: "https://streamcdnb1-dd782ed59e2a4e86aabf6fc508674b59.msvdn.net/live/S9346184/XEx1LqlYbNic/playlist_audio.m3u8", bitrate: 192, codec: "AAC", votes: 2e9 },
  { name: "Radio Marte", url: "https://stream1.xdevel.com/audio0s975753-313/stream/icecast.audio", bitrate: 128, codec: "MP3", votes: 2e9 },
  { name: "FM Italia", url: "https://stream5.xdevel.com/audio1s975817-360/stream/icecast.audio", bitrate: 128, codec: "MP3", votes: 2e9 },
  { name: "RSC - Radio Studio Centrale", url: "https://stream.studiocentrale.it/radio/8020/radio.mp3", bitrate: 192, codec: "MP3", votes: 2e9 }
].map((s) => ({ ...s, freq: brandFreq(s.name) }));
function withVideo(station) {
  if (!station) return station;
  const audio = audioForStation(station.name);
  const video = station.video || videoForStation(station.name);
  const next = audio ? { ...station, url: audio } : { ...station };
  return video ? { ...next, video } : next;
}
__name(withVideo, "withVideo");
var FALLBACK = {
  fm: SEED_MAINS.map((s) => withVideo({ ...s })),
  am: [
    { name: "Rai Radio 1", url: "http://icestreaming.rai.it/1.mp3", freq: 810, bitrate: 256, codec: "MP3" },
    { name: "Radio 24", url: "http://shoutcast2.radio24.it:8000/;", freq: 900, bitrate: 64, codec: "MP3" }
  ].map(withVideo)
};
function slots(start, end, step, pin) {
  const list = [];
  for (let f = start; f <= end + 1e-6; f += step) list.push(Math.round(f * 10) / 10);
  if (pin != null) {
    let idx = 0;
    let best = Infinity;
    list.forEach((s, i) => {
      const d = Math.abs(s - pin);
      if (d < best) {
        best = d;
        idx = i;
      }
    });
    list[idx] = pin;
  }
  return list;
}
__name(slots, "slots");
var FM_SLOTS = [.../* @__PURE__ */ new Set([
  ...slots(88.1, 107.5, 0.9, 100.3),
  ...FREQ_BY_BRAND.map((r) => r.freq),
  99
])].sort((a, b) => a - b);
var AM_SLOTS = slots(567, 1602, 81, 810);
function applyBrandFreqs(list) {
  return list.map((s) => {
    const f = brandFreq(s.name);
    return f != null ? { ...s, freq: f } : s;
  }).sort((a, b) => a.freq - b.freq);
}
__name(applyBrandFreqs, "applyBrandFreqs");
function hintedFreq(name, band) {
  if (band === "fm") {
    const brand = brandFreq(name);
    if (brand != null) return brand;
    const cleaned = String(name).replace(/\bradio\s*105\b/ig, " ").replace(/\b105\s+network\b/ig, " ").replace(/\br\s*101\b/ig, " ").replace(/\bradio\s*101\b/ig, " ").replace(/\brtl\s*102\.?\s*5\b/ig, " ");
    const m2 = cleaned.match(/\b(8[7-9]|9\d|10[0-8])(?:[.,](\d))?\b/);
    if (!m2) return null;
    const v2 = parseFloat(m2[1] + "." + (m2[2] || "0"));
    return v2 >= 87.5 && v2 <= 108 ? v2 : null;
  }
  const m = String(name).match(/\b(5\d{2}|6\d{2}|7\d{2}|8\d{2}|9\d{2}|1[0-6]\d{2})\b/);
  if (!m) return null;
  const v = parseInt(m[1], 10);
  return v >= 520 && v <= 1620 ? v : null;
}
__name(hintedFreq, "hintedFreq");
function nameKey(name) {
  return String(name || "").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/\b\d{2,3}\s*kbps\b/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}
__name(nameKey, "nameKey");
function isTalk(station) {
  const blob = `${station.name || ""} ${station.tags || ""}`.toLowerCase();
  return /news|talk|notizie|giornale|informa|sport|parl|attualita|rai radio 1|radio 24|gr parlamento/.test(blob);
}
__name(isTalk, "isTalk");
function isPublicHttp(raw) {
  let u;
  try {
    u = new URL(raw);
  } catch (e) {
    return false;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return false;
  const host = u.hostname.toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".local") || host.endsWith(".localhost")) return false;
  if (host === "0.0.0.0" || host === "::1") return false;
  if (/^(127\.|10\.|192\.168\.|169\.254\.)/.test(host)) return false;
  const m = host.match(/^172\.(\d+)\./);
  if (m && Number(m[1]) >= 16 && Number(m[1]) <= 31) return false;
  return true;
}
__name(isPublicHttp, "isPublicHttp");
async function fetchText(url, ms = 8e3) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "*/*" },
    signal: AbortSignal.timeout(ms),
    redirect: "follow"
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.text();
}
__name(fetchText, "fetchText");
async function fetchJSON(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/json" },
    signal: AbortSignal.timeout(9e3),
    redirect: "follow"
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}
__name(fetchJSON, "fetchJSON");
async function resolveEntry(station) {
  let url = station.url_resolved || station.url || "";
  if (!url || /\.m3u8(\?|$)/i.test(url)) return null;
  const codec = String(station.codec || "").toUpperCase();
  if (codec && !/MP3|AAC|OGG|OPUS|MPEG|UNKNOWN/.test(codec)) return null;
  if (/\.(pls|m3u)(\?|$)/i.test(url) || /listen\.pls/i.test(url)) {
    try {
      const text = await fetchText(url);
      const found = text.match(/https?:\/\/[^\s"'<>]+/i);
      if (!found) return null;
      url = found[0].replace(/[;,]+$/, "");
      if (/\.m3u8(\?|$)/i.test(url)) return null;
    } catch (e) {
      return null;
    }
  }
  if (!isPublicHttp(url)) return null;
  const favicon = String(station.favicon || "").trim();
  const homepage = String(station.homepage || "").trim();
  return {
    name: String(station.name || "Stazione").replace(/\s+/g, " ").trim(),
    url,
    bitrate: Number(station.bitrate) || 0,
    codec: codec || "MP3",
    votes: Number(station.votes) || 0,
    tags: station.tags || "",
    favicon: isPublicHttp(favicon) ? favicon : "",
    homepage: isPublicHttp(homepage) ? homepage : ""
  };
}
__name(resolveEntry, "resolveEntry");
function place(list, bandSlots, band, pinFreq, pinTest) {
  const used = /* @__PURE__ */ new Set();
  const out = [];
  const pool = list.slice().sort((a, b) => {
    const va = videoForStation(a.name) ? 1 : 0;
    const vb = videoForStation(b.name) ? 1 : 0;
    if (vb !== va) return vb - va;
    return (b.votes || 0) - (a.votes || 0);
  });
  function push(station, freq) {
    used.add(freq);
    out.push(withVideo({
      name: station.name,
      url: station.url,
      freq,
      bitrate: station.bitrate || 0,
      codec: station.codec || "MP3",
      favicon: station.favicon || "",
      homepage: station.homepage || ""
    }));
  }
  __name(push, "push");
  const pinIdx = pool.findIndex(pinTest);
  if (pinIdx >= 0 && bandSlots.includes(pinFreq)) {
    push(pool.splice(pinIdx, 1)[0], pinFreq);
  }
  const later = [];
  const tol = band === "fm" ? 0.55 : 45;
  for (const station of pool) {
    const hint = hintedFreq(station.name, band);
    if (hint == null) {
      later.push(station);
      continue;
    }
    let best = null;
    let bd = Infinity;
    for (const slot of bandSlots) {
      if (used.has(slot)) continue;
      const d = Math.abs(slot - hint);
      if (d < bd) {
        bd = d;
        best = slot;
      }
    }
    if (best != null && bd <= tol) push(station, best);
    else later.push(station);
  }
  if (!used.has(pinFreq) && later.length && bandSlots.includes(pinFreq)) {
    const vidIdx = later.findIndex((s) => videoForStation(s.name));
    push(later.splice(vidIdx >= 0 ? vidIdx : 0, 1)[0], pinFreq);
  }
  later.sort((a, b) => {
    const va = videoForStation(a.name) ? 1 : 0;
    const vb = videoForStation(b.name) ? 1 : 0;
    return vb - va;
  });
  for (const station of later) {
    const slot = bandSlots.find((s) => !used.has(s));
    if (slot == null) break;
    push(station, slot);
  }
  out.sort((a, b) => a.freq - b.freq);
  return out;
}
__name(place, "place");
async function buildDial() {
  const queries = [
    `${API}?countrycode=IT&hidebroken=true&order=votes&reverse=true&limit=80&lastcheckok=1`,
    `${API}?countrycode=IT&tag=news&hidebroken=true&order=votes&reverse=true&limit=25&lastcheckok=1`,
    `${API}?countrycode=IT&tag=talk&hidebroken=true&order=votes&reverse=true&limit=20&lastcheckok=1`,
    /* Forza in pool le reti con radiovisione */
    `${API}?countrycode=IT&name=Virgin%20Radio&hidebroken=true&order=votes&reverse=true&limit=15&lastcheckok=1`,
    `${API}?countrycode=IT&name=Radio%20Monte%20Carlo&hidebroken=true&order=votes&reverse=true&limit=10&lastcheckok=1`,
    `${API}?countrycode=IT&name=Radio%20Deejay&hidebroken=true&order=votes&reverse=true&limit=8&lastcheckok=1`,
    `${API}?countrycode=IT&name=RTL%20102.5&hidebroken=true&order=votes&reverse=true&limit=8&lastcheckok=1`,
    `${API}?countrycode=IT&name=Radio%20Capital&hidebroken=true&order=votes&reverse=true&limit=8&lastcheckok=1`,
    `${API}?countrycode=IT&name=m2o&hidebroken=true&order=votes&reverse=true&limit=8&lastcheckok=1`,
    `${API}?countrycode=IT&name=RDS&hidebroken=true&order=votes&reverse=true&limit=8&lastcheckok=1`,
    `${API}?countrycode=IT&name=Radio%20Italia&hidebroken=true&order=votes&reverse=true&limit=8&lastcheckok=1`,
    `${API}?countrycode=IT&name=Radio%20Freccia&hidebroken=true&order=votes&reverse=true&limit=6&lastcheckok=1`,
    `${API}?countrycode=IT&name=Radio%20Zeta&hidebroken=true&order=votes&reverse=true&limit=6&lastcheckok=1`
  ];
  const batches = await Promise.all(queries.map((q) => fetchJSON(q).catch(() => [])));
  const raw = batches.flat().filter((s) => s && (s.lastcheckok === 1 || s.lastcheckok === true || s.lastcheckok == null));
  raw.sort((a, b) => {
    const va = videoForStation(a.name || "") ? 1 : 0;
    const vb = videoForStation(b.name || "") ? 1 : 0;
    if (vb !== va) return vb - va;
    return (b.votes || 0) - (a.votes || 0);
  });
  const resolved = [];
  const seenUrl = /* @__PURE__ */ new Set();
  const seenName = /* @__PURE__ */ new Set();
  const queue = raw.slice(0, 70);
  const workers = new Array(5).fill(0).map(async () => {
    while (queue.length) {
      const item = queue.shift();
      const entry = await resolveEntry(item);
      if (!entry) continue;
      if (seenUrl.has(entry.url)) continue;
      const key = nameKey(entry.name);
      if (!key || seenName.has(key)) continue;
      seenUrl.add(entry.url);
      seenName.add(key);
      resolved.push(entry);
    }
  });
  await Promise.all(workers);
  for (const seed of SEED_MAINS) {
    const key = nameKey(seed.name);
    if (!key) continue;
    const vid = videoForStation(seed.name);
    let favicon = seed.favicon || "";
    let homepage = seed.homepage || "";
    for (let i = resolved.length - 1; i >= 0; i--) {
      const cur = resolved[i];
      const sameName = nameKey(cur.name) === key;
      const sameVid = vid && videoForStation(cur.name) === vid;
      if (!sameName && !sameVid) continue;
      if (!favicon && cur.favicon) favicon = cur.favicon;
      if (!homepage && cur.homepage) homepage = cur.homepage;
      seenName.delete(nameKey(cur.name));
      seenUrl.delete(cur.url);
      resolved.splice(i, 1);
    }
    seenName.add(key);
    seenUrl.add(seed.url);
    resolved.push({ ...seed, tags: "seed", favicon, homepage });
  }
  const byVideo = /* @__PURE__ */ new Map();
  const noVideo = [];
  for (const s of resolved) {
    const v = videoForStation(s.name);
    if (!v) {
      noVideo.push(s);
      continue;
    }
    const prev = byVideo.get(v);
    if (!prev) {
      byVideo.set(v, s);
      continue;
    }
    const score = /* @__PURE__ */ __name((x) => (x.tags === "seed" ? 1e12 : 0) + (x.votes || 0) - String(x.name || "").length, "score");
    if (score(s) > score(prev)) byVideo.set(v, s);
  }
  const unique = [...byVideo.values(), ...noVideo];
  const talk = unique.filter(isTalk);
  const music = unique.filter((s) => !isTalk(s));
  const fm = applyBrandFreqs(
    place(music.length ? music : unique, FM_SLOTS, "fm", 100.3, (s) => /radio 105/i.test(s.name))
  );
  const am = place(talk.length ? talk : unique, AM_SLOTS, "am", 810, (s) => /rai radio 1/i.test(s.name));
  if (fm.length < 4 || am.length < 1) return FALLBACK;
  return { fm: fm.map(withVideo), am: am.map(withVideo) };
}
__name(buildDial, "buildDial");
async function getDial(env2) {
  const now = Date.now();
  if (!env2.__dial) env2.__dial = { at: 0, data: null };
  if (env2.__dial.data && now - env2.__dial.at < 10 * 60 * 1e3) return env2.__dial.data;
  try {
    const dial = await buildDial();
    env2.__dial = { at: now, data: dial };
    return dial;
  } catch (e) {
    env2.__dial = { at: now, data: FALLBACK };
    return FALLBACK;
  }
}
__name(getDial, "getDial");
function isHlsUrl(target) {
  return /\.m3u8(\?|#|$)/i.test(String(target || ""));
}
__name(isHlsUrl, "isHlsUrl");
async function resolveHlsMediaPlaylist(url, depth = 0) {
  if (depth > 3) throw new Error("HLS troppo annidato");
  const text = await fetchText(url, 1e4);
  if (/#EXT-X-STREAM-INF/i.test(text)) {
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      if (!/#EXT-X-STREAM-INF/i.test(lines[i])) continue;
      const next = String(lines[i + 1] || "").trim();
      if (!next || next.startsWith("#")) continue;
      return resolveHlsMediaPlaylist(new URL(next, url).href, depth + 1);
    }
    throw new Error("Nessuna variante HLS");
  }
  return { url, text };
}
__name(resolveHlsMediaPlaylist, "resolveHlsMediaPlaylist");
function proxyHlsAsAac(masterUrl) {
  let cancelled = false;
  const stream = new ReadableStream({
    async start(controller) {
      const seen = [];
      const remember = /* @__PURE__ */ __name((seg) => {
        seen.push(seg);
        if (seen.length > 48) seen.splice(0, seen.length - 48);
      }, "remember");
      const known = /* @__PURE__ */ __name(() => new Set(seen), "known");
      try {
        let first = true;
        while (!cancelled) {
          const media = await resolveHlsMediaPlaylist(masterUrl);
          const have = known();
          const lines = media.text.split(/\r?\n/);
          const pending = [];
          for (const line of lines) {
            const t = String(line || "").trim();
            if (!t || t.startsWith("#")) continue;
            const seg = new URL(t, media.url).href;
            if (have.has(seg)) continue;
            pending.push(seg);
          }
          let batch = pending;
          if (first && pending.length > 3) {
            for (const old of pending.slice(0, -3)) remember(old);
            batch = pending.slice(-3);
          }
          first = false;
          for (const seg of batch) {
            if (cancelled) break;
            remember(seg);
            const res = await fetch(seg, {
              headers: { "User-Agent": UA, Accept: "*/*" },
              redirect: "follow"
            });
            if (!res.ok) continue;
            const buf = new Uint8Array(await res.arrayBuffer());
            if (buf.length) controller.enqueue(buf);
          }
          await new Promise((r) => setTimeout(r, batch.length ? 700 : 400));
        }
      } catch (e) {
        try {
          controller.error(e);
        } catch (err) {
        }
        return;
      }
      try {
        controller.close();
      } catch (e) {
      }
    },
    cancel() {
      cancelled = true;
    }
  });
  const headers = new Headers();
  headers.set("Content-Type", "audio/aac");
  headers.set("Cache-Control", "no-store");
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Access-Control-Allow-Headers", "Range, Icy-MetaData");
  return new Response(stream, { status: 200, headers });
}
__name(proxyHlsAsAac, "proxyHlsAsAac");
function stripIcyMetadata(body, metaint) {
  const reader = body.getReader();
  let audioLeft = metaint;
  let metaLeft = 0;
  return new ReadableStream({
    async pull(controller) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          controller.close();
          return;
        }
        if (!value || !value.length) continue;
        const parts = [];
        let i = 0;
        while (i < value.length) {
          if (metaLeft > 0) {
            const n2 = Math.min(metaLeft, value.length - i);
            metaLeft -= n2;
            i += n2;
            continue;
          }
          if (audioLeft === 0) {
            metaLeft = value[i] * 16;
            i += 1;
            audioLeft = metaint;
            continue;
          }
          const n = Math.min(audioLeft, value.length - i);
          parts.push(value.subarray(i, i + n));
          i += n;
          audioLeft -= n;
        }
        if (!parts.length) continue;
        let total = 0;
        for (const p of parts) total += p.length;
        const out = new Uint8Array(total);
        let o = 0;
        for (const p of parts) {
          out.set(p, o);
          o += p.length;
        }
        controller.enqueue(out);
        return;
      }
    },
    cancel() {
      try {
        reader.cancel();
      } catch (e) {
      }
    }
  });
}
__name(stripIcyMetadata, "stripIcyMetadata");
function liveBodyResponse(request, body, headers) {
  headers.set("Accept-Ranges", "none");
  headers.delete("Content-Range");
  return new Response(body, { status: 200, headers });
}
__name(liveBodyResponse, "liveBodyResponse");
async function proxyStream(target, hops = 0, request = null) {
  if (hops > 5 || !isPublicHttp(target)) {
    return new Response("URL non consentito", { status: 400 });
  }
  if (isHlsUrl(target)) {
    try {
      return proxyHlsAsAac(target);
    } catch (e) {
      return new Response("HLS non raggiungibile", { status: 502 });
    }
  }
  const up = await fetch(target, {
    headers: {
      "User-Agent": UA,
      Accept: "*/*",
      "Accept-Encoding": "identity",
      "Icy-MetaData": "0"
    },
    redirect: "manual"
  });
  if ([301, 302, 303, 307, 308].includes(up.status)) {
    const loc = up.headers.get("location");
    if (!loc) return new Response("Redirect senza destinazione", { status: 502 });
    return proxyStream(new URL(loc, target).href, hops + 1, request);
  }
  const ct = String(up.headers.get("content-type") || "");
  if (up.status >= 400) return new Response("Stazione non raggiungibile", { status: 502 });
  if (/application\/vnd\.apple\.mpegurl|application\/x-mpegURL|audio\/mpegurl/i.test(ct)) {
    try {
      return proxyHlsAsAac(target);
    } catch (e) {
      return new Response("HLS non raggiungibile", { status: 502 });
    }
  }
  if (/text\/html/i.test(ct) && !target.includes("/;") && hops < 3) {
    const next = target.endsWith("/") ? `${target};` : `${target}/;`;
    return proxyStream(next, hops + 1, request);
  }
  if (/text\/html|json|xml/i.test(ct)) {
    return new Response("Flusso non audio", { status: 502 });
  }
  const headers = new Headers();
  headers.set("Content-Type", ct || "audio/mpeg");
  headers.set("Cache-Control", "no-store");
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Access-Control-Allow-Headers", "Range, Icy-MetaData");
  const metaint = Number(up.headers.get("icy-metaint") || 0);
  const body = metaint > 0 ? stripIcyMetadata(up.body, metaint) : up.body;
  return liveBodyResponse(request, body, headers);
}
__name(proxyStream, "proxyStream");
function json2(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*"
    }
  });
}
__name(json2, "json");
function concatBytes(a, b) {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}
__name(concatBytes, "concatBytes");
function parseStreamTitle(metaText) {
  const m = String(metaText || "").match(/StreamTitle='([^']*)'/i);
  if (!m) return "";
  return m[1].replace(/\s+/g, " ").trim();
}
__name(parseStreamTitle, "parseStreamTitle");
async function sniffNowPlaying(target, hops = 0) {
  if (hops > 5 || !isPublicHttp(target) || isHlsUrl(target)) {
    return { title: "" };
  }
  let up;
  try {
    up = await fetch(target, {
      headers: {
        "User-Agent": UA,
        Accept: "*/*",
        "Accept-Encoding": "identity",
        "Icy-MetaData": "1"
      },
      redirect: "manual",
      signal: AbortSignal.timeout(4500)
    });
  } catch (e) {
    return { title: "" };
  }
  if ([301, 302, 303, 307, 308].includes(up.status)) {
    const loc = up.headers.get("location");
    if (!loc) return { title: "" };
    return sniffNowPlaying(new URL(loc, target).href, hops + 1);
  }
  if (up.status >= 400 || !up.body) return { title: "" };
  const ct = String(up.headers.get("content-type") || "");
  if (/mpegurl|m3u8|text\/html|json|xml/i.test(ct)) {
    try {
      await up.body.cancel();
    } catch (e) {
    }
    return { title: "" };
  }
  const metaint = parseInt(up.headers.get("icy-metaint") || "0", 10);
  if (!Number.isFinite(metaint) || metaint < 16 || metaint > 128e3) {
    try {
      await up.body.cancel();
    } catch (e) {
    }
    return { title: "" };
  }
  const reader = up.body.getReader();
  let buf = new Uint8Array(0);
  const hardCap = metaint + 1 + 4096;
  try {
    while (buf.length < hardCap) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      buf = concatBytes(buf, value);
      if (buf.length > metaint) {
        const metaLen2 = buf[metaint] * 16;
        if (buf.length >= metaint + 1 + metaLen2) break;
      }
    }
  } catch (e) {
    return { title: "" };
  } finally {
    try {
      await reader.cancel();
    } catch (e) {
    }
  }
  if (buf.length <= metaint) return { title: "" };
  const metaLen = buf[metaint] * 16;
  if (!metaLen || buf.length < metaint + 1 + metaLen) return { title: "" };
  const metaBytes = buf.subarray(metaint + 1, metaint + 1 + metaLen);
  const metaText = new TextDecoder("latin1").decode(metaBytes);
  return { title: parseStreamTitle(metaText) };
}
__name(sniffNowPlaying, "sniffNowPlaying");
async function proxyLogo(target) {
  if (!isPublicHttp(target) || target.length > 2e3) {
    return new Response("Logo non consentito", { status: 400 });
  }
  let up;
  try {
    up = await fetch(target, {
      headers: { "User-Agent": UA, Accept: "image/*,*/*" },
      redirect: "follow",
      signal: AbortSignal.timeout(8e3)
    });
  } catch (e) {
    return new Response("Logo non raggiungibile", { status: 502 });
  }
  if (!up.ok) return new Response("Logo non raggiungibile", { status: 502 });
  const ct = String(up.headers.get("content-type") || "");
  if (ct && !/^image\//i.test(ct) && !/octet-stream/i.test(ct)) {
    return new Response("Non \xE8 un\u2019immagine", { status: 415 });
  }
  const headers = new Headers();
  headers.set("Content-Type", ct || "image/png");
  headers.set("Cache-Control", "public, max-age=86400");
  headers.set("Access-Control-Allow-Origin", "*");
  return new Response(up.body, { status: 200, headers });
}
__name(proxyLogo, "proxyLogo");
function remoteStub(env2) {
  return env2.REMOTE_HUB.get(env2.REMOTE_HUB.idFromName("mytuner-global"));
}
__name(remoteStub, "remoteStub");
var worker_default = {
  async fetch(request, env2) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET,OPTIONS",
          "Access-Control-Allow-Headers": "*"
        }
      });
    }
    if (url.pathname === "/api/remote/radios") {
      return remoteStub(env2).fetch(new Request("https://remote/list", request));
    }
    if (url.pathname === "/api/remote/vapid" || url.pathname === "/api/remote/vapid-public") {
      return json2({ publicKey: env2.VAPID_PUBLIC_KEY || "" });
    }
    if (url.pathname === "/api/remote/ws") {
      return remoteStub(env2).fetch(request);
    }
    if (url.pathname === "/control" || url.pathname === "/control/") {
      return env2.ASSETS.fetch(new Request(new URL("/control/index.html", url), request));
    }
    if (url.pathname === "/api/stations") {
      const dial = await getDial(env2);
      return json2(dial);
    }
    if (url.pathname === "/api/nowplaying") {
      const target = url.searchParams.get("u") || "";
      if (!target || target.length > 2e3) return json2({ title: "" });
      const data = await sniffNowPlaying(target, 0);
      return json2(data);
    }
    if (url.pathname === "/api/artwork") {
      const q = String(url.searchParams.get("q") || "").trim().slice(0, 120);
      if (!q) return json2({ art: "" });
      const hdr = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "application/json"
      };
      let art = "";
      try {
        const itunes = `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&entity=song&limit=5&country=IT`;
        const res = await fetch(itunes, { headers: hdr, signal: AbortSignal.timeout(8e3) });
        if (res.ok) {
          const data = await res.json();
          const hit = (data?.results || []).find((r) => r?.artworkUrl100 || r?.artworkUrl60);
          const raw = hit?.artworkUrl100 || hit?.artworkUrl60 || "";
          art = String(raw || "").replace(/\/\d+x\d+bb(\.[a-z]+)$/i, "/200x200bb$1");
        }
      } catch (e) {
      }
      if (!art) {
        try {
          const deezer = `https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=3`;
          const res = await fetch(deezer, { headers: hdr, signal: AbortSignal.timeout(8e3) });
          if (res.ok) {
            const data = await res.json();
            const hit = (data?.data || []).find((r) => r?.album?.cover_medium || r?.album?.cover);
            art = String(hit?.album?.cover_medium || hit?.album?.cover || hit?.album?.cover_big || "");
          }
        } catch (e) {
        }
      }
      return json2({ art: isPublicHttp(art) ? art : "" });
    }
    if (url.pathname === "/logo") {
      const target = url.searchParams.get("u") || "";
      return proxyLogo(target);
    }
    if (url.pathname === "/stream") {
      const target = url.searchParams.get("u") || "";
      if (!target || target.length > 2e3) {
        return new Response("Manca il flusso", { status: 400 });
      }
      return proxyStream(target, 0, request);
    }
    return env2.ASSETS.fetch(request);
  }
};
export {
  RemoteHub,
  worker_default as default
};
//# sourceMappingURL=worker.js.map
