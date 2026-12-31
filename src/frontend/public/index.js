// node_modules/better-auth/dist/package.mjs
var version = "1.7.6";

// node_modules/better-auth/dist/version.mjs
var PACKAGE_VERSION = version;

// node_modules/better-auth/dist/client/broadcast-channel.mjs
var kBroadcastChannel = Symbol.for("better-auth:broadcast-channel");
var now = () => Math.floor(Date.now() / 1000);
var WindowBroadcastChannel = class {
  listeners = /* @__PURE__ */ new Set;
  name;
  constructor(name = "better-auth.message") {
    this.name = name;
  }
  subscribe(listener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  post(message) {
    if (typeof window === "undefined")
      return;
    try {
      localStorage.setItem(this.name, JSON.stringify({
        ...message,
        timestamp: now()
      }));
    } catch {}
  }
  setup() {
    if (typeof window === "undefined" || typeof window.addEventListener === "undefined")
      return () => {};
    const handler = (event) => {
      if (event.key !== this.name)
        return;
      const message = JSON.parse(event.newValue ?? "{}");
      if (message?.event !== "session" || !message?.data)
        return;
      this.listeners.forEach((listener) => listener(message));
    };
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("storage", handler);
    };
  }
};
function getGlobalBroadcastChannel(name = "better-auth.message") {
  if (!globalThis[kBroadcastChannel])
    globalThis[kBroadcastChannel] = new WindowBroadcastChannel(name);
  return globalThis[kBroadcastChannel];
}

// node_modules/nanostores/clean-stores/index.js
var clean = Symbol("clean");

// node_modules/nanostores/atom/index.js
var listenerQueue = [];
var lqIndex = 0;
var batchSeen = null;
var QUEUE_ITEMS_PER_LISTENER = 4;
var nanostoresGlobal = globalThis.nanostoresGlobal ||= { epoch: 0 };
var drainQueue = () => {
  let thrown;
  let i;
  while (lqIndex < listenerQueue.length) {
    i = lqIndex;
    lqIndex += QUEUE_ITEMS_PER_LISTENER;
    let pendingStores = batchSeen?.get(listenerQueue[i]);
    if (pendingStores) {
      if (!pendingStores.has(listenerQueue[i + 1]))
        continue;
      pendingStores.clear();
    }
    try {
      listenerQueue[i](listenerQueue[i + 1].value, listenerQueue[i + 2], listenerQueue[i + 3]);
    } catch (e) {
      thrown = e;
    }
  }
  listenerQueue.length = lqIndex = 0;
  if (thrown)
    throw thrown;
};
var atom = (initialValue) => {
  let listeners = [];
  let $atom = {
    eq: Object.is,
    get() {
      if (!$atom.lc) {
        $atom.listen(() => {})();
      }
      return $atom.value;
    },
    init: initialValue,
    lc: 0,
    listen(listener) {
      $atom.lc = listeners.push(listener);
      return () => {
        batchSeen?.get(listener)?.delete($atom);
        for (let i = lqIndex;i < listenerQueue.length; ) {
          if (listenerQueue[i] === listener && listenerQueue[i + 1] === $atom) {
            listenerQueue.splice(i, QUEUE_ITEMS_PER_LISTENER);
          } else {
            i += QUEUE_ITEMS_PER_LISTENER;
          }
        }
        let index = listeners.indexOf(listener);
        if (~index) {
          listeners.splice(index, 1);
          if (!--$atom.lc)
            $atom.off();
        }
      };
    },
    notify(oldValue, changedKey) {
      nanostoresGlobal.epoch++;
      let runListenerQueue = !listenerQueue.length && !batchSeen;
      for (let listener of listeners) {
        if (batchSeen) {
          let pendingStores = batchSeen.get(listener);
          if (!pendingStores) {
            batchSeen.set(listener, pendingStores = new Set);
          }
          if (pendingStores.has($atom))
            continue;
          pendingStores.add($atom);
        }
        listenerQueue.push(listener, $atom, oldValue, batchSeen ? undefined : changedKey);
      }
      if (runListenerQueue) {
        drainQueue();
      }
    },
    off() {},
    set(newValue) {
      let oldValue = $atom.value;
      if (!$atom.eq(oldValue, newValue)) {
        $atom.value = newValue;
        $atom.notify(oldValue);
      }
    },
    subscribe(listener) {
      let unbind = $atom.listen(listener);
      listener($atom.value);
      return unbind;
    },
    value: initialValue
  };
  if (true) {
    $atom[clean] = () => {
      listeners = [];
      $atom.lc = 0;
      $atom.off();
    };
  }
  return $atom;
};
// node_modules/nanostores/lifecycle/index.js
var SET = 2;
var MOUNT = 5;
var UNMOUNT = 6;
var REVERT_MUTATION = 10;
var on = (object, listener, eventKey, mutateStore) => {
  object.events = object.events || {};
  if (!object.events[eventKey + REVERT_MUTATION]) {
    object.events[eventKey + REVERT_MUTATION] = mutateStore((eventProps) => {
      object.events[eventKey].reduceRight((event, l) => (l(event), event), {
        shared: {},
        ...eventProps
      });
    });
  }
  object.events[eventKey] = object.events[eventKey] || [];
  object.events[eventKey].push(listener);
  return () => {
    let currentListeners = object.events[eventKey];
    let index = currentListeners.indexOf(listener);
    if (~index) {
      currentListeners.splice(index, 1);
      if (!currentListeners.length) {
        object.events[eventKey + REVERT_MUTATION]();
        delete object.events[eventKey + REVERT_MUTATION];
      }
    }
  };
};
var onSet = ($store, listener) => on($store, listener, SET, (runListeners) => {
  let originSet = $store.set;
  let originSetKey = $store.setKey;
  if ($store.setKey) {
    $store.setKey = (changed, changedValue) => {
      let isAborted;
      let abort = () => {
        isAborted = true;
      };
      runListeners({
        abort,
        changed,
        newValue: { ...$store.value, [changed]: changedValue }
      });
      if (!isAborted)
        return originSetKey(changed, changedValue);
    };
  }
  $store.set = (newValue) => {
    let isAborted;
    let abort = () => {
      isAborted = true;
    };
    runListeners({ abort, newValue });
    if (!isAborted)
      return originSet(newValue);
  };
  return () => {
    $store.set = originSet;
    $store.setKey = originSetKey;
  };
});
var STORE_UNMOUNT_DELAY = 1000;
var onMount = ($store, initialize) => {
  let listener = (payload) => {
    let destroy = initialize(payload);
    if (destroy)
      $store.events[UNMOUNT].push(destroy);
  };
  return on($store, listener, MOUNT, (runListeners) => {
    let originListen = $store.listen;
    $store.listen = (...args) => {
      if (!$store.lc && !$store.active) {
        $store.active = true;
        runListeners();
      }
      return originListen(...args);
    };
    let originOff = $store.off;
    $store.events[UNMOUNT] = [];
    $store.off = () => {
      originOff();
      setTimeout(() => {
        if ($store.active && !$store.lc) {
          $store.active = false;
          for (let destroy of $store.events[UNMOUNT])
            destroy();
          $store.events[UNMOUNT] = [];
        }
      }, STORE_UNMOUNT_DELAY);
    };
    if (true) {
      let originClean = $store[clean];
      $store[clean] = () => {
        for (let destroy of $store.events[UNMOUNT])
          destroy();
        $store.events[UNMOUNT] = [];
        $store.active = false;
        originClean();
      };
    }
    return () => {
      $store.listen = originListen;
      $store.off = originOff;
    };
  });
};
// node_modules/better-auth/dist/client/equality.mjs
function isPlainObject(value) {
  if (typeof value !== "object" || value === null)
    return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function isJsonEqual(a, b) {
  if (a === b)
    return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length)
      return false;
    for (let i = 0;i < a.length; i++)
      if (!isJsonEqual(a[i], b[i]))
        return false;
    return true;
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length)
      return false;
    for (const key of keysA)
      if (!(key in b) || !isJsonEqual(a[key], b[key]))
        return false;
    return true;
  }
  return false;
}
function withEquality(store, isEqual) {
  return onSet(store, ({ newValue, abort }) => {
    if (isEqual(store.value, newValue))
      abort();
  });
}

// node_modules/better-auth/dist/client/focus-manager.mjs
var kFocusManager = Symbol.for("better-auth:focus-manager");
var WindowFocusManager = class {
  listeners = /* @__PURE__ */ new Set;
  subscribe(listener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  setFocused(focused) {
    this.listeners.forEach((listener) => listener(focused));
  }
  setup() {
    if (typeof window === "undefined" || typeof document === "undefined" || typeof window.addEventListener === "undefined")
      return () => {};
    const visibilityHandler = () => {
      if (document.visibilityState === "visible")
        this.setFocused(true);
    };
    document.addEventListener("visibilitychange", visibilityHandler, false);
    return () => {
      document.removeEventListener("visibilitychange", visibilityHandler, false);
    };
  }
};
function getGlobalFocusManager() {
  if (!globalThis[kFocusManager])
    globalThis[kFocusManager] = new WindowFocusManager;
  return globalThis[kFocusManager];
}

// node_modules/better-auth/dist/client/online-manager.mjs
var kOnlineManager = Symbol.for("better-auth:online-manager");
var WindowOnlineManager = class {
  listeners = /* @__PURE__ */ new Set;
  isOnline = typeof navigator !== "undefined" ? navigator.onLine : true;
  subscribe(listener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  setOnline(online) {
    this.isOnline = online;
    this.listeners.forEach((listener) => listener(online));
  }
  setup() {
    if (typeof window === "undefined" || typeof window.addEventListener === "undefined")
      return () => {};
    const onOnline = () => this.setOnline(true);
    const onOffline = () => this.setOnline(false);
    window.addEventListener("online", onOnline, false);
    window.addEventListener("offline", onOffline, false);
    return () => {
      window.removeEventListener("online", onOnline, false);
      window.removeEventListener("offline", onOffline, false);
    };
  }
};
function getGlobalOnlineManager() {
  if (!globalThis[kOnlineManager])
    globalThis[kOnlineManager] = new WindowOnlineManager;
  return globalThis[kOnlineManager];
}

// node_modules/better-auth/dist/client/parser.mjs
var PROTO_POLLUTION_PATTERNS = {
  proto: /"(?:_|\\u0{2}5[Ff]){2}(?:p|\\u0{2}70)(?:r|\\u0{2}72)(?:o|\\u0{2}6[Ff])(?:t|\\u0{2}74)(?:o|\\u0{2}6[Ff])(?:_|\\u0{2}5[Ff]){2}"\s*:/,
  constructor: /"(?:c|\\u0063)(?:o|\\u006[Ff])(?:n|\\u006[Ee])(?:s|\\u0073)(?:t|\\u0074)(?:r|\\u0072)(?:u|\\u0075)(?:c|\\u0063)(?:t|\\u0074)(?:o|\\u006[Ff])(?:r|\\u0072)"\s*:/,
  protoShort: /"__proto__"\s*:/,
  constructorShort: /"constructor"\s*:/
};
var JSON_SIGNATURE = /^\s*["[{]|^\s*-?\d{1,16}(\.\d{1,17})?([Ee][+-]?\d+)?\s*$/;
var SPECIAL_VALUES = {
  true: true,
  false: false,
  null: null,
  undefined: undefined,
  nan: NaN,
  infinity: Number.POSITIVE_INFINITY,
  "-infinity": Number.NEGATIVE_INFINITY
};
var ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,7}))?(?:Z|([+-])(\d{2}):(\d{2}))$/;
function isValidDate(date) {
  return date instanceof Date && !isNaN(date.getTime());
}
function parseISODate(value) {
  const match = ISO_DATE_REGEX.exec(value);
  if (!match)
    return null;
  const [, year, month, day, hour, minute, second, ms, offsetSign, offsetHour, offsetMinute] = match;
  const date = new Date(Date.UTC(parseInt(year, 10), parseInt(month, 10) - 1, parseInt(day, 10), parseInt(hour, 10), parseInt(minute, 10), parseInt(second, 10), ms ? parseInt(ms.padEnd(3, "0"), 10) : 0));
  if (offsetSign) {
    const offset = (parseInt(offsetHour, 10) * 60 + parseInt(offsetMinute, 10)) * (offsetSign === "+" ? -1 : 1);
    date.setUTCMinutes(date.getUTCMinutes() + offset);
  }
  return isValidDate(date) ? date : null;
}
function betterJSONParse(value, options = {}) {
  const { strict = false, warnings = false, reviver, parseDates = true } = options;
  if (typeof value !== "string")
    return value;
  const trimmed = value.trim();
  const lowerValue = trimmed.toLowerCase();
  if (lowerValue.length <= 9 && lowerValue in SPECIAL_VALUES)
    return SPECIAL_VALUES[lowerValue];
  if (!JSON_SIGNATURE.test(trimmed)) {
    if (strict)
      throw new SyntaxError("[better-json] Invalid JSON");
    return value;
  }
  if (Object.entries(PROTO_POLLUTION_PATTERNS).some(([key, pattern]) => {
    const matches = pattern.test(trimmed);
    if (matches && warnings)
      console.warn(`[better-json] Detected potential prototype pollution attempt using ${key} pattern`);
    return matches;
  }) && strict)
    throw new Error("[better-json] Potential prototype pollution attempt detected");
  try {
    const secureReviver = (key, value) => {
      if (key === "__proto__" || key === "constructor" && value && typeof value === "object" && "prototype" in value) {
        if (warnings)
          console.warn(`[better-json] Dropping "${key}" key to prevent prototype pollution`);
        return;
      }
      if (parseDates && typeof value === "string") {
        const date = parseISODate(value);
        if (date)
          return date;
      }
      return reviver ? reviver(key, value) : value;
    };
    return JSON.parse(trimmed, secureReviver);
  } catch (error) {
    if (strict)
      throw error;
    return value;
  }
}
function parseJSON(value, options = { strict: true }) {
  return betterJSONParse(value, options);
}

// node_modules/better-auth/dist/client/query-atom.mjs
var kAuthQuery = Symbol.for("better-auth:auth-query");
function createAuthQueryAtom(initialValue) {
  const queryAtom = atom(initialValue);
  Object.defineProperty(queryAtom, kAuthQuery, { value: true });
  return queryAtom;
}

// node_modules/better-auth/dist/client/session-refresh.mjs
var now2 = () => Math.floor(Date.now() / 1000);
var FOCUS_REFETCH_RATE_LIMIT_SECONDS = 5;
function createSessionRefreshManager(opts) {
  const { fetchSession, shouldPollSession = () => true, sessionSignal, options = {} } = opts;
  const refetchInterval = options.sessionOptions?.refetchInterval ?? 0;
  const refetchOnWindowFocus = options.sessionOptions?.refetchOnWindowFocus ?? true;
  const refetchWhenOffline = options.sessionOptions?.refetchWhenOffline ?? false;
  const state = {
    isInitialized: false,
    lastSessionRequest: 0
  };
  const shouldRefetch = () => {
    return refetchWhenOffline || getGlobalOnlineManager().isOnline;
  };
  const triggerRefetch = (event) => {
    if (!shouldRefetch())
      return;
    if (event?.event === "storage") {
      fetchSession();
      return;
    }
    if (event?.event === "poll") {
      state.lastSessionRequest = now2();
      fetchSession();
      return;
    }
    if (event?.event === "visibilitychange") {
      if (now2() - state.lastSessionRequest < FOCUS_REFETCH_RATE_LIMIT_SECONDS)
        return;
      state.lastSessionRequest = now2();
      fetchSession();
      return;
    }
    fetchSession();
  };
  const broadcastSessionUpdate = (trigger) => {
    getGlobalBroadcastChannel().post({
      event: "session",
      data: { trigger },
      clientId: Math.random().toString(36).substring(7)
    });
  };
  const setupPolling = () => {
    if (refetchInterval && refetchInterval > 0)
      state.pollInterval = setInterval(() => {
        if (shouldPollSession())
          triggerRefetch({ event: "poll" });
      }, refetchInterval * 1000);
  };
  const setupBroadcast = () => {
    state.unsubscribeBroadcast = getGlobalBroadcastChannel().subscribe(() => {
      triggerRefetch({ event: "storage" });
    });
  };
  const setupFocusRefetch = () => {
    if (!refetchOnWindowFocus)
      return;
    state.unsubscribeFocus = getGlobalFocusManager().subscribe(() => {
      triggerRefetch({ event: "visibilitychange" });
    });
  };
  const setupOnlineRefetch = () => {
    state.unsubscribeOnline = getGlobalOnlineManager().subscribe((online) => {
      if (online)
        triggerRefetch({ event: "visibilitychange" });
    });
  };
  const setupSignalSubscription = () => {
    state.unsubscribeSignal = sessionSignal.listen(() => {
      fetchSession();
    });
  };
  const init = () => {
    if (state.isInitialized)
      return;
    state.isInitialized = true;
    setupPolling();
    setupBroadcast();
    setupFocusRefetch();
    setupOnlineRefetch();
    setupSignalSubscription();
    state.cleanupBroadcastSetup = getGlobalBroadcastChannel().setup();
    state.cleanupFocusSetup = getGlobalFocusManager().setup();
    state.cleanupOnlineSetup = getGlobalOnlineManager().setup();
  };
  const cleanup = () => {
    if (!state.isInitialized)
      return;
    if (state.pollInterval) {
      clearInterval(state.pollInterval);
      state.pollInterval = undefined;
    }
    if (state.unsubscribeBroadcast) {
      state.unsubscribeBroadcast();
      state.unsubscribeBroadcast = undefined;
    }
    if (state.unsubscribeFocus) {
      state.unsubscribeFocus();
      state.unsubscribeFocus = undefined;
    }
    if (state.unsubscribeOnline) {
      state.unsubscribeOnline();
      state.unsubscribeOnline = undefined;
    }
    if (state.unsubscribeSignal) {
      state.unsubscribeSignal();
      state.unsubscribeSignal = undefined;
    }
    if (state.cleanupBroadcastSetup) {
      state.cleanupBroadcastSetup();
      state.cleanupBroadcastSetup = undefined;
    }
    if (state.cleanupFocusSetup) {
      state.cleanupFocusSetup();
      state.cleanupFocusSetup = undefined;
    }
    if (state.cleanupOnlineSetup) {
      state.cleanupOnlineSetup();
      state.cleanupOnlineSetup = undefined;
    }
    state.isInitialized = false;
    state.lastSessionRequest = 0;
  };
  return {
    init,
    cleanup,
    triggerRefetch,
    broadcastSessionUpdate
  };
}

// node_modules/@better-auth/core/dist/env/env-impl.mjs
var _envShim = Object.create(null);
var _getEnv = (useShim) => globalThis.process?.env || globalThis.Deno?.env.toObject() || globalThis.__env__ || (useShim ? _envShim : globalThis);
var env = new Proxy(_envShim, {
  get(_, prop) {
    return _getEnv()[prop] ?? _envShim[prop];
  },
  has(_, prop) {
    return prop in _getEnv() || prop in _envShim;
  },
  set(_, prop, value) {
    const env = _getEnv(true);
    env[prop] = value;
    return true;
  },
  deleteProperty(_, prop) {
    if (!prop)
      return false;
    const env = _getEnv(true);
    delete env[prop];
    return true;
  },
  ownKeys() {
    const env = _getEnv(true);
    return Object.keys(env);
  }
});
var nodeENV = env.NODE_ENV ?? "";
function getEnvVar(key, fallback) {
  if (typeof process !== "undefined" && process.env)
    return process.env[key] ?? fallback;
  if (typeof Deno !== "undefined")
    return Deno.env.get(key) ?? fallback;
  if (typeof Bun !== "undefined")
    return Bun.env[key] ?? fallback;
  return fallback;
}
var ENV = Object.freeze({
  get BETTER_AUTH_SECRET() {
    return getEnvVar("BETTER_AUTH_SECRET");
  },
  get AUTH_SECRET() {
    return getEnvVar("AUTH_SECRET");
  },
  get BETTER_AUTH_TELEMETRY() {
    return getEnvVar("BETTER_AUTH_TELEMETRY");
  },
  get BETTER_AUTH_TELEMETRY_ID() {
    return getEnvVar("BETTER_AUTH_TELEMETRY_ID");
  },
  get NODE_ENV() {
    return getEnvVar("NODE_ENV", "development");
  },
  get PACKAGE_VERSION() {
    return getEnvVar("PACKAGE_VERSION", "0.0.0");
  },
  get BETTER_AUTH_TELEMETRY_ENDPOINT() {
    return getEnvVar("BETTER_AUTH_TELEMETRY_ENDPOINT", "");
  }
});
// node_modules/@better-auth/core/dist/utils/error-codes.mjs
function defineErrorCodes(codes) {
  return Object.fromEntries(Object.entries(codes).map(([key, value]) => [key, {
    code: key,
    message: value,
    toString: () => key
  }]));
}

// node_modules/better-call/dist/error.mjs
function isErrorStackTraceLimitWritable() {
  const desc = Object.getOwnPropertyDescriptor(Error, "stackTraceLimit");
  if (desc === undefined)
    return Object.isExtensible(Error);
  return Object.prototype.hasOwnProperty.call(desc, "writable") ? desc.writable : desc.set !== undefined;
}
function hideInternalStackFrames(stack) {
  const lines = stack.split(`
    at `);
  if (lines.length <= 1)
    return stack;
  lines.splice(1, 1);
  return lines.join(`
    at `);
}
function makeErrorForHideStackFrame(Base, clazz) {

  class HideStackFramesError extends Base {
    #hiddenStack;
    constructor(...args) {
      if (isErrorStackTraceLimitWritable()) {
        const limit = Error.stackTraceLimit;
        Error.stackTraceLimit = 0;
        super(...args);
        Error.stackTraceLimit = limit;
      } else
        super(...args);
      const stack = (/* @__PURE__ */ new Error()).stack;
      if (stack)
        this.#hiddenStack = hideInternalStackFrames(stack.replace(/^Error/, this.name));
    }
    get errorStack() {
      return this.#hiddenStack;
    }
  }
  Object.defineProperty(HideStackFramesError.prototype, "constructor", {
    get() {
      return clazz;
    },
    enumerable: false,
    configurable: true
  });
  return HideStackFramesError;
}
var statusCodes = {
  OK: 200,
  CREATED: 201,
  ACCEPTED: 202,
  NO_CONTENT: 204,
  MULTIPLE_CHOICES: 300,
  MOVED_PERMANENTLY: 301,
  FOUND: 302,
  SEE_OTHER: 303,
  NOT_MODIFIED: 304,
  TEMPORARY_REDIRECT: 307,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  PAYMENT_REQUIRED: 402,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  METHOD_NOT_ALLOWED: 405,
  NOT_ACCEPTABLE: 406,
  PROXY_AUTHENTICATION_REQUIRED: 407,
  REQUEST_TIMEOUT: 408,
  CONFLICT: 409,
  GONE: 410,
  LENGTH_REQUIRED: 411,
  PRECONDITION_FAILED: 412,
  PAYLOAD_TOO_LARGE: 413,
  URI_TOO_LONG: 414,
  UNSUPPORTED_MEDIA_TYPE: 415,
  RANGE_NOT_SATISFIABLE: 416,
  EXPECTATION_FAILED: 417,
  "I'M_A_TEAPOT": 418,
  MISDIRECTED_REQUEST: 421,
  UNPROCESSABLE_ENTITY: 422,
  LOCKED: 423,
  FAILED_DEPENDENCY: 424,
  TOO_EARLY: 425,
  UPGRADE_REQUIRED: 426,
  PRECONDITION_REQUIRED: 428,
  TOO_MANY_REQUESTS: 429,
  REQUEST_HEADER_FIELDS_TOO_LARGE: 431,
  UNAVAILABLE_FOR_LEGAL_REASONS: 451,
  INTERNAL_SERVER_ERROR: 500,
  NOT_IMPLEMENTED: 501,
  BAD_GATEWAY: 502,
  SERVICE_UNAVAILABLE: 503,
  GATEWAY_TIMEOUT: 504,
  HTTP_VERSION_NOT_SUPPORTED: 505,
  VARIANT_ALSO_NEGOTIATES: 506,
  INSUFFICIENT_STORAGE: 507,
  LOOP_DETECTED: 508,
  NOT_EXTENDED: 510,
  NETWORK_AUTHENTICATION_REQUIRED: 511
};
var InternalAPIError = class extends Error {
  status;
  body;
  headers;
  statusCode;
  constructor(status = "INTERNAL_SERVER_ERROR", body = undefined, headers = {}, statusCode = typeof status === "number" ? status : statusCodes[status]) {
    super(body?.message, body?.cause ? { cause: body.cause } : undefined);
    this.status = status;
    this.body = body;
    this.headers = headers;
    this.statusCode = statusCode;
    this.name = "APIError";
    this.status = status;
    this.headers = headers;
    this.statusCode = statusCode;
    this.body = body;
  }
};
var kAPIErrorHeaderSymbol = Symbol.for("better-call:api-error-headers");
var APIError = makeErrorForHideStackFrame(InternalAPIError, Error);

// node_modules/@better-auth/core/dist/error/index.mjs
var BetterAuthError = class extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = "BetterAuthError";
    this.message = message;
    this.stack = "";
  }
};

// node_modules/better-auth/dist/utils/url.mjs
var SLASH_CHAR_CODE = 47;
function trimTrailingSlashes(value) {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === SLASH_CHAR_CODE)
    end--;
  return end === value.length ? value : value.slice(0, end);
}
function checkHasPath(url) {
  try {
    return (trimTrailingSlashes(new URL(url).pathname) || "/") !== "/";
  } catch {
    throw new BetterAuthError(`Invalid base URL: ${url}. Please provide a valid base URL.`);
  }
}
function assertHasProtocol(url) {
  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:")
      throw new BetterAuthError(`Invalid base URL: ${url}. URL must include 'http://' or 'https://'`);
  } catch (error) {
    if (error instanceof BetterAuthError)
      throw error;
    throw new BetterAuthError(`Invalid base URL: ${url}. Please provide a valid base URL.`, { cause: error });
  }
}
function withPath(url, path = "/api/auth") {
  assertHasProtocol(url);
  if (checkHasPath(url))
    return url;
  const trimmedUrl = trimTrailingSlashes(url);
  if (!path || path === "/")
    return trimmedUrl;
  path = path.startsWith("/") ? path : `/${path}`;
  return `${trimmedUrl}${path}`;
}
function validateProxyHeader(header, type) {
  if (!header || header.trim() === "")
    return false;
  if (type === "proto")
    return header === "http" || header === "https";
  if (type === "host") {
    if ([
      /\.\./,
      /\0/,
      /[\s]/,
      /^[.]/,
      /[<>'"]/,
      /javascript:/i,
      /file:/i,
      /data:/i
    ].some((pattern) => pattern.test(header)))
      return false;
    return /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*(:[0-9]{1,5})?$/.test(header) || /^(\d{1,3}\.){3}\d{1,3}(:[0-9]{1,5})?$/.test(header) || /^\[[0-9a-fA-F:]+\](:[0-9]{1,5})?$/.test(header) || /^localhost(:[0-9]{1,5})?$/i.test(header);
  }
  return false;
}
function getBaseURL(url, path, request, loadEnv, trustedProxyHeaders) {
  if (url)
    return withPath(url, path);
  if (loadEnv !== false) {
    const fromEnv = env.BETTER_AUTH_URL || env.NEXT_PUBLIC_BETTER_AUTH_URL || env.PUBLIC_BETTER_AUTH_URL || env.NUXT_PUBLIC_BETTER_AUTH_URL || env.NUXT_PUBLIC_AUTH_URL || (env.BASE_URL !== "/" ? env.BASE_URL : undefined);
    if (fromEnv)
      return withPath(fromEnv, path);
  }
  const fromRequest = request?.headers.get("x-forwarded-host");
  const fromRequestProto = request?.headers.get("x-forwarded-proto");
  if (fromRequest && fromRequestProto && trustedProxyHeaders) {
    if (validateProxyHeader(fromRequestProto, "proto") && validateProxyHeader(fromRequest, "host"))
      try {
        return withPath(`${fromRequestProto}://${fromRequest}`, path);
      } catch (_error) {}
  }
  if (request) {
    const url = getOrigin(request.url);
    if (!url)
      throw new BetterAuthError("Could not get origin from request. Please provide a valid base URL.");
    return withPath(url, path);
  }
  if (typeof window !== "undefined" && window.location)
    return withPath(window.location.origin, path);
}
function getOrigin(url) {
  try {
    const parsedUrl = new URL(url);
    return parsedUrl.origin === "null" ? null : parsedUrl.origin;
  } catch {
    return null;
  }
}

// node_modules/@better-auth/core/dist/utils/url.mjs
var DANGEROUS_URL_SCHEMES = [
  "javascript:",
  "data:",
  "vbscript:"
];
function isSafeUrlScheme(value) {
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return true;
  }
  return !DANGEROUS_URL_SCHEMES.includes(parsed.protocol);
}

// node_modules/better-auth/dist/client/fetch-plugins.mjs
var redirectPlugin = {
  id: "redirect",
  name: "Redirect",
  hooks: { onSuccess(context) {
    if (context.data?.url && context.data?.redirect && isSafeUrlScheme(context.data.url)) {
      if (typeof window !== "undefined" && window.location) {
        if (window.location)
          try {
            window.location.href = context.data.url;
          } catch {}
      }
    }
  } }
};

// node_modules/better-auth/dist/client/session-atom.mjs
var isServer = () => typeof window === "undefined";
var SESSION_MOUNT_DEDUPE_INTERVAL = STORE_UNMOUNT_DELAY;
function hydrateSessionAtom(sessionAtom, session) {
  if (typeof window === "undefined")
    return;
  const currentSession = sessionAtom.get();
  if (currentSession.data !== null || session === null)
    return;
  sessionAtom.set({
    ...currentSession,
    data: session,
    error: null,
    isPending: false
  });
}
function normalizeSessionResponse(res) {
  if (typeof res === "object" && res !== null && "data" in res && "error" in res)
    return res;
  return {
    data: res,
    error: null
  };
}
function normalizeSessionData(data) {
  if (!data)
    return null;
  if (data.session === null && data.user === null)
    return null;
  return data;
}
function isSessionAtomEqual(a, b) {
  return isJsonEqual(a.data, b.data) && a.error === b.error && a.isPending === b.isPending && a.isRefetching === b.isRefetching && a.refetch === b.refetch;
}
function getSessionAtom($fetch, options) {
  const $signal = atom(false);
  let flight;
  let freshUntil = 0;
  let sessionRevision = 0;
  $signal.listen(() => {
    sessionRevision++;
    freshUntil = 0;
  });
  const refetch = (queryParams) => fetchSession(queryParams);
  const session = createAuthQueryAtom({
    data: null,
    error: null,
    isPending: true,
    isRefetching: false,
    refetch
  });
  withEquality(session, isSessionAtomEqual);
  const executeSessionFetch = async (signal, queryParams) => {
    const current = session.value;
    session.set({
      ...current,
      isPending: current.data === null,
      isRefetching: true,
      error: null,
      refetch
    });
    if (signal.aborted)
      return "aborted";
    try {
      const res = await $fetch("/get-session", {
        method: "GET",
        query: queryParams?.query,
        signal
      });
      if (signal.aborted)
        return "aborted";
      let { data, error } = normalizeSessionResponse(res);
      let outcome = "fresh";
      if (data?.needsRefresh)
        try {
          const refreshRes = await $fetch("/get-session", {
            method: "POST",
            signal
          });
          if (signal.aborted)
            return "aborted";
          ({ data, error } = normalizeSessionResponse(refreshRes));
        } catch {
          if (signal.aborted)
            return "aborted";
          outcome = "stale";
        }
      if (error) {
        const latest = session.value;
        const isUnauthorized = error?.status === 401;
        session.set({
          data: isUnauthorized ? null : latest.data,
          error,
          isPending: false,
          isRefetching: false,
          refetch
        });
        return "failed";
      }
      const sessionData = normalizeSessionData(data);
      const current = session.value;
      const stableData = current.data != null && sessionData != null && isJsonEqual(current.data, sessionData) ? current.data : sessionData;
      session.set({
        data: stableData,
        error: null,
        isPending: false,
        isRefetching: false,
        refetch
      });
      return outcome;
    } catch (fetchError) {
      if (signal.aborted)
        return "aborted";
      const latest = session.value;
      session.set({
        data: latest.data,
        error: fetchError,
        isPending: false,
        isRefetching: false,
        refetch
      });
      return "failed";
    }
  };
  const getFreshUntil = () => {
    const expiresAt = session.value.data?.session?.expiresAt;
    const sessionExpiresAt = expiresAt instanceof Date ? expiresAt.getTime() : Number.POSITIVE_INFINITY;
    return Math.min(Date.now() + SESSION_MOUNT_DEDUPE_INTERVAL, sessionExpiresAt);
  };
  const fetchSession = (queryParams) => {
    freshUntil = 0;
    flight?.cancel();
    const controller = new AbortController;
    const request = {
      cancel: () => controller.abort(),
      promise: Promise.resolve().then(() => {
        if (controller.signal.aborted)
          return "aborted";
        return executeSessionFetch(controller.signal, queryParams);
      }),
      revision: sessionRevision
    };
    flight = request;
    const settleFlight = (outcome) => {
      if (flight !== request)
        return;
      flight = undefined;
      if (outcome === "fresh" && request.revision === sessionRevision)
        freshUntil = getFreshUntil();
    };
    request.promise.then(settleFlight, () => settleFlight("failed"));
    return request.promise.then(() => {
      return;
    });
  };
  const fetchSessionOnMount = () => {
    if (flight?.revision === sessionRevision)
      return flight.promise.then(() => {
        return;
      });
    if (Date.now() < freshUntil)
      return Promise.resolve();
    return fetchSession();
  };
  let broadcastSessionUpdate = () => {};
  onMount(session, () => {
    let timeoutId;
    if (!isServer())
      timeoutId = setTimeout(() => {
        fetchSessionOnMount();
      }, 0);
    const refreshManager = createSessionRefreshManager({
      fetchSession,
      shouldPollSession: () => session.value.data != null,
      sessionSignal: $signal,
      options
    });
    refreshManager.init();
    broadcastSessionUpdate = refreshManager.broadcastSessionUpdate;
    return () => {
      if (timeoutId)
        clearTimeout(timeoutId);
      refreshManager.cleanup();
    };
  });
  return {
    session,
    $sessionSignal: $signal,
    broadcastSessionUpdate: (trigger) => broadcastSessionUpdate(trigger)
  };
}

// node_modules/defu/dist/defu.mjs
function isPlainObject2(value) {
  if (value === null || typeof value !== "object") {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== null && prototype !== Object.prototype && Object.getPrototypeOf(prototype) !== null) {
    return false;
  }
  if (Symbol.iterator in value) {
    return false;
  }
  if (Symbol.toStringTag in value) {
    return Object.prototype.toString.call(value) === "[object Module]";
  }
  return true;
}
function _defu(baseObject, defaults, namespace = ".", merger) {
  if (!isPlainObject2(defaults)) {
    return _defu(baseObject, {}, namespace, merger);
  }
  const object = { ...defaults };
  for (const key of Object.keys(baseObject)) {
    if (key === "__proto__" || key === "constructor") {
      continue;
    }
    const value = baseObject[key];
    if (value === null || value === undefined) {
      continue;
    }
    if (merger && merger(object, key, value, namespace)) {
      continue;
    }
    if (Array.isArray(value) && Array.isArray(object[key])) {
      object[key] = [...value, ...object[key]];
    } else if (isPlainObject2(value) && isPlainObject2(object[key])) {
      object[key] = _defu(value, object[key], (namespace ? `${namespace}.` : "") + key.toString(), merger);
    } else {
      object[key] = value;
    }
  }
  return object;
}
function createDefu(merger) {
  return (...arguments_) => arguments_.reduce((p, c) => _defu(p, c, "", merger), {});
}
var defu = createDefu();
var defuFn = createDefu((object, key, currentValue) => {
  if (object[key] !== undefined && typeof currentValue === "function") {
    object[key] = currentValue(object[key]);
    return true;
  }
});
var defuArrayFn = createDefu((object, key, currentValue) => {
  if (Array.isArray(object[key]) && typeof currentValue === "function") {
    object[key] = currentValue(object[key]);
    return true;
  }
});

// node_modules/@better-fetch/fetch/dist/index.js
var BetterFetchError = class extends Error {
  constructor(status, statusText, error) {
    super(statusText || status.toString(), { cause: error });
    this.status = status;
    this.statusText = statusText;
    this.error = error;
    Error.captureStackTrace(this, this.constructor);
  }
};
var initializePlugins = async (url, options) => {
  let opts = options || {};
  const hooks = {
    onRequest: [options === null || options === undefined ? undefined : options.onRequest],
    onResponse: [options === null || options === undefined ? undefined : options.onResponse],
    onSuccess: [options === null || options === undefined ? undefined : options.onSuccess],
    onError: [options === null || options === undefined ? undefined : options.onError],
    onRetry: [options === null || options === undefined ? undefined : options.onRetry]
  };
  if (!options || !(options === null || options === undefined ? undefined : options.plugins))
    return {
      url,
      options: opts,
      hooks
    };
  for (const plugin of (options === null || options === undefined ? undefined : options.plugins) || []) {
    var _plugin$hooks, _plugin$hooks2, _plugin$hooks3, _plugin$hooks4, _plugin$hooks5;
    if (plugin.init) {
      var _plugin$init;
      const pluginRes = await ((_plugin$init = plugin.init) === null || _plugin$init === undefined ? undefined : _plugin$init.call(plugin, url.toString(), opts));
      opts = pluginRes.options || opts;
      url = pluginRes.url;
    }
    hooks.onRequest.push((_plugin$hooks = plugin.hooks) === null || _plugin$hooks === undefined ? undefined : _plugin$hooks.onRequest);
    hooks.onResponse.push((_plugin$hooks2 = plugin.hooks) === null || _plugin$hooks2 === undefined ? undefined : _plugin$hooks2.onResponse);
    hooks.onSuccess.push((_plugin$hooks3 = plugin.hooks) === null || _plugin$hooks3 === undefined ? undefined : _plugin$hooks3.onSuccess);
    hooks.onError.push((_plugin$hooks4 = plugin.hooks) === null || _plugin$hooks4 === undefined ? undefined : _plugin$hooks4.onError);
    hooks.onRetry.push((_plugin$hooks5 = plugin.hooks) === null || _plugin$hooks5 === undefined ? undefined : _plugin$hooks5.onRetry);
  }
  return {
    url,
    options: opts,
    hooks
  };
};
var LinearRetryStrategy = class {
  constructor(options) {
    this.options = options;
  }
  shouldAttemptRetry(attempt, response) {
    if (this.options.shouldRetry)
      return Promise.resolve(attempt < this.options.attempts && this.options.shouldRetry(response));
    return Promise.resolve(attempt < this.options.attempts);
  }
  getDelay() {
    return this.options.delay;
  }
};
var ExponentialRetryStrategy = class {
  constructor(options) {
    this.options = options;
  }
  shouldAttemptRetry(attempt, response) {
    if (this.options.shouldRetry)
      return Promise.resolve(attempt < this.options.attempts && this.options.shouldRetry(response));
    return Promise.resolve(attempt < this.options.attempts);
  }
  getDelay(attempt) {
    return Math.min(this.options.maxDelay, this.options.baseDelay * 2 ** attempt);
  }
};
function createRetryStrategy(options) {
  if (typeof options === "number")
    return new LinearRetryStrategy({
      type: "linear",
      attempts: options,
      delay: 1000
    });
  switch (options.type) {
    case "linear":
      return new LinearRetryStrategy(options);
    case "exponential":
      return new ExponentialRetryStrategy(options);
    default:
      throw new Error("Invalid retry strategy");
  }
}
var methods = [
  "get",
  "post",
  "put",
  "patch",
  "delete"
];
function parseMethodModifier(path) {
  if (!path.startsWith("@"))
    return {
      method: undefined,
      path
    };
  const separator = path.indexOf("/");
  const method = path.slice(1, separator === -1 ? undefined : separator);
  if (!methods.includes(method))
    return {
      method: undefined,
      path
    };
  return {
    method,
    path: separator === -1 ? path : path.slice(separator + 1)
  };
}
var isReservedPathSegment = (value) => value === "." || value === "..";
var encodeLiteralPathSegment = (segment) => segment.split(":").map((part) => encodeURIComponent(part)).join(":");
function resolvePathSegment(segment, pathParams) {
  const pathParam = pathParams.get(segment);
  if (pathParam === undefined)
    return encodeLiteralPathSegment(segment);
  if (isReservedPathSegment(pathParam))
    throw new TypeError("Path parameters cannot be reserved path segments");
  return encodeURIComponent(pathParam);
}
function getURL$1(url, option) {
  const { baseURL, params, query } = option || {
    query: {},
    params: {},
    baseURL: ""
  };
  let basePath = url.startsWith("http") ? url.split("/").slice(0, 3).join("/") : baseURL || "";
  const { path: requestPath } = parseMethodModifier(url);
  if (requestPath !== url)
    url = `/${requestPath}`;
  if (!basePath.endsWith("/"))
    basePath += "/";
  let [path, urlQuery] = url.replace(basePath, "").split("?");
  const queryParams = new URLSearchParams(urlQuery);
  for (const [key, value] of Object.entries(query || {})) {
    if (value == null)
      continue;
    let serializedValue;
    if (typeof value === "string")
      serializedValue = value;
    else if (Array.isArray(value)) {
      for (const val of value)
        queryParams.append(key, val);
      continue;
    } else
      serializedValue = JSON.stringify(value);
    queryParams.set(key, serializedValue);
  }
  const pathParams = /* @__PURE__ */ new Map;
  if (params)
    if (Array.isArray(params)) {
      const paramPaths = path.split("/").filter((p) => p.startsWith(":"));
      for (const [index, key] of paramPaths.entries()) {
        const value = params[index];
        pathParams.set(key, String(value));
      }
    } else
      for (const [key, value] of Object.entries(params))
        pathParams.set(`:${key}`, String(value));
  path = path.split("/").map((segment) => resolvePathSegment(segment, pathParams)).join("/");
  path = path.replace(/^\/+/, "");
  let queryParamString = queryParams.toString();
  queryParamString = queryParamString.length > 0 ? `?${queryParamString}`.replace(/\+/g, "%20") : "";
  if (!basePath.startsWith("http"))
    return `${basePath}${path}${queryParamString}`;
  return new URL(`${path}${queryParamString}`, basePath);
}
var getAuthHeader = async (options) => {
  const headers = {};
  const getValue = async (value) => typeof value === "function" ? await value() : value;
  if (options === null || options === undefined ? undefined : options.auth) {
    if (options.auth.type === "Bearer") {
      const token = await getValue(options.auth.token);
      if (!token)
        return headers;
      headers["authorization"] = `Bearer ${token}`;
    } else if (options.auth.type === "Basic") {
      const [username, password] = await Promise.all([getValue(options.auth.username), getValue(options.auth.password)]);
      if (!username || !password)
        return headers;
      headers["authorization"] = `Basic ${btoa(`${username}:${password}`)}`;
    } else if (options.auth.type === "Custom") {
      const [prefix, value] = await Promise.all([getValue(options.auth.prefix), getValue(options.auth.value)]);
      if (!value)
        return headers;
      headers["authorization"] = `${prefix !== null && prefix !== undefined ? prefix : ""} ${value}`;
    }
  }
  return headers;
};
var JSON_RE = /^application\/(?:[\w!#$%&*.^`~-]*\+)?json(;.+)?$/i;
function detectResponseType(request) {
  const _contentType = request.headers.get("content-type");
  const textTypes = /* @__PURE__ */ new Set([
    "image/svg",
    "application/xml",
    "application/xhtml",
    "application/html"
  ]);
  if (!_contentType)
    return "json";
  const contentType = _contentType.split(";").shift() || "";
  if (JSON_RE.test(contentType))
    return "json";
  if (textTypes.has(contentType) || contentType.startsWith("text/"))
    return "text";
  return "blob";
}
function isJSONParsable(value) {
  try {
    JSON.parse(value);
    return true;
  } catch (error) {
    return false;
  }
}
function isJSONSerializable(value) {
  if (value === undefined)
    return false;
  const t = typeof value;
  if (t === "string" || t === "number" || t === "boolean" || t === null)
    return true;
  if (t !== "object")
    return false;
  if (Array.isArray(value))
    return true;
  if (value.buffer)
    return false;
  return value.constructor && value.constructor.name === "Object" || typeof value.toJSON === "function";
}
function jsonParse(text) {
  try {
    return JSON.parse(text);
  } catch (error) {
    return text;
  }
}
function isFunction(value) {
  return typeof value === "function";
}
function getFetch(options) {
  if (options === null || options === undefined ? undefined : options.customFetchImpl)
    return options.customFetchImpl;
  if (typeof globalThis !== "undefined" && isFunction(globalThis.fetch))
    return globalThis.fetch;
  if (typeof window !== "undefined" && isFunction(window.fetch))
    return window.fetch;
  throw new Error("No fetch implementation found");
}
function mergeHeaders(...sources) {
  const merged = {};
  for (const source of sources) {
    if (!source)
      continue;
    if (source instanceof Headers)
      source.forEach((value, key) => {
        merged[key] = value;
      });
    else {
      const entries = Array.isArray(source) ? source : Object.entries(source);
      for (const [key, value] of entries)
        if (value !== null && value !== undefined)
          merged[key] = value;
    }
  }
  return merged;
}
async function getHeaders(opts) {
  const headers = new Headers(mergeHeaders(opts === null || opts === undefined ? undefined : opts.headers, await getAuthHeader(opts)));
  if (!headers.has("content-type")) {
    const contentType = detectContentType(opts === null || opts === undefined ? undefined : opts.body);
    if (contentType)
      headers.set("content-type", contentType);
  }
  return headers;
}
function detectContentType(body) {
  if (isJSONSerializable(body))
    return "application/json";
  return null;
}
function getMediaType(headers) {
  const contentType = headers.get("content-type");
  return contentType ? contentType.split(";")[0].trim().toLowerCase() : null;
}
function getBody(options, headers) {
  const { body } = options;
  if (!body)
    return null;
  if (!isJSONSerializable(body))
    return body;
  if (typeof body === "string")
    return body;
  if (getMediaType(headers) === "application/x-www-form-urlencoded")
    return new URLSearchParams(body).toString();
  return JSON.stringify(body);
}
function getMethod(url, options) {
  if (options === null || options === undefined ? undefined : options.method)
    return options.method.toUpperCase();
  const { method } = parseMethodModifier(url);
  if (method)
    return method.toUpperCase();
  return (options === null || options === undefined ? undefined : options.body) ? "POST" : "GET";
}
function getTimeout(options, controller) {
  let abortTimeout;
  if (!(options === null || options === undefined ? undefined : options.signal) && (options === null || options === undefined ? undefined : options.timeout))
    abortTimeout = setTimeout(() => controller === null || controller === undefined ? undefined : controller.abort(), options === null || options === undefined ? undefined : options.timeout);
  return {
    abortTimeout,
    clearTimeout: () => {
      if (abortTimeout)
        clearTimeout(abortTimeout);
    }
  };
}
var ValidationError = class ValidationError extends Error {
  constructor(issues, message) {
    super(message || JSON.stringify(issues, null, 2));
    this.issues = issues;
    Object.setPrototypeOf(this, ValidationError.prototype);
  }
};
async function parseStandardSchema(schema, input) {
  const result = await schema["~standard"].validate(input);
  if (result.issues)
    throw new ValidationError(result.issues);
  return result.value;
}
function _typeof(o) {
  "@babel/helpers - typeof";
  return _typeof = typeof Symbol == "function" && typeof Symbol.iterator == "symbol" ? function(o) {
    return typeof o;
  } : function(o) {
    return o && typeof Symbol == "function" && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o;
  }, _typeof(o);
}
function toPrimitive(t, r) {
  if (_typeof(t) != "object" || !t)
    return t;
  var e = t[Symbol.toPrimitive];
  if (e !== undefined) {
    var i = e.call(t, r || "default");
    if (_typeof(i) != "object")
      return i;
    throw new TypeError("@@toPrimitive must return a primitive value.");
  }
  return (r === "string" ? String : Number)(t);
}
function toPropertyKey(t) {
  var i = toPrimitive(t, "string");
  return _typeof(i) == "symbol" ? i : i + "";
}
function _defineProperty(e, r, t) {
  return (r = toPropertyKey(r)) in e ? Object.defineProperty(e, r, {
    value: t,
    enumerable: true,
    configurable: true,
    writable: true
  }) : e[r] = t, e;
}
function ownKeys(e, r) {
  var t = Object.keys(e);
  if (Object.getOwnPropertySymbols) {
    var o = Object.getOwnPropertySymbols(e);
    r && (o = o.filter(function(r) {
      return Object.getOwnPropertyDescriptor(e, r).enumerable;
    })), t.push.apply(t, o);
  }
  return t;
}
function _objectSpread2(e) {
  for (var r = 1;r < arguments.length; r++) {
    var t = arguments[r] != null ? arguments[r] : {};
    r % 2 ? ownKeys(Object(t), true).forEach(function(r) {
      _defineProperty(e, r, t[r]);
    }) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(t)) : ownKeys(Object(t)).forEach(function(r) {
      Object.defineProperty(e, r, Object.getOwnPropertyDescriptor(t, r));
    });
  }
  return e;
}
var betterFetch = async (url, options) => {
  var _opts$signal, _options$body, _options$jsonParser;
  const { hooks, url: __url, options: opts } = await initializePlugins(url, options);
  const fetch2 = getFetch(opts);
  const controller = new AbortController;
  const signal = (_opts$signal = opts.signal) !== null && _opts$signal !== undefined ? _opts$signal : controller.signal;
  const _url = getURL$1(__url, opts);
  const headers = await getHeaders(opts);
  const body = getBody(opts, headers);
  const method = getMethod(__url, opts);
  const context = _objectSpread2(_objectSpread2({}, opts), {}, {
    url: _url,
    headers,
    body,
    method,
    signal
  });
  for (const onRequest of hooks.onRequest)
    if (onRequest) {
      const res = await onRequest(context);
      if (typeof res === "object" && res !== null)
        Object.assign(context, res);
    }
  if ("pipeTo" in context && typeof context.pipeTo === "function" || typeof (options === null || options === undefined || (_options$body = options.body) === null || _options$body === undefined ? undefined : _options$body.pipe) === "function") {
    if (!("duplex" in context))
      context.duplex = "half";
  }
  const { clearTimeout: clearTimeout2 } = getTimeout(opts, controller);
  let response = await fetch2(context.url, context);
  clearTimeout2();
  const responseContext = {
    response,
    request: context
  };
  for (const onResponse of hooks.onResponse)
    if (onResponse) {
      var _options$hookOptions;
      const r = await onResponse(_objectSpread2(_objectSpread2({}, responseContext), {}, { response: (options === null || options === undefined || (_options$hookOptions = options.hookOptions) === null || _options$hookOptions === undefined ? undefined : _options$hookOptions.cloneResponse) ? response.clone() : response }));
      if (r instanceof Response)
        response = r;
      else if (typeof r === "object" && r !== null)
        response = r.response;
    }
  if (response.ok) {
    if (!(context.method !== "HEAD"))
      return {
        data: "",
        error: null
      };
    const responseType = detectResponseType(response);
    const successContext = {
      data: null,
      response,
      request: context
    };
    if (responseType === "json" || responseType === "text") {
      var _context$jsonParser;
      const text = await response.text();
      successContext.data = await ((_context$jsonParser = context.jsonParser) !== null && _context$jsonParser !== undefined ? _context$jsonParser : jsonParse)(text);
    } else
      successContext.data = await response[responseType]();
    if (context === null || context === undefined ? undefined : context.output) {
      if (context.output && !context.disableValidation)
        successContext.data = await parseStandardSchema(context.output, successContext.data);
    }
    for (const onSuccess of hooks.onSuccess)
      if (onSuccess) {
        var _options$hookOptions2;
        await onSuccess(_objectSpread2(_objectSpread2({}, successContext), {}, { response: (options === null || options === undefined || (_options$hookOptions2 = options.hookOptions) === null || _options$hookOptions2 === undefined ? undefined : _options$hookOptions2.cloneResponse) ? response.clone() : response }));
      }
    if (options === null || options === undefined ? undefined : options.throw)
      return successContext.data;
    return {
      data: successContext.data,
      error: null
    };
  }
  const parser = (_options$jsonParser = options === null || options === undefined ? undefined : options.jsonParser) !== null && _options$jsonParser !== undefined ? _options$jsonParser : jsonParse;
  const responseText = await response.text();
  const isJSONResponse = isJSONParsable(responseText);
  const errorObject = isJSONResponse ? await parser(responseText) : null;
  const errorContext = {
    response,
    responseText,
    request: context,
    error: _objectSpread2(_objectSpread2({}, errorObject), {}, {
      status: response.status,
      statusText: response.statusText
    })
  };
  for (const onError of hooks.onError)
    if (onError) {
      var _options$hookOptions3;
      await onError(_objectSpread2(_objectSpread2({}, errorContext), {}, { response: (options === null || options === undefined || (_options$hookOptions3 = options.hookOptions) === null || _options$hookOptions3 === undefined ? undefined : _options$hookOptions3.cloneResponse) ? response.clone() : response }));
    }
  if (options === null || options === undefined ? undefined : options.retry) {
    var _options$retryAttempt;
    const retryStrategy = createRetryStrategy(options.retry);
    const _retryAttempt = (_options$retryAttempt = options.retryAttempt) !== null && _options$retryAttempt !== undefined ? _options$retryAttempt : 0;
    if (await retryStrategy.shouldAttemptRetry(_retryAttempt, response)) {
      for (const onRetry of hooks.onRetry)
        if (onRetry)
          await onRetry(responseContext);
      const delay = retryStrategy.getDelay(_retryAttempt);
      await new Promise((resolve) => setTimeout(resolve, delay));
      return await betterFetch(url, _objectSpread2(_objectSpread2({}, options), {}, { retryAttempt: _retryAttempt + 1 }));
    }
  }
  if (options === null || options === undefined ? undefined : options.throw)
    throw new BetterFetchError(response.status, response.statusText, isJSONResponse ? errorObject : responseText);
  return {
    data: null,
    error: _objectSpread2(_objectSpread2({}, errorObject), {}, {
      status: response.status,
      statusText: response.statusText
    })
  };
};
var applySchemaPlugin = (config) => ({
  id: "apply-schema",
  name: "Apply Schema",
  version: "1.0.0",
  async init(url, options) {
    var _config$plugins;
    let opts = _objectSpread2(_objectSpread2({}, options), config.query !== undefined && { query: _objectSpread2(_objectSpread2({}, config.query), options === null || options === undefined ? undefined : options.query) });
    const schema = ((_config$plugins = config.plugins) === null || _config$plugins === undefined || (_config$plugins = _config$plugins.find((plugin) => {
      var _plugin$schema;
      return ((_plugin$schema = plugin.schema) === null || _plugin$schema === undefined ? undefined : _plugin$schema.config) ? url.startsWith(plugin.schema.config.baseURL || "") || url.startsWith(plugin.schema.config.prefix || "") : false;
    })) === null || _config$plugins === undefined ? undefined : _config$plugins.schema) || config.schema;
    if (schema) {
      var _schema$config, _schema$config2;
      let urlKey = url;
      if ((_schema$config = schema.config) === null || _schema$config === undefined ? undefined : _schema$config.prefix) {
        if (urlKey.startsWith(schema.config.prefix)) {
          urlKey = urlKey.replace(schema.config.prefix, "");
          if (schema.config.baseURL)
            url = url.replace(schema.config.prefix, schema.config.baseURL);
        }
      }
      if ((_schema$config2 = schema.config) === null || _schema$config2 === undefined ? undefined : _schema$config2.baseURL) {
        if (urlKey.startsWith(schema.config.baseURL))
          urlKey = urlKey.replace(schema.config.baseURL, "");
      }
      if (urlKey.startsWith("/") && urlKey.charAt(1) === "@")
        urlKey = urlKey.substring(1);
      const keySchema = schema.schema[urlKey];
      if (keySchema) {
        var _keySchema$method;
        const { method: schemaMethod, path } = parseMethodModifier(urlKey);
        if (schemaMethod)
          url = url.slice(0, url.length - urlKey.length) + path;
        let validatedHeaders = options === null || options === undefined ? undefined : options.headers;
        if (keySchema.headers && !(options === null || options === undefined ? undefined : options.disableValidation)) {
          const normalizedHeaders = {};
          if (options === null || options === undefined ? undefined : options.headers) {
            if (options.headers instanceof Headers)
              options.headers.forEach((value, key) => {
                normalizedHeaders[key.toLowerCase()] = value;
              });
            else if (typeof options.headers === "object") {
              for (const [key, value] of Object.entries(options.headers))
                if (value !== null && value !== undefined)
                  normalizedHeaders[key.toLowerCase()] = value;
            }
          }
          const validated = await parseStandardSchema(keySchema.headers, normalizedHeaders);
          const finalHeaders = {};
          for (const [key, value] of Object.entries(validated))
            finalHeaders[key.toLowerCase()] = value;
          validatedHeaders = finalHeaders;
        }
        const method = (_keySchema$method = keySchema.method) !== null && _keySchema$method !== undefined ? _keySchema$method : schemaMethod;
        opts = _objectSpread2(_objectSpread2(_objectSpread2(_objectSpread2({}, opts), method !== undefined && { method }), keySchema.output !== undefined && { output: keySchema.output }), validatedHeaders !== undefined && { headers: validatedHeaders });
        if (!(options === null || options === undefined ? undefined : options.disableValidation)) {
          if (keySchema.query) {
            opts.query = await parseStandardSchema(keySchema.query, options === null || options === undefined ? undefined : options.query);
            if (opts.query !== null && typeof opts.query === "object") {
              const defaults = _objectSpread2({}, config.query);
              for (const key of Object.keys(defaults))
                if ((options === null || options === undefined ? undefined : options.query) && Object.prototype.hasOwnProperty.call(options.query, key))
                  defaults[key] = options.query[key];
              opts.query = _objectSpread2(_objectSpread2({}, defaults), opts.query);
            }
          }
          opts = _objectSpread2(_objectSpread2({}, opts), {}, {
            body: keySchema.input ? await parseStandardSchema(keySchema.input, options === null || options === undefined ? undefined : options.body) : options === null || options === undefined ? undefined : options.body,
            params: keySchema.params ? await parseStandardSchema(keySchema.params, options === null || options === undefined ? undefined : options.params) : options === null || options === undefined ? undefined : options.params
          });
        }
        return {
          url,
          options: opts
        };
      }
    }
    return _objectSpread2({ url }, (options !== undefined || config.query !== undefined) && { options: opts });
  }
});
var createFetch = (config) => {
  async function $fetch(url, options) {
    const opts = _objectSpread2(_objectSpread2(_objectSpread2({}, config), options), {}, {
      headers: mergeHeaders(config === null || config === undefined ? undefined : config.headers, options === null || options === undefined ? undefined : options.headers),
      plugins: [
        ...(config === null || config === undefined ? undefined : config.plugins) || [],
        applySchemaPlugin(config || {}),
        ...(options === null || options === undefined ? undefined : options.plugins) || []
      ]
    });
    if (config === null || config === undefined ? undefined : config.catchAllError)
      try {
        return await betterFetch(url, opts);
      } catch (error) {
        return {
          data: null,
          error: {
            status: 500,
            statusText: "Fetch Error",
            message: "Fetch related error. Captured by catchAllError option. See error property for more details.",
            error
          }
        };
      }
    return await betterFetch(url, opts);
  }
  return $fetch;
};

// node_modules/better-auth/dist/client/config.mjs
var resolvePublicAuthUrl = (basePath) => {
  if (typeof process === "undefined")
    return;
  const path = basePath ?? "/api/auth";
  if (process.env.NEXT_PUBLIC_AUTH_URL)
    return process.env.NEXT_PUBLIC_AUTH_URL;
  if (typeof window === "undefined") {
    if (process.env.NEXTAUTH_URL)
      try {
        return process.env.NEXTAUTH_URL;
      } catch {}
    if (process.env.VERCEL_URL)
      try {
        const protocol = process.env.VERCEL_URL.startsWith("http") ? "" : "https://";
        return `${new URL(`${protocol}${process.env.VERCEL_URL}`).origin}${path}`;
      } catch {}
  }
};
var getClientConfig = (options, loadEnv) => {
  const isCredentialsSupported = "credentials" in Request.prototype;
  const baseURL = getBaseURL(options?.baseURL, options?.basePath, undefined, loadEnv) ?? resolvePublicAuthUrl(options?.basePath) ?? "/api/auth";
  const pluginsFetchPlugins = options?.plugins?.flatMap((plugin) => plugin.fetchPlugins).filter((pl) => pl !== undefined) || [];
  const lifeCyclePlugin = {
    id: "lifecycle-hooks",
    name: "lifecycle-hooks",
    hooks: {
      onSuccess: options?.fetchOptions?.onSuccess,
      onError: options?.fetchOptions?.onError,
      onRequest: options?.fetchOptions?.onRequest,
      onResponse: options?.fetchOptions?.onResponse
    }
  };
  const { onSuccess: _onSuccess, onError: _onError, onRequest: _onRequest, onResponse: _onResponse, ...restOfFetchOptions } = options?.fetchOptions || {};
  const $fetch = createFetch({
    baseURL,
    ...isCredentialsSupported ? { credentials: "include" } : {},
    method: "GET",
    jsonParser(text) {
      if (!text)
        return null;
      return parseJSON(text, { strict: false });
    },
    customFetchImpl: fetch,
    ...restOfFetchOptions,
    plugins: [
      lifeCyclePlugin,
      ...restOfFetchOptions.plugins || [],
      ...options?.disableDefaultFetchPlugins ? [] : [redirectPlugin],
      ...pluginsFetchPlugins
    ]
  });
  const { $sessionSignal, session, broadcastSessionUpdate } = getSessionAtom($fetch, options);
  let hasHydrated = false;
  const hydrateSession = (sessionData) => {
    if (hasHydrated || sessionData === null)
      return;
    hasHydrated = true;
    hydrateSessionAtom(session, sessionData);
  };
  const plugins = options?.plugins || [];
  let pluginsActions = {};
  const pluginsAtoms = {
    $sessionSignal,
    session
  };
  const pluginPathMethods = {
    "/sign-out": "POST",
    "/revoke-sessions": "POST",
    "/revoke-other-sessions": "POST",
    "/delete-user": "POST"
  };
  const atomListeners = [{
    signal: "$sessionSignal",
    matcher(path) {
      return path === "/sign-out" || path === "/update-user" || path === "/update-session" || path === "/sign-up/email" || path === "/sign-in/email" || path === "/delete-user" || path === "/verify-email" || path === "/revoke-sessions" || path === "/revoke-session" || path === "/revoke-other-sessions" || path === "/change-email" || path === "/change-password";
    },
    callback(path) {
      if (path === "/sign-out")
        broadcastSessionUpdate("signout");
      else if (path === "/update-user" || path === "/update-session")
        broadcastSessionUpdate("updateUser");
    }
  }];
  for (const plugin of plugins) {
    if (plugin.getAtoms)
      Object.assign(pluginsAtoms, plugin.getAtoms?.($fetch));
    if (plugin.pathMethods)
      Object.assign(pluginPathMethods, plugin.pathMethods);
    if (plugin.atomListeners)
      atomListeners.push(...plugin.atomListeners);
  }
  const $store = {
    notify: (signal) => {
      pluginsAtoms[signal].set(!pluginsAtoms[signal].get());
    },
    listen: (signal, listener) => {
      pluginsAtoms[signal].subscribe(listener);
    },
    atoms: pluginsAtoms
  };
  for (const plugin of plugins)
    if (plugin.getActions)
      pluginsActions = defu(plugin.getActions?.($fetch, $store, options) ?? {}, pluginsActions);
  return {
    get baseURL() {
      return baseURL;
    },
    pluginsActions,
    pluginsAtoms,
    pluginPathMethods,
    atomListeners,
    hydrateSession,
    $sessionSignal,
    $fetch,
    $store
  };
};

// node_modules/better-auth/dist/utils/is-atom.mjs
function isAtom(value) {
  return typeof value === "object" && value !== null && "get" in value && typeof value.get === "function" && "lc" in value && typeof value.lc === "number";
}

// node_modules/@better-auth/core/dist/utils/string.mjs
function capitalizeFirstLetter(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}
var WORD_PATTERN = /[\p{Ll}\d]+|\p{Lu}+(?!\p{Ll})|\p{Lu}[\p{Ll}\d]+|\p{Lo}+/gu;
var APOSTROPHE_PATTERN = /['\u2019]/g;
function splitWords(input) {
  return input.replace(APOSTROPHE_PATTERN, "").match(WORD_PATTERN) ?? [];
}
function toKebabCase(input) {
  return splitWords(input).map((word) => word.toLowerCase()).join("-");
}

// node_modules/better-auth/dist/client/proxy.mjs
function getMethod2(path, knownPathMethods, args) {
  const method = knownPathMethods[path];
  const { fetchOptions, query: _query, ...body } = args || {};
  if (method)
    return method;
  if (fetchOptions?.method)
    return fetchOptions.method;
  if (body && Object.keys(body).length > 0)
    return "POST";
  return "GET";
}
function createDynamicPathProxy(routes, client, knownPathMethods, atoms, atomListeners) {
  function createProxy(path = []) {
    return new Proxy(function() {}, {
      get(_, prop) {
        if (typeof prop !== "string")
          return;
        if (prop === "then" || prop === "catch" || prop === "finally")
          return;
        const fullPath = [...path, prop];
        let current = routes;
        for (const segment of fullPath)
          if (current && typeof current === "object" && segment in current)
            current = current[segment];
          else {
            current = undefined;
            break;
          }
        if (typeof current === "function")
          return current;
        if (isAtom(current))
          return current;
        return createProxy(fullPath);
      },
      apply: async (_, __, args) => {
        const routePath = "/" + path.map(toKebabCase).join("/");
        const arg = args[0] || {};
        const fetchOptions = args[1] || {};
        const { query, fetchOptions: argFetchOptions, ...body } = arg;
        const options = {
          ...fetchOptions,
          ...argFetchOptions
        };
        const method = getMethod2(routePath, knownPathMethods, arg);
        return await client(routePath, {
          ...options,
          body: method === "GET" ? undefined : {
            ...body,
            ...options?.body || {}
          },
          query: query || options?.query,
          method,
          async onSuccess(context) {
            await options?.onSuccess?.(context);
            if (!atomListeners || options.disableSignal)
              return;
            const matches = atomListeners.filter((s) => s.matcher(routePath));
            if (!matches.length)
              return;
            const visited = /* @__PURE__ */ new Set;
            for (const match of matches) {
              const signal = atoms[match.signal];
              if (!signal)
                return;
              if (visited.has(match.signal))
                continue;
              visited.add(match.signal);
              const val = signal.get();
              setTimeout(() => {
                signal.set(!val);
              }, 10);
              match.callback?.(routePath);
            }
          }
        });
      }
    });
  }
  return createProxy();
}

// node_modules/better-auth/dist/client/vanilla.mjs
function createAuthClient(options) {
  const { pluginPathMethods, pluginsActions, pluginsAtoms, hydrateSession, $fetch, atomListeners, $store } = getClientConfig(options);
  const resolvedHooks = {};
  for (const [key, value] of Object.entries(pluginsAtoms))
    resolvedHooks[`use${capitalizeFirstLetter(key)}`] = value;
  return createDynamicPathProxy({
    ...pluginsActions,
    ...resolvedHooks,
    hydrateSession,
    $fetch,
    $store
  }, $fetch, pluginPathMethods, pluginsAtoms, atomListeners);
}
// node_modules/better-auth/dist/plugins/email-otp/error-codes.mjs
var EMAIL_OTP_ERROR_CODES = defineErrorCodes({
  OTP_EXPIRED: "OTP expired",
  INVALID_OTP: "Invalid OTP",
  TOO_MANY_ATTEMPTS: "Too many attempts"
});

// node_modules/better-auth/dist/plugins/email-otp/client.mjs
var emailOTPClient = () => {
  return {
    id: "email-otp",
    version: PACKAGE_VERSION,
    $InferServerPlugin: {},
    atomListeners: [{
      matcher: (path) => path === "/email-otp/verify-email" || path === "/sign-in/email-otp" || path === "/email-otp/request-email-change",
      signal: "$sessionSignal"
    }],
    $ERROR_CODES: EMAIL_OTP_ERROR_CODES
  };
};
// src/features/auth/scripts/auth-client.ts
var account = document.querySelector("[data-js-account]");
var sessionId = account?.dataset.sessionId;
var userUpdatedAt = account?.dataset.userUpdatedAt;
var authClient = createAuthClient({
  fetchOptions: {
    headers: {
      ...sessionId && { "x-account-session": sessionId },
      ...userUpdatedAt && {
        "x-account-user-updated-at": userUpdatedAt
      }
    }
  },
  plugins: [emailOTPClient()]
});

// src/lib/try-catch/index.ts
async function tryCatchAsync(fn) {
  try {
    const data = await fn();
    return { data, error: null };
  } catch (error) {
    return { data: null, error: toError(error) };
  }
}
function tryCatchSync(fn) {
  try {
    const data = fn();
    return { data, error: null };
  } catch (error) {
    return { data: null, error: toError(error) };
  }
}
function toError(error) {
  if (error instanceof Error)
    return error;
  return new Error(String(error));
}

// src/features/auth/scripts/submit.ts
async function submitAsync(root, action, failureMessage, unavailableMessage = "Service unavailable. Please try again.") {
  if (root.ariaBusy === "true")
    return null;
  const alert = root.querySelector('[role="alert"]');
  const buttons = root.querySelectorAll("button:enabled");
  const pendingForms = root.querySelectorAll('form[aria-busy="true"]:not([inert])');
  alert.textContent = "";
  root.ariaBusy = "true";
  for (const button of buttons)
    button.disabled = true;
  for (const form of pendingForms)
    form.inert = true;
  const { data: response, error } = await tryCatchAsync(action);
  root.ariaBusy = "false";
  for (const button of buttons)
    button.disabled = false;
  for (const form of pendingForms)
    form.inert = false;
  if (error) {
    alert.textContent = "Check your connection and try again.";
    return null;
  }
  if (response.error) {
    const { status, code } = response.error;
    if (code === "SESSION_CHANGED") {
      location.reload();
      return null;
    }
    if (code === "INVALID_EMAIL")
      alert.textContent = "Enter a valid email address.";
    else if (status === 429)
      alert.textContent = "Too many requests. Please wait a minute and try again.";
    else if (status === 401 || code === "SESSION_EXPIRED" || code === "SESSION_NOT_FRESH")
      alert.textContent = "Sign out and sign in again to continue.";
    else if (status >= 500)
      alert.textContent = unavailableMessage;
    else
      alert.textContent = failureMessage;
    return null;
  }
  return response.data;
}

// src/features/auth/scripts/account.ts
async function initAccountAsync() {
  const root = document.querySelector("[data-js-account]");
  if (!root)
    return;
  let signOutPromise;
  root.querySelector("#sign-out").onclick = () => {
    signOutPromise = signOutAsync(root);
  };
  const sessions = await submitAsync(root.querySelector("#session-list"), () => authClient.listSessions(), "Could not load sessions. Reload to retry.");
  if (signOutPromise && await signOutPromise)
    return;
  const signOutAll = root.querySelector("#sign-out-all");
  const signOutOthers = root.querySelector("#sign-out-others");
  const deleteAccount = root.querySelector("#delete-account");
  signOutAll.disabled = false;
  signOutOthers.disabled = false;
  deleteAccount.disabled = false;
  signOutAll.onclick = async () => {
    const revokeResult = await submitAsync(root, () => authClient.revokeSessions(), "Could not sign out everywhere.");
    if (revokeResult)
      location.replace("/sign-in");
  };
  signOutOthers.onclick = async () => {
    const revokeResult = await submitAsync(root, () => authClient.revokeOtherSessions(), "Could not sign out other sessions.");
    if (!revokeResult)
      return;
    for (const row of root.querySelectorAll("#sessions li:has(button)"))
      row.remove();
  };
  deleteAccount.onclick = async () => {
    if (!confirm("Permanently delete your account and sign out everywhere? This cannot be undone."))
      return;
    const deleteResult = await submitAsync(root, () => authClient.deleteUser({}), "Could not delete account. Sign in again and retry.");
    if (deleteResult)
      location.replace("/sign-in");
  };
  if (sessions)
    renderSessions(root, sessions);
}
async function signOutAsync(root) {
  const signOutResult = await submitAsync(root, () => authClient.signOut(), "Could not sign out. Please try again.");
  if (!signOutResult)
    return false;
  location.replace("/sign-in");
  return true;
}
function renderSessions(root, sessions) {
  const list = root.querySelector("#sessions");
  for (const session of sessions) {
    const row = document.createElement("li");
    row.className = "flex flex-col items-start gap-1 wrap-anywhere";
    const startTimeLabel = new Date(session.createdAt).toLocaleString();
    const isCurrentSession = session.id === root.dataset.sessionId;
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = isCurrentSession ? `Current session · ${startTimeLabel}` : `Signed in · ${startTimeLabel}`;
    details.append(summary, session.userAgent || "Unknown browser");
    row.append(details);
    if (!isCurrentSession) {
      const button = document.createElement("button");
      button.className = "border px-2 py-1";
      button.textContent = "Sign out this session";
      button.onclick = async () => {
        const revokeResult = await submitAsync(root, () => authClient.revokeSession({ token: session.token }), "Could not sign out this session.");
        if (revokeResult)
          row.remove();
      };
      row.append(button);
    }
    list.append(row);
  }
}

// src/features/auth/scripts/change-email.ts
function initChangeEmail() {
  const form = document.querySelector("[data-js-change-email]");
  if (!form)
    return;
  const newEmailInput = form.querySelector("#new-email");
  const codeInput = form.querySelector("#email-code");
  const label = form.querySelector("#code-label");
  const help = form.querySelector("#change-help");
  const button = form.querySelector("button");
  button.disabled = false;
  const currentEmail = document.querySelector("#current-email").textContent;
  let step = "start";
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (form.ariaBusy === "true")
      return;
    const newEmail = newEmailInput.value.trim();
    const otp = codeInput.value;
    if (newEmail.toLowerCase() === currentEmail.toLowerCase()) {
      form.querySelector('[role="alert"]').textContent = "Enter a different address.";
      return;
    }
    if (step === "start") {
      const sendResult = await submitAsync(form, () => authClient.emailOtp.sendVerificationOtp({
        email: currentEmail,
        type: "email-verification"
      }), "Could not send a verification code. Please try again.");
      if (!sendResult)
        return;
      step = "current";
      label.hidden = false;
      label.textContent = "Current email code";
      codeInput.hidden = false;
      codeInput.disabled = false;
      form.querySelector("#restart").hidden = false;
      help.textContent = "Check your current inbox. Codes expire after 5 minutes.";
      button.textContent = "Send code to new email";
      codeInput.focus();
      return;
    }
    if (step === "current") {
      newEmailInput.readOnly = true;
      const requestResult = await submitAsync(form, () => authClient.emailOtp.requestEmailChange({ newEmail, otp }), "Check the code or start over to request another.", "Could not send the new code. Start over to verify your current address again.");
      if (!requestResult) {
        newEmailInput.readOnly = false;
        codeInput.select();
        return;
      }
      step = "new";
      newEmailInput.value = newEmail;
      label.textContent = "New email code";
      help.textContent = "Check your new inbox. If the address is already in use, no code will arrive.";
      button.textContent = "Confirm email change";
      codeInput.value = "";
      codeInput.focus();
      return;
    }
    const changeResult = await submitAsync(form, () => authClient.emailOtp.changeEmail({ newEmail, otp }), "Could not change email. Check the code or start over with a different address.");
    if (changeResult)
      location.reload();
  };
}

// src/features/auth/scripts/sign-in.ts
function initSignIn() {
  const root = document.querySelector("[data-js-sign-in]");
  if (!root)
    return;
  const emailForm = root.querySelector("#email-form");
  const codeForm = root.querySelector("#code-form");
  const emailInput = root.querySelector("#email");
  const codeInput = root.querySelector("#otp");
  const resendButton = root.querySelector("#resend");
  emailForm.querySelector("button").disabled = false;
  let email = "";
  emailForm.onsubmit = async (event) => {
    event.preventDefault();
    const to = emailInput.value;
    const sendResult = await sendCodeAsync(root, to);
    if (!sendResult)
      return;
    email = to;
    root.querySelector("#recipient").textContent = email;
    emailForm.hidden = true;
    codeForm.hidden = false;
    codeInput.focus();
  };
  resendButton.onclick = async () => {
    const sendResult = await sendCodeAsync(root, email);
    if (!sendResult)
      return;
    codeInput.value = "";
    codeInput.focus();
  };
  codeForm.onsubmit = async (event) => {
    event.preventDefault();
    const otp = codeInput.value;
    const signInResult = await submitAsync(root, () => authClient.signIn.emailOtp({ email, otp }), "Invalid or expired code. Try again or request a new code.");
    if (!signInResult) {
      codeInput.value = "";
      codeInput.focus();
      return;
    }
    location.replace("/account");
  };
}
function sendCodeAsync(root, email) {
  return submitAsync(root, () => authClient.emailOtp.sendVerificationOtp({ email, type: "sign-in" }), "Could not send a code. Check the email address and try again.", "Could not send a code. Request another code before signing in.");
}

// src/features/counter/scripts/fetch-count.ts
function initFetchCount() {
  const root = document.querySelector("[data-js-fetch-count]");
  const button = root?.querySelector("button");
  const output = root?.querySelector("output");
  if (!button || !output)
    return;
  button.addEventListener("click", async () => {
    button.disabled = true;
    output.textContent = "Fetching JSON…";
    const { data, error } = await fetchCountJsonAsync();
    output.textContent = error ? "Could not fetch the count." : data;
    button.disabled = false;
  });
}
async function fetchCountJsonAsync() {
  const { data: response, error } = await tryCatchAsync(() => fetch("/api/count", { cache: "no-store" }));
  if (error)
    return { data: null, error };
  if (!response.ok) {
    const error = new Error(`Count request failed with HTTP ${response.status}.`);
    return { data: null, error };
  }
  const { data: countJson, error: parseError } = await tryCatchAsync(async () => {
    const body = await response.json();
    return JSON.stringify(body);
  });
  if (parseError)
    return { data: null, error: parseError };
  return { data: countJson, error: null };
}

// src/features/images/supported-images.ts
var imageFormats = [
  {
    format: "png",
    extension: "png",
    matchesHeader: (header) => header.startsWith(`PNG\r
\x1A
`)
  },
  {
    format: "jpeg",
    extension: "jpg",
    matchesHeader: (header) => header.startsWith("ÿØÿ")
  },
  {
    format: "webp",
    extension: "webp",
    matchesHeader: (header) => header.startsWith("RIFF") && header.slice(8, 12) === "WEBP"
  }
];
var imageFormatLabel = "PNG, JPEG or WebP";
var invalidImageMessage = `Choose a valid ${imageFormatLabel}.`;
function findImageFormatForFilename(filename) {
  const suffix = filename.match(/\.([^.]+)$/)?.[1]?.toLowerCase();
  return imageFormats.find(({ format, extension }) => suffix === extension || suffix === format);
}

// src/features/images/scripts/process-image.ts
var maxEdgePx = 1920;
var quality = 0.85;
async function processImageAsync(file) {
  const fileFormat = findImageFormatForFilename(file.name);
  if (!fileFormat)
    return { data: null, error: invalidImageMessage };
  const { data: image, error: decodeError } = await tryCatchAsync(async () => {
    const bytes = await file.slice(0, 12).arrayBuffer();
    const header = String.fromCharCode(...new Uint8Array(bytes));
    if (!fileFormat.matchesHeader(header))
      return null;
    return decodeImageAsync(file);
  });
  if (decodeError || !image) {
    return { data: null, error: invalidImageMessage };
  }
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  const original = { width, height, format: fileFormat.format };
  const longestEdgePx = Math.max(width, height);
  if (longestEdgePx <= maxEdgePx) {
    return {
      data: { original, preview: image, upload: file },
      error: null
    };
  }
  const scale = maxEdgePx / longestEdgePx;
  const { data, error } = await tryCatchAsync(async () => {
    const canvas = new OffscreenCanvas(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
    const context = canvas.getContext("2d");
    if (!context)
      return null;
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const type = `image/${fileFormat.format}`;
    const blob = await canvas.convertToBlob({ type, quality });
    const name = blob.type === type ? file.name : file.name.replace(/\.[^.]+$/, ".png");
    const upload = new File([blob], name, { type: blob.type });
    const preview = await decodeImageAsync(upload);
    return { original, preview, upload };
  });
  if (error || !data) {
    return {
      data: null,
      error: "Could not resize this image. Try a smaller one."
    };
  }
  return { data, error: null };
}
async function decodeImageAsync(file) {
  const image = new Image;
  const url = URL.createObjectURL(file);
  try {
    image.src = url;
    await image.decode();
  } finally {
    URL.revokeObjectURL(url);
  }
  return image;
}

// src/features/images/scripts/image-preview.ts
var formSelector = "form[data-js-image-preview]";
function initImagePreview() {
  const form = document.querySelector(formSelector);
  if (!form)
    return;
  if (!("htmx" in window)) {
    form.querySelector('[role="status"]').textContent = "";
    const error = form.querySelector('[role="alert"]');
    error.textContent = "Image upload is unavailable. Reload the page to try again.";
    error.hidden = false;
    form.addEventListener("submit", (event) => event.preventDefault());
    return;
  }
  initUploadForm(form);
  document.addEventListener("htmx:after:init", ({ target }) => {
    if (target instanceof HTMLFormElement && target.matches(formSelector)) {
      initUploadForm(target);
    }
  });
}
function initUploadForm(form) {
  const picker = form.querySelector('input[type="file"]');
  if (!picker.disabled)
    return;
  const error = form.querySelector('[role="alert"]');
  const status = form.querySelector('[role="status"]');
  const preview = form.querySelector("[data-js-image-preview-output]");
  const picture = preview.querySelector("[data-js-picture]");
  const originalInfo = preview.querySelector("[data-js-original]");
  const processedInfo = preview.querySelector("[data-js-processed]");
  let selectionId = 0;
  let upload;
  picker.disabled = false;
  status.textContent = "";
  form.addEventListener("formdata", ({ formData }) => {
    if (upload)
      formData.set("image", upload);
  });
  form.addEventListener("htmx:config:request", (event) => {
    if (!upload)
      return event.preventDefault();
    error.hidden = true;
  });
  form.addEventListener("htmx:error", () => {
    error.textContent = "Could not confirm the upload. Reload to check the gallery before trying again.";
    error.hidden = false;
  });
  picker.addEventListener("change", async () => {
    const currentSelectionId = ++selectionId;
    upload = undefined;
    preview.hidden = true;
    picture.replaceChildren();
    error.hidden = true;
    status.textContent = "";
    const file = picker.files?.[0];
    if (!file)
      return;
    status.textContent = "Processing image…";
    const { data, error: processingError } = await processImageAsync(file);
    if (selectionId !== currentSelectionId)
      return;
    status.textContent = "";
    if (!data) {
      picker.value = "";
      error.textContent = processingError;
      error.hidden = false;
      return;
    }
    const { original, preview: image } = data;
    upload = data.upload;
    image.alt = "Selected image preview";
    picture.replaceChildren(image);
    const format = upload === file ? original.format : upload.type.slice("image/".length);
    originalInfo.textContent = describeImage(original.width, original.height, file.size, original.format);
    processedInfo.textContent = describeImage(image.naturalWidth, image.naturalHeight, upload.size, format);
    status.textContent = upload === file ? "No resize needed. Original file and metadata will be uploaded." : `${describeChange(file.size, upload.size)} Only the resized still image will be uploaded.`;
    preview.hidden = false;
  });
}
function describeImage(width, height, sizeBytes, format) {
  return `${width} × ${height} · ${formatSize(sizeBytes)} · ${format.toUpperCase()}`;
}
function formatSize(sizeBytes) {
  if (sizeBytes < 1000)
    return `${sizeBytes} B`;
  if (sizeBytes < 1e6)
    return `${(sizeBytes / 1000).toFixed(1)} kB`;
  return `${(sizeBytes / 1e6).toFixed(2)} MB`;
}
function describeChange(originalBytes, processedBytes) {
  const change = Math.round(100 * (processedBytes / originalBytes - 1));
  if (change === -100)
    return "Over 99% smaller.";
  if (change === 0)
    return "About the same size.";
  return `${Math.abs(change)}% ${change < 0 ? "smaller" : "larger"}.`;
}

// src/features/prefetch/scripts/prefetch.ts
var hoverDelayMs = 80;
function initPrefetch() {
  const hintedUrls = new Set;
  const links = document.querySelectorAll("a[data-js-prefetch]");
  for (const link of links) {
    let timer;
    link.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "mouse" || event.buttons)
        return;
      timer = window.setTimeout(() => prefetch(link), hoverDelayMs);
    });
    link.addEventListener("pointerleave", () => clearTimeout(timer));
    link.addEventListener("pointerdown", () => clearTimeout(timer));
  }
  function prefetch(link) {
    if (link.origin !== location.origin || hintedUrls.has(link.href))
      return;
    const hint = document.createElement("link");
    hint.rel = "prefetch";
    hint.href = link.href;
    document.head.append(hint);
    hintedUrls.add(link.href);
  }
}

// src/features/prefetch/scripts/refresh-on-restore.ts
function initRefreshOnRestore() {
  const page = document.querySelector("[data-js-refresh-on-restore]");
  if (!page)
    return;
  window.addEventListener("pagehide", (event) => {
    if (event.persisted)
      page.style.visibility = "hidden";
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted)
      location.reload();
  });
}

// src/features/realtime/scripts/realtime.ts
function initRealtime() {
  const room = document.querySelector("[data-js-realtime]");
  const clientKey = room?.dataset.jsClientKey;
  const list = room?.querySelector("ol");
  const status = room?.querySelector("output");
  const form = room?.querySelector("form");
  const input = form?.querySelector("input");
  const button = form?.querySelector("button");
  const alert = room?.querySelector("p[role=alert]");
  if (!room || !clientKey || !list || !status)
    return;
  if (!form || !input || !button || !alert)
    return;
  const transport = room.dataset.jsRealtime;
  let session;
  let socket;
  let connected = false;
  const connect = () => {
    session = new AbortController;
    const { signal } = session;
    const receive = (messages) => {
      if (signal.aborted)
        return;
      renderMessages(list, messages);
      if (!connected)
        status.textContent = "Connected";
      connected = true;
      button.disabled = input.readOnly;
    };
    const disconnected = () => {
      connected = false;
      status.textContent = "Reconnecting…";
      button.disabled = true;
    };
    const receiveSnapshot = (event) => {
      const { data, error } = tryCatchSync(() => JSON.parse(event.data));
      if (error || !Array.isArray(data)) {
        alert.textContent = "Unexpected response from the server.";
        return;
      }
      receive(data);
    };
    if (transport === "polling") {
      startPolling(signal, receive, disconnected);
    } else if (transport === "sse") {
      const events = new EventSource("/api/realtime/events");
      events.onmessage = receiveSnapshot;
      events.onerror = () => {
        if (signal.aborted)
          return;
        disconnected();
        if (events.readyState === EventSource.CLOSED)
          retry();
      };
      signal.addEventListener("abort", () => events.close());
    } else if (transport === "websocket") {
      const url = new URL("/api/realtime/websocket", location.href);
      url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
      const connection = new WebSocket(url);
      socket = connection;
      connection.onmessage = receiveSnapshot;
      connection.onclose = () => {
        if (signal.aborted)
          return;
        disconnected();
        retry();
      };
      signal.addEventListener("abort", () => connection.close());
    }
    function retry() {
      const timer = window.setTimeout(connect, 3000);
      signal.addEventListener("abort", () => clearTimeout(timer));
    }
  };
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (button.disabled)
      return;
    const text = input.value.trim();
    if (!text) {
      alert.textContent = "Enter a message.";
      return;
    }
    const body = JSON.stringify({ clientKey, text });
    alert.textContent = "";
    if (transport === "websocket") {
      const connection = socket;
      if (connection?.readyState !== WebSocket.OPEN) {
        alert.textContent = "Wait for the connection and try again.";
        return;
      }
      const { error } = tryCatchSync(() => connection.send(body));
      if (error) {
        alert.textContent = "Could not send the message.";
        return;
      }
    } else {
      input.readOnly = true;
      button.disabled = true;
      const { data: response, error } = await tryCatchAsync(() => fetch("/api/realtime/messages", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
        signal: AbortSignal.any([
          session.signal,
          AbortSignal.timeout(1e4)
        ])
      }));
      input.readOnly = false;
      button.disabled = !connected;
      if (error || !response.ok) {
        alert.textContent = "Could not confirm your message. Check the room before trying again.";
        return;
      }
    }
    input.value = "";
    input.focus();
  });
  connect();
  window.addEventListener("pagehide", () => {
    session.abort();
    connected = false;
    button.disabled = true;
    status.textContent = "Connecting…";
  });
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted)
      return;
    connect();
  });
}
function startPolling(signal, receive, disconnected) {
  let timer = window.setTimeout(pollAsync, 0);
  signal.addEventListener("abort", () => clearTimeout(timer));
  async function pollAsync() {
    const { data, error } = await tryCatchAsync(async () => {
      const response = await fetch("/api/realtime/messages", {
        signal: AbortSignal.any([signal, AbortSignal.timeout(1e4)])
      });
      if (!response.ok)
        return null;
      return response.json();
    });
    if (signal.aborted)
      return;
    if (error || !Array.isArray(data))
      disconnected();
    else
      receive(data);
    timer = window.setTimeout(pollAsync, 3000);
  }
}
function renderMessages(list, messages) {
  const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight <= 1;
  const messageIds = new Set(messages.map((message) => message.id));
  for (const row of Array.from(list.children)) {
    if (!messageIds.has(row.id))
      row.remove();
  }
  for (const message of messages) {
    if (document.getElementById(message.id))
      continue;
    const row = document.createElement("li");
    row.id = message.id;
    row.className = "wrap-anywhere";
    const time = document.createElement("time");
    time.className = "text-sm tabular-nums";
    time.dateTime = message.sentAt;
    time.textContent = new Date(message.sentAt).toLocaleTimeString([], {
      hourCycle: "h23"
    });
    const author = document.createElement("strong");
    author.textContent = message.author;
    row.append(time, " ", author, ": ", message.text);
    list.append(row);
  }
  if (atBottom)
    list.scrollTop = list.scrollHeight;
}

// src/frontend/scripts/index.ts
initFetchCount();
initImagePreview();
initSignIn();
initChangeEmail();
initPrefetch();
initRefreshOnRestore();
initRealtime();
await initAccountAsync();
