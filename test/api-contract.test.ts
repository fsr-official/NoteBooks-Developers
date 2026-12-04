import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };
type JsonObject = Record<string, JsonValue>;

const testDirectory = path.dirname(fileURLToPath(import.meta.url));
const apiDirectory = path.resolve(testDirectory, "../src/api/v1");
const contract = JSON.parse(readFileSync(path.join(apiDirectory, "openapi.json"), "utf8")) as Record<string, any>;

const fixtureSchemas = {
  "audit-event": "AuditEventPage",
  bundle: "BundleDocument",
  catalog: "CatalogPage",
  "chapter-bundle-v3": "ChapterBundleDocument",
  "client-key": "ClientKeyMetadata",
  "client-registry": "ClientPage",
  error: "ErrorEnvelope",
  "desmos-script": "DesmosScriptDocument",
  "feature-flags": "FeatureFlags",
  me: "Me",
  note: "NoteDocument",
  progress: "UserProgress",
  "public-index-repositories": "PublicRepositoryIndex",
  "public-index-commerce-tree": "PublicTreeIndex",
  "public-mdx": "PublicMdxRenderResponse",
  "page-view-success": "PageViewRequest",
  settings: "UserSettings",
  "usage-page": "UsagePage",
} as const;

const requiredOperations: Record<string, string[]> = {
  "/catalog": ["get"],
  "/notes/{id}": ["get"],
  "/bundles/{id}": ["get"],
  "/chapter-bundles/{id}": ["get"],
  "/desmos/{kind}": ["get"],
  "/media/{path}": ["get"],
  "/health": ["get"],
  "/version": ["get"],
  "/me": ["get"],
  "/me/progress": ["get", "put"],
  "/me/settings": ["get", "put"],
  "/admin/clients": ["get", "post"],
  "/admin/clients/{clientId}": ["get", "patch"],
  "/admin/clients/{clientId}/controls": ["put"],
  "/admin/clients/{clientId}/keys/rotate": ["post"],
  "/admin/clients/{clientId}/keys/{keyId}/revoke": ["post"],
  "/admin/usage": ["get"],
  "/admin/errors": ["get"],
  "/admin/audit": ["get"],
  "/admin/feature-flags": ["get", "put"],
  "/ai/chat": ["post"],
  "/chat/{room}/messages": ["get", "post"],
  "/auth/rate-limit": ["post"],
  "/me/profile": ["patch"],
  "/me/session": ["post"],
  "/me/ai-usage": ["get"],
  "/me/email-change/verification": ["post"],
  "/public-indexes/repositories": ["get"],
  "/public-indexes/{group}/tree": ["get"],
  "/public-content": ["get"],
  "/public-mdx": ["get"],
  "/public-media": ["get", "head"],
  "/telemetry/page-view": ["post"],
};

function resolveReference(reference: string): unknown {
  if (!reference.startsWith("#/")) {
    throw new Error(`Expected an internal JSON pointer, got ${reference}`);
  }

  return reference
    .slice(2)
    .split("/")
    .map((part) => part.replace(/~1/g, "/").replace(/~0/g, "~"))
    .reduce<unknown>((current, part) => {
      if (current === null || typeof current !== "object" || !Object.hasOwn(current, part)) {
        throw new Error(`Unresolved OpenAPI reference: ${reference}`);
      }
      return (current as Record<string, unknown>)[part];
    }, contract);
}

function collectReferences(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(collectReferences);
  if (value === null || typeof value !== "object") return [];

  const record = value as Record<string, unknown>;
  const ownReference = typeof record.$ref === "string" ? [record.$ref] : [];
  return [...ownReference, ...Object.values(record).flatMap(collectReferences)];
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function matchesType(value: unknown, type: string): boolean {
  switch (type) {
    case "null": return value === null;
    case "object": return isObject(value);
    case "array": return Array.isArray(value);
    case "string": return typeof value === "string";
    case "boolean": return typeof value === "boolean";
    case "integer": return typeof value === "number" && Number.isInteger(value);
    case "number": return typeof value === "number" && Number.isFinite(value);
    default: return true;
  }
}

function canonicalJson(value: JsonValue): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;

  const entries = Object.entries(value).sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0);
  return `{${entries.map(([key, child]) => `${JSON.stringify(key)}:${canonicalJson(child)}`).join(",")}}`;
}

function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function validateAgainstSchema(
  value: unknown,
  schema: Record<string, any>,
  location: string,
): string[] {
  const issues: string[] = [];

  if (typeof schema.$ref === "string") {
    issues.push(...validateAgainstSchema(value, resolveReference(schema.$ref) as Record<string, any>, location));
  }

  if (Array.isArray(schema.allOf)) {
    for (const part of schema.allOf) {
      issues.push(...validateAgainstSchema(value, part, location));
    }
  }

  if (Array.isArray(schema.oneOf)) {
    const matchingBranches = schema.oneOf.filter(
      (part: Record<string, any>) => validateAgainstSchema(value, part, location).length === 0,
    );
    if (matchingBranches.length !== 1) {
      issues.push(`${location} must match exactly one oneOf branch; matched ${matchingBranches.length}`);
    }
  }

  if (Array.isArray(schema.anyOf)) {
    const matchingBranches = schema.anyOf.filter(
      (part: Record<string, any>) => validateAgainstSchema(value, part, location).length === 0,
    );
    if (matchingBranches.length === 0) {
      issues.push(`${location} must match at least one anyOf branch`);
    }
  }

  if (schema.if) {
    const conditionMatches = validateAgainstSchema(value, schema.if, location).length === 0;
    const conditionalSchema = conditionMatches ? schema.then : schema.else;
    if (conditionalSchema) {
      issues.push(...validateAgainstSchema(value, conditionalSchema, location));
    }
  }

  const allowedTypes = Array.isArray(schema.type) ? schema.type : schema.type ? [schema.type] : [];
  if (allowedTypes.length > 0 && !allowedTypes.some((type: string) => matchesType(value, type))) {
    issues.push(`${location} must be ${allowedTypes.join(" or ")}`);
    return issues;
  }

  if (Object.hasOwn(schema, "const") && value !== schema.const) {
    issues.push(`${location} must equal its schema const`);
  }
  if (Array.isArray(schema.enum) && !schema.enum.includes(value)) {
    issues.push(`${location} must be one of its schema enum values`);
  }

  if (typeof value === "string") {
    if (typeof schema.pattern === "string" && !new RegExp(schema.pattern).test(value)) {
      issues.push(`${location} does not match ${schema.pattern}`);
    }
    if (typeof schema.minLength === "number" && value.length < schema.minLength) {
      issues.push(`${location} is shorter than minLength ${schema.minLength}`);
    }
    if (typeof schema.maxLength === "number" && value.length > schema.maxLength) {
      issues.push(`${location} is longer than maxLength ${schema.maxLength}`);
    }
    if (schema.format === "date-time" && Number.isNaN(Date.parse(value))) {
      issues.push(`${location} is not a parseable date-time`);
    }
    if (schema.format === "uuid" && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
      issues.push(`${location} is not a UUID`);
    }
    if (schema.contentEncoding === "base64" && Buffer.from(value, "base64").toString("base64") !== value) {
      issues.push(`${location} is not canonical base64`);
    }
  }

  if (typeof value === "number") {
    if (typeof schema.minimum === "number" && value < schema.minimum) issues.push(`${location} is below minimum`);
    if (typeof schema.maximum === "number" && value > schema.maximum) issues.push(`${location} is above maximum`);
  }

  if (Array.isArray(value)) {
    if (typeof schema.minItems === "number" && value.length < schema.minItems) issues.push(`${location} has too few items`);
    if (typeof schema.maxItems === "number" && value.length > schema.maxItems) issues.push(`${location} has too many items`);
    if (schema.uniqueItems === true && new Set(value.map((item) => JSON.stringify(item))).size !== value.length) {
      issues.push(`${location} contains duplicate items`);
    }
    if (schema.items) {
      value.forEach((item, index) => {
        issues.push(...validateAgainstSchema(item, schema.items, `${location}[${index}]`));
      });
    }
  }

  if (isObject(value)) {
    for (const required of schema.required ?? []) {
      if (!Object.hasOwn(value, required)) issues.push(`${location}.${required} is required`);
    }

    const properties = schema.properties ?? {};
    for (const [name, propertySchema] of Object.entries(properties)) {
      if (Object.hasOwn(value, name)) {
        issues.push(...validateAgainstSchema(value[name], propertySchema as Record<string, any>, `${location}.${name}`));
      }
    }

    if (schema.additionalProperties === false) {
      for (const name of Object.keys(value)) {
        if (!Object.hasOwn(properties, name)) issues.push(`${location}.${name} is not allowed`);
      }
    } else if (isObject(schema.additionalProperties)) {
      for (const [name, propertyValue] of Object.entries(value)) {
        if (!Object.hasOwn(properties, name)) {
          issues.push(...validateAgainstSchema(propertyValue, schema.additionalProperties, `${location}.${name}`));
        }
      }
    }

    if (schema.propertyNames) {
      for (const name of Object.keys(value)) {
        issues.push(...validateAgainstSchema(name, schema.propertyNames, `${location} property name`));
      }
    }
  }

  return issues;
}

function loadFixture(name: string): JsonValue {
  return JSON.parse(readFileSync(path.join(apiDirectory, "fixtures", `${name}.json`), "utf8")) as JsonValue;
}

function getOperation(pathname: string, method: string): Record<string, any> {
  return contract.paths[pathname][method];
}

function getParameter(operation: Record<string, any>, name: string): Record<string, any> {
  const parameter = operation.parameters
    ?.map((item: Record<string, any>) => item.$ref ? resolveReference(item.$ref) : item)
    .find((item: Record<string, any>) => item.name === name);
  if (!parameter) throw new Error(`Missing OpenAPI parameter: ${name}`);
  return parameter;
}

function getRequestSchema(operation: Record<string, any>): Record<string, any> {
  const reference = operation.requestBody.content["application/json"].schema.$ref as string;
  return resolveReference(reference) as Record<string, any>;
}

function getResponseSchema(
  operation: Record<string, any>,
  status: string,
): Record<string, any> {
  const reference = operation.responses[status].content["application/json"].schema.$ref as string;
  return resolveReference(reference) as Record<string, any>;
}

function expectStrictObjectSchema(
  schema: Record<string, any>,
  properties: string[],
  required: string[] = properties,
): void {
  expect(schema.type).toBe("object");
  expect(schema.additionalProperties).toBe(false);
  expect(Object.keys(schema.properties).sort()).toEqual([...properties].sort());
  expect(schema.required ?? []).toEqual(required);
}

function hasSecurityRequirement(
  operation: Record<string, any>,
  requiredSchemes: string[],
): boolean {
  const security = operation.security ?? contract.security ?? [];
  return security.some((requirement: Record<string, unknown>) =>
    requiredSchemes.every((scheme) => Object.hasOwn(requirement, scheme)),
  );
}

describe("canonical v1 OpenAPI contract", () => {
  it("uses resolvable local references throughout the contract", () => {
    expect(contract.openapi).toBe("3.1.0");
    const references = collectReferences(contract);
    expect(references.length).toBeGreaterThan(0);
    for (const reference of references) {
      expect(resolveReference(reference), reference).toBeDefined();
    }
  });

  it("publishes the accepted content, user, and administration operations", () => {
    const operationIds = new Set<string>();

    for (const [pathname, methods] of Object.entries(requiredOperations)) {
      expect(contract.paths[pathname], pathname).toBeDefined();
      for (const method of methods) {
        const operation = getOperation(pathname, method);
        expect(operation, `${method.toUpperCase()} ${pathname}`).toBeDefined();
        expect(operation.operationId, `${method.toUpperCase()} ${pathname} operationId`).toBeTruthy();
        expect(operationIds.has(operation.operationId), `${operation.operationId} must be unique`).toBe(false);
        operationIds.add(operation.operationId);
      }
    }
  });

  it("does not treat a public client identifier or CORS as private-route authentication", () => {
    const schemes = contract.components.securitySchemes;
    expect(schemes.ClientId).toMatchObject({ type: "apiKey", in: "header", name: "X-Client-ID" });
    expect(schemes.ClientId.description).toMatch(/not a credential|never a secret/i);
    expect(schemes.UserBearer).toMatchObject({ type: "http", scheme: "bearer" });
    expect(schemes.AdminBearer).toMatchObject({ type: "http", scheme: "bearer" });
    expect(contract.security).toEqual([{ ClientId: [] }]);

    for (const pathname of Object.keys(contract.paths)) {
      for (const [method, operation] of Object.entries(contract.paths[pathname] as Record<string, any>)) {
        if (["get", "post", "put", "patch", "delete"].includes(method)) {
          const expectedBearer = pathname.startsWith("/admin/")
            ? "AdminBearer"
            : pathname === "/me" || pathname.startsWith("/me/")
              ? "UserBearer"
              : pathname === "/chat/{room}/messages" && method === "post"
                ? "UserBearer"
                : null;
          const security = operation.security ?? contract.security;
          if (expectedBearer === null) {
            if (pathname === "/ai/chat") {
              expect(security).toEqual([
                { ClientId: [] },
                { ClientId: [], UserBearer: [] },
              ]);
            } else {
              expect(security.some((requirement: Record<string, unknown>) => Object.hasOwn(requirement, "UserBearer") || Object.hasOwn(requirement, "AdminBearer"))).toBe(false);
            }
          } else {
            expect(security.length).toBeGreaterThan(0);
            expect(security.every((requirement: Record<string, unknown>) =>
              Object.hasOwn(requirement, "ClientId") && Object.hasOwn(requirement, expectedBearer),
            )).toBe(true);
          }
        }
      }
    }

    const corsPolicy = contract["x-client-authentication"].originAndCors as string;
    expect(corsPolicy).toMatch(/CORS.+never authentication or authorization/i);
    expect(corsPolicy).toMatch(/app:\/\/.+not a secret or identity proof/i);
  });

  it("preserves the optional authenticated and anonymous AI chat contract", () => {
    const operation = getOperation("/ai/chat", "post");
    const request = getRequestSchema(operation);
    const response = getResponseSchema(operation, "200");
    const usage = resolveReference("#/components/schemas/AIChatUsage") as Record<string, any>;
    const historyItem = request.properties.history.items;
    const contextItem = request.properties.context.items;
    const requiredPayloadFields = [
      "message", "history", "context", "noteTitle", "webSearch", "visitorId",
    ];
    const requestWithoutTier = {
      message: "question",
      history: [],
      context: [],
      noteTitle: "Example note",
      webSearch: false,
      visitorId: "123e4567-e89b-42d3-a456-426614174000",
    };

    expect(operation["x-required-scopes"]).toEqual(["read:notes"]);
    expect(operation["x-conditional-required-scopes"]).toEqual({
      when: "A verified user bearer is present",
      scopes: ["user:data"],
    });
    expect(operation.security).toEqual([
      { ClientId: [] },
      { ClientId: [], UserBearer: [] },
    ]);
    expect(operation.requestBody["x-max-body-bytes"]).toBe(64 * 1024);
    expectStrictObjectSchema(request, [
      "tier", "message", "history", "context", "noteTitle", "webSearch", "visitorId",
    ], requiredPayloadFields);
    expect(request.properties.tier).toMatchObject({
      type: "string",
      enum: ["low", "medium", "high", "extra"],
      default: "low",
    });
    expect(validateAgainstSchema(requestWithoutTier, request, "AI request")).toEqual([]);
    for (const field of requiredPayloadFields) {
      const requestMissingField = { ...requestWithoutTier };
      delete requestMissingField[field as keyof typeof requestWithoutTier];
      expect(validateAgainstSchema(requestMissingField, request, "AI request"))
        .toContain(`AI request.${field} is required`);
    }
    expect(request.properties.tier.enum).toEqual(["low", "medium", "high", "extra"]);
    expect(request.properties.message).toMatchObject({
      type: "string",
      minLength: 1,
      maxLength: 4000,
      pattern: "\\S",
    });
    expect(request.properties.message.description).toMatch(/non-whitespace character after trimming/i);
    expect(request.properties.message.description).toMatch(/4000-character maximum applies before trimming/i);
    for (const message of ["", " \t\n"]) {
      expect(validateAgainstSchema({ ...requestWithoutTier, message }, request, "AI request"))
        .not.toEqual([]);
    }
    const messageAtPreTrimLimit = ` ${"x"}${" ".repeat(3998)}`;
    expect(messageAtPreTrimLimit).toHaveLength(4000);
    expect(validateAgainstSchema({
      ...requestWithoutTier,
      message: messageAtPreTrimLimit,
    }, request, "AI request")).toEqual([]);
    expect(request.properties.visitorId).toMatchObject({ type: "string", format: "uuid" });
    expect(request.properties.noteTitle.maxLength).toBe(300);
    expect(request.properties.webSearch.type).toBe("boolean");
    expect(request.properties.history.maxItems).toBe(6);
    expect(request.properties.history["x-total-content-max-length"]).toBe(12000);
    expectStrictObjectSchema(historyItem, ["role", "content"]);
    expect(historyItem.properties.role.enum).toEqual(["user", "assistant"]);
    expect(historyItem.properties.content.maxLength).toBe(4000);
    expect(request.properties.context.maxItems).toBe(8);
    expect(request.properties.context["x-total-text-max-length"]).toBe(12000);
    expectStrictObjectSchema(contextItem, ["title", "text"]);
    expect(contextItem.properties.title.maxLength).toBe(300);
    expect(contextItem.properties.text.maxLength).toBe(12000);
    expect(operation.description).toMatch(/anonymous callers may (?:select|use) only low/i);
    expect(operation.description).toMatch(/trusted server request metadata/i);

    expectStrictObjectSchema(response, ["answer", "usage", "model", "tier"]);
    expect(response.properties.usage.$ref).toBe("#/components/schemas/AIChatUsage");
    expectStrictObjectSchema(usage, ["promptTokens", "completionTokens", "requestsRemaining"]);
    for (const counter of ["promptTokens", "completionTokens", "requestsRemaining"]) {
      expect(usage.properties[counter]).toMatchObject({
        type: "integer",
        minimum: 0,
        maximum: Number.MAX_SAFE_INTEGER,
      });
    }
    expect(response.properties.tier.enum).toEqual(["low", "medium", "high", "extra"]);
    expect(operation.responses["200"].headers["Cache-Control"].$ref)
      .toBe("#/components/headers/PrivateCacheControl");
    expect(
      validateAgainstSchema({ ...requestWithoutTier, tier: "low", extra: true }, request, "AI request"),
    ).not.toEqual([]);
    expect(
      validateAgainstSchema({ answer: "ok", usage: { promptTokens: 1, completionTokens: 1, requestsRemaining: 2 }, model: "model", tier: "low", extra: true }, response, "AI response"),
    ).not.toEqual([]);
  });

  it("keeps public chat reads separate from authenticated chat writes", () => {
    const get = getOperation("/chat/{room}/messages", "get");
    const post = getOperation("/chat/{room}/messages", "post");
    const getResponse = getResponseSchema(get, "200");
    const postRequest = getRequestSchema(post);
    const createdResponse = getResponseSchema(post, "201");
    const roomParameter = resolveReference("#/components/parameters/ChatRoom") as Record<string, any>;
    const publicMessage = resolveReference("#/components/schemas/ChatMessage") as Record<string, any>;

    expect(get["x-required-scopes"]).toEqual(["read:notes"]);
    expect(get.security ?? contract.security).toEqual([{ ClientId: [] }]);
    expect(roomParameter.schema.const).toBe("global");
    const after = get.parameters.find((parameter: Record<string, any>) => parameter.name === "after");
    expect(after).toMatchObject({
      in: "query",
      required: false,
      schema: { type: "integer", minimum: 0, maximum: Number.MAX_SAFE_INTEGER },
    });
    expectStrictObjectSchema(getResponse, ["messages"]);
    expect(getResponse.properties.messages).toMatchObject({ type: "array", maxItems: 50 });
    expect(getResponse.properties.messages.items.$ref).toBe("#/components/schemas/ChatMessage");
    expectStrictObjectSchema(publicMessage, ["seq", "userName", "text", "createdAt"]);
    expect(publicMessage.properties.seq).toMatchObject({ type: "integer", minimum: 0, maximum: Number.MAX_SAFE_INTEGER });
    expect(publicMessage.properties.userName).toMatchObject({ minLength: 1, maxLength: 40 });
    expect(publicMessage.properties.text).toMatchObject({ minLength: 1, maxLength: 500 });
    expect(publicMessage.properties.createdAt).toMatchObject({ type: "integer", minimum: 0, maximum: Number.MAX_SAFE_INTEGER });
    expect(publicMessage.properties.createdAt.description).toMatch(/Unix timestamp in milliseconds/i);
    expect(publicMessage.properties).not.toHaveProperty("accountId");
    expect(get.responses["200"].headers["Cache-Control"].$ref)
      .toBe("#/components/headers/ChatCacheControl");
    expect((resolveReference("#/components/headers/ChatCacheControl") as Record<string, any>).schema.example)
      .toMatch(/s-maxage=3/);

    expect(post.security).toEqual([{ ClientId: [], UserBearer: [] }]);
    expect(post["x-required-scopes"]).toEqual(["user:data"]);
    expectStrictObjectSchema(postRequest, ["text"]);
    expect(postRequest.properties.text).toMatchObject({ type: "string", minLength: 1, maxLength: 500 });
    expect(postRequest.properties.text.description).toMatch(/normalize before validating/i);
    expectStrictObjectSchema(createdResponse, ["message"]);
    expect(createdResponse.properties.message.$ref).toBe("#/components/schemas/ChatMessage");
    expect(post.responses["201"].headers["Cache-Control"].$ref)
      .toBe("#/components/headers/PrivateCacheControl");
    expect(post.description).toMatch(/identity comes only from the verified account/i);
    expect(post.description).toMatch(/500 messages per room.+30 days/i);
    expect((resolveReference(post.responses["429"].$ref) as Record<string, any>).headers["Retry-After"]).toBeDefined();
  });

  it("documents pre-auth rate limits without user identity or caller-supplied IP", () => {
    const operation = getOperation("/auth/rate-limit", "post");
    const request = getRequestSchema(operation);
    const response = getResponseSchema(operation, "200");
    const rateLimited = resolveReference(operation.responses["429"].$ref) as Record<string, any>;

    expect(operation["x-required-scopes"]).toEqual([]);
    expect(operation.security ?? contract.security).toEqual([{ ClientId: [] }]);
    expectStrictObjectSchema(request, ["action"]);
    expect(request.properties.action.enum).toEqual([
      "email-signup",
      "password-login",
      "signup-code-resend",
      "signup-code-verify",
      "password-reset",
    ]);
    expect(request.properties).not.toHaveProperty("ip");
    expectStrictObjectSchema(response, ["allowed"]);
    expect(response.properties.allowed.const).toBe(true);
    expect(operation.responses["200"].headers["Cache-Control"].$ref)
      .toBe("#/components/headers/PrivateCacheControl");
    expect(operation.responses["200"].headers["RateLimit-Limit"].$ref)
      .toBe("#/components/headers/RateLimitLimit");
    expect(operation.responses["200"].headers["RateLimit-Remaining"].$ref)
      .toBe("#/components/headers/RateLimitRemaining");
    expect(rateLimited.headers["Retry-After"]).toBeDefined();
    expect(operation.description).toMatch(/email-signup \(5 per hour\)/);
    expect(operation.description).toMatch(/password-login \(10 per 5 minutes\)/);
    expect(operation.description).toMatch(/signup-code-resend \(3 per hour\)/);
    expect(operation.description).toMatch(/signup-code-verify \(10 per 5 minutes\)/);
    expect(operation.description).toMatch(/password-reset \(5 per hour\)/);
    expect(operation.description).toMatch(/trusted server request metadata/i);
  });

  it("constrains profile updates and exposes only the resulting profile", () => {
    const operation = getOperation("/me/profile", "patch");
    const request = getRequestSchema(operation);
    const response = getResponseSchema(operation, "200");

    expect(operation.security).toEqual([{ ClientId: [], UserBearer: [] }]);
    expect(operation["x-required-scopes"]).toEqual(["user:data"]);
    expectStrictObjectSchema(request, ["accountId", "userName"], []);
    expect(request.minProperties).toBe(1);
    expect(request.properties.accountId).toMatchObject({
      type: "string",
      minLength: 3,
      maxLength: 32,
      pattern: "^[a-z0-9][a-z0-9_-]{2,31}$",
    });
    expect(request.properties.userName).toMatchObject({ type: "string", minLength: 1, maxLength: 40 });
    expectStrictObjectSchema(response, ["accountId", "userName"]);
    expect(operation.responses["200"].headers["Cache-Control"].$ref)
      .toBe("#/components/headers/PrivateCacheControl");
    expect(operation.responses["409"]).toBeDefined();
    expect(operation.description).toMatch(/token subject determines ownership/i);
    expect(operation.description).toMatch(/user-\[0-9a-f\]\{12\}/);
    expect(operation.description).toMatch(/custom identifiers cannot be replaced/i);
  });

  it("binds session data to the verified account and omits credentials", () => {
    const operation = getOperation("/me/session", "post");
    const request = getRequestSchema(operation);
    const response = getResponseSchema(operation, "200");

    expect(operation.security).toEqual([{ ClientId: [], UserBearer: [] }]);
    expect(operation["x-required-scopes"]).toEqual(["user:data"]);
    expectStrictObjectSchema(request, ["sessionId"]);
    expect(request.properties.sessionId).toMatchObject({ type: "string", format: "uuid" });
    expectStrictObjectSchema(response, [
      "authUserId", "userId", "userName", "githubUserId", "githubUsername", "needsSetup",
    ]);
    expect(response.properties.authUserId.format).toBe("uuid");
    expect(response.properties.needsSetup.type).toBe("boolean");
    expect(operation.responses["200"].headers["Cache-Control"].$ref)
      .toBe("#/components/headers/PrivateCacheControl");
    expect(operation.description).toMatch(/bind sessionId to the verified user/i);
    expect(operation.description).toMatch(/verified Supabase Auth identity data/i);
    expect(operation.description).toMatch(/never authorization input/i);
    expect(JSON.stringify(response)).not.toMatch(/accessToken|refreshToken|secret/i);
  });

  it("returns only strict non-negative safe-integer AI usage for the bearer user", () => {
    const operation = getOperation("/me/ai-usage", "get");
    const response = getResponseSchema(operation, "200");
    const counters = [
      "month_requests",
      "month_prompt_tokens",
      "month_completion_tokens",
      "all_time_requests",
      "all_time_prompt_tokens",
      "all_time_completion_tokens",
    ];

    expect(operation.security).toEqual([{ ClientId: [], UserBearer: [] }]);
    expect(operation["x-required-scopes"]).toEqual(["user:data"]);
    expect(operation.parameters ?? []).toEqual([]);
    expectStrictObjectSchema(response, counters);
    for (const counter of counters) {
      expect(response.properties[counter]).toMatchObject({
        type: "integer",
        minimum: 0,
        maximum: Number.MAX_SAFE_INTEGER,
      });
    }
    expect(operation.responses["200"].headers["Cache-Control"].$ref)
      .toBe("#/components/headers/PrivateCacheControl");
    expect(operation.description).toMatch(/only the authenticated user's summary/i);
    expect(operation.description).toMatch(/no account identifier.+query parameter/i);
  });

  it("limits email-change verification to a bounded captcha confirmation", () => {
    const operation = getOperation("/me/email-change/verification", "post");
    const request = getRequestSchema(operation);
    const response = getResponseSchema(operation, "200");

    expect(operation.security).toEqual([{ ClientId: [], UserBearer: [] }]);
    expect(operation["x-required-scopes"]).toEqual(["user:data"]);
    expectStrictObjectSchema(request, ["captchaToken"]);
    expect(request.properties.captchaToken).toMatchObject({
      type: "string",
      minLength: 1,
      maxLength: 2048,
    });
    expect(request.properties.captchaToken.description).toMatch(/never log or return/i);
    expectStrictObjectSchema(response, ["verified"]);
    expect(response.properties.verified.const).toBe(true);
    expect(operation.responses["200"].headers["Cache-Control"].$ref)
      .toBe("#/components/headers/PrivateCacheControl");
    expect(operation.description).toMatch(/configured application hostname.+email-change action/i);
    expect(operation.description).toMatch(/3 requests per hour/i);
    expect(operation.description).toMatch(/requests the email change directly through Supabase Auth/i);
    expect(operation.description).toMatch(/do not log or return the email address or CAPTCHA token/i);
    expect(operation.description).toMatch(/secret remains server-side/i);
  });

  it("defines indexed public repository and file-tree lookup contracts", () => {
    const repositories = getOperation("/public-indexes/repositories", "get");
    const trees = getOperation("/public-indexes/{group}/tree", "get");
    const content = getOperation("/public-content", "get");
    const treeGroup = getParameter(trees, "group");
    const repositoryIndex = contract.components.schemas.PublicRepositoryIndex as Record<string, any>;
    const treeIndex = contract.components.schemas.PublicTreeIndex as Record<string, any>;
    const repositoryRecord = resolveReference("#/components/schemas/PublicRepositoryLookupRecord") as Record<string, any>;
    const fileRecord = resolveReference("#/components/schemas/PublicFileLookupRecord") as Record<string, any>;
    const repositoryFixture = loadFixture("public-index-repositories") as any;
    const treeFixture = loadFixture("public-index-commerce-tree") as any;

    expect(repositories.operationId).toBe("getPublicRepositoryIndex");
    expect(repositories.parameters ?? []).toEqual([]);
    expect(repositories.responses["200"].content["application/json"].schema.$ref)
      .toBe("#/components/schemas/PublicRepositoryIndex");
    expect(repositories["x-required-scopes"]).toEqual(["read:catalog"]);
    expect(trees.operationId).toBe("getPublicTreeIndex");
    expect(treeGroup).toMatchObject({
      in: "path",
      required: true,
      schema: {
        type: "string",
        enum: ["commerce", "developer", "humanities", "lowersecondary", "science"],
      },
    });
    expect(trees.responses["200"].content["application/json"].schema.$ref)
      .toBe("#/components/schemas/PublicTreeIndex");
    expect(trees["x-required-scopes"]).toEqual(["read:catalog"]);

    expect(repositoryIndex.properties.schemaVersion.const).toBe(1);
    expect(repositoryIndex.properties.entries.propertyNames.pattern)
      .toBe("^[A-Za-z0-9_.-]{1,100}/[A-Za-z0-9_.-]{1,100}$");
    expect(repositoryIndex.properties.entries.additionalProperties.$ref)
      .toBe("#/components/schemas/PublicRepositoryLookupRecord");
    expectStrictObjectSchema(repositoryRecord, [
      "branch", "classOrStream", "commitSha", "id", "lfs", "mdxStyledRendering",
      "name", "owner", "pages", "priority", "repoName", "root",
    ]);
    expect(treeIndex.properties.schemaVersion.const).toBe(1);
    expect(treeIndex.properties.entries.additionalProperties.$ref)
      .toBe("#/components/schemas/PublicFileLookupRecord");
    expect(treeIndex.properties.entries.propertyNames).toMatchObject({
      maxLength: 1226,
      pattern: "^[A-Za-z0-9_.-]{1,100}/[A-Za-z0-9_.-]{1,100}/.+$",
    });
    expectStrictObjectSchema(fileRecord, [
      "branch", "commitSha", "fileName", "filePath", "fileSha", "repository", "repositoryId", "root",
    ]);
    expect(fileRecord.properties.filePath.maxLength).toBe(1024);
    expect(fileRecord.properties.fileSha.pattern).toBe("^[A-Fa-f0-9]{40}$");
    expect(repositoryFixture.schemaVersion).toBe(1);
    expect(repositoryFixture.entries["synthetic-owner/synthetic-repo"].classOrStream).toBe("commerce");
    expect(treeFixture.schemaVersion).toBe(1);
    expect(treeFixture.entries["synthetic-owner/synthetic-repo/notes/example.md"].filePath)
      .toBe("notes/example.md");

    const queryParameters = content.parameters.map((item: Record<string, any>) => resolveReference(item.$ref));
    expect(queryParameters.map((item: Record<string, any>) => [item.name, item.in, item.required]))
      .toEqual([["owner", "query", true], ["repo", "query", true], ["path", "query", true], ["If-None-Match", "header", false]]);
    expect(getParameter(content, "owner").schema).toMatchObject({ minLength: 1, maxLength: 100 });
    expect(getParameter(content, "repo").schema).toMatchObject({ minLength: 1, maxLength: 100 });
    expect(getParameter(content, "path").schema).toMatchObject({ minLength: 1, maxLength: 1024 });
    expect(getParameter(content, "path").description).toMatch(/reject empty, absolute, NUL-containing, or dot\/dot-dot path segments/i);
    expect(content.description).toMatch(/duplicate or missing parameters are BAD_REQUEST/i);
    expect(content.description).toMatch(/exact case-sensitive owner\/repo\/path tuple/i);
    expect(content.description).toMatch(/Do not construct an upstream URL.+until both index matches succeed/i);
    expect(content.description).toMatch(/never proxy caller-selected.+MIME types/i);
    expect(content.responses["200"].content).toEqual(expect.objectContaining({
      "text/markdown; charset=utf-8": expect.any(Object),
      "text/plain; charset=utf-8": expect.any(Object),
      "text/html; charset=utf-8": expect.any(Object),
    }));
    expect(content.responses["200"].headers).toEqual(expect.objectContaining({
      ETag: expect.any(Object),
      "X-Content-SHA256": expect.any(Object),
      "X-File-SHA": expect.any(Object),
    }));

    const textFixture = loadFixture("public-content-text") as any;
    expect(textFixture.owner).toBe("synthetic-owner");
    expect(textFixture.repo).toBe("synthetic-repo");
    expect(textFixture.path).toBe("notes/example.md");
    expect(sha256(textFixture.content)).toBe(textFixture.xContentSha256);
    expect(textFixture.etag).toBe(`"sha256:${textFixture.xContentSha256}"`);
    expect(textFixture.xFileSha)
      .toBe(treeFixture.entries["synthetic-owner/synthetic-repo/notes/example.md"].fileSha);
  });

  it("documents media allowlists, range responses, and bodyless HEAD metadata", () => {
    const get = getOperation("/public-media", "get");
    const head = getOperation("/public-media", "head");
    const mediaFixture = loadFixture("public-media-metadata") as any;
    const rangesFixture = loadFixture("public-media-ranges") as any;
    const supportedTypes = mediaFixture.supportedMediaTypes.map((item: any) => item.contentType);
    const getTypes = Object.keys(get.responses["200"].content);
    const partialTypes = Object.keys(get.responses["206"].content);
    const expectedTypes = [
      "image/bmp", "image/gif", "image/vnd.microsoft.icon", "image/jpeg", "image/png", "image/svg+xml",
      "image/webp", "audio/flac", "audio/mp4", "audio/mpeg", "audio/ogg", "audio/wav",
      "video/x-matroska", "video/quicktime", "video/mp4", "video/webm", "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-powerpoint",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ];

    expect(get.operationId).toBe("getIndexedPublicMedia");
    expect(head.operationId).toBe("headIndexedPublicMedia");
    expect(get["x-required-scopes"]).toEqual(["read:media"]);
    expect(head["x-required-scopes"]).toEqual(["read:media"]);
    expect(get.parameters.map((item: Record<string, any>) => (resolveReference(item.$ref) as Record<string, any>).name))
      .toEqual(["owner", "repo", "path", "If-None-Match", "Range", "If-Range"]);
    expect(head.parameters.map((item: Record<string, any>) => (resolveReference(item.$ref) as Record<string, any>).name))
      .toEqual(["owner", "repo", "path", "If-None-Match"]);
    const rangeParameter = getParameter(get, "Range");
    const rangeSchema = rangeParameter.schema as Record<string, any>;
    expect(rangeSchema).toMatchObject({ type: "string", maxLength: 128 });
    expect(rangeSchema).not.toHaveProperty("pattern");
    for (const rangeValue of ["bytes=0-1,4-5", "not a byte range", "bytes=malformed", "x".repeat(128)]) {
      expect(validateAgainstSchema(rangeValue, rangeSchema, "Range header")).toEqual([]);
    }
    expect(validateAgainstSchema("x".repeat(129), rangeSchema, "overlong Range header")).not.toEqual([]);
    expect(rangeParameter.description).toMatch(/Invalid or multi-range syntax.+ignored.+complete 200 response is returned/i);
    expect(get.description).toMatch(/malformed multi-range syntax is ignored and returns the full 200 representation/i);
    expect(getParameter(get, "If-Range").description).toMatch(/exactly matches the current ETag/i);

    expect(getTypes).toEqual(expectedTypes);
    expect(partialTypes).toEqual(expectedTypes);
    expect(supportedTypes).toEqual(expectedTypes);
    expect(head.responses["200"].content).toBeUndefined();
    expect(head.responses["200"].description).toMatch(/body is empty/i);
    expect(head.responses["200"].headers["Content-Type"].schema.enum).toEqual(expectedTypes);
    expect(get.responses["200"].headers).toEqual(expect.objectContaining({
      ETag: expect.any(Object),
      "X-Content-SHA256": expect.any(Object),
      "X-File-SHA": expect.any(Object),
      "Accept-Ranges": expect.any(Object),
      "Content-Length": expect.any(Object),
      "Content-Disposition": expect.any(Object),
    }));
    expect(get.responses["200"].headers["Accept-Ranges"].schema.const).toBe("bytes");
    expect(get.responses["200"].headers["Content-Disposition"].schema.enum).toEqual(["inline", "attachment"]);
    expect(get.responses["206"].headers["Content-Range"].schema.pattern)
      .toBe("^bytes [0-9]+-[0-9]+/[0-9]+$");
    expect(get.responses["206"].headers["Accept-Ranges"].schema.const).toBe("bytes");
    expect(get.responses["416"].headers["Content-Range"].schema.pattern).toBe("^bytes \\*/[0-9]+$");
    expect(get.responses["416"].content["application/json"].schema.$ref)
      .toBe("#/components/schemas/ErrorEnvelope");
    expect(get.responses["304"].$ref).toBe("#/components/responses/NotModified");
    expect(get.description).toMatch(/32 MiB.+20-second upstream timeout/i);
    expect(get.description).toMatch(/Git LFS v1.+SHA-256 OID.+safe-integer size/i);
    expect(get.description).toMatch(/If-Range.+exactly matches the current strong ETag/i);
    expect(get.description).toMatch(/HEAD.+no body.+Range is not applied to HEAD/i);

    expect(mediaFixture.supportedMediaTypes.some((item: any) => item.extensions.includes("jpg") && item.contentType === "image/jpeg"))
      .toBe(true);
    expect(mediaFixture.supportedMediaTypes.filter((item: any) => item.disposition === "attachment")
      .map((item: any) => item.contentType)).toEqual(expectedTypes.slice(-6));
    expect(mediaFixture.limits).toMatchObject({ nonLfsMaxBytes: 32 * 1024 * 1024, upstreamTimeoutMs: 20_000 });
    expect(mediaFixture.file.acceptRanges).toBe("bytes");
    expect(mediaFixture.file.contentType).toBe("video/mp4");
    expect(mediaFixture.file.disposition).toBe("inline");
    expect(mediaFixture.file.etag).toBe(`"sha256:${mediaFixture.file.xContentSha256}"`);
    expect(rangesFixture.partialResponse.status).toBe(206);
    expect(rangesFixture.partialResponse.headers["Content-Range"]).toBe("bytes 0-3/8");
    expect(rangesFixture.unsatisfiableResponse.status).toBe(416);
    expect(rangesFixture.unsatisfiableResponse.headers["Content-Range"]).toBe("bytes */8");
    expect(validateAgainstSchema(rangesFixture.unsatisfiableResponse.body, contract.components.schemas.ErrorEnvelope, "range error"))
      .toEqual([]);
    expect(createHash("sha256").update(Buffer.from(rangesFixture.partialResponse.bodyBase64, "base64")).digest("hex"))
      .toBe(rangesFixture.partialResponse.headers["X-Content-SHA256"]);
    expect(head.responses["200"].headers.ETag.$ref).toBe("#/components/headers/ETag");
    expect(head.responses["200"].headers["X-Content-SHA256"].$ref).toBe("#/components/headers/ContentSHA256");
    expect(head.responses["200"].headers["Accept-Ranges"].schema.const).toBe("bytes");
  });

  it("restricts page-view telemetry routes and declares success and error semantics", () => {
    const operation = getOperation("/telemetry/page-view", "post");
    const request = getRequestSchema(operation);
    const success = loadFixture("page-view-success");
    const errors = loadFixture("page-view-errors") as any;
    const expectedRoutes = ["/", "/lowersecondary", "/science", "/commerce", "/humanities", "/developers"];

    expect(operation.operationId).toBe("recordPublicPageView");
    expect(operation.requestBody.required).toBe(true);
    expect(operation.requestBody["x-max-body-bytes"]).toBe(1024);
    expect(request.additionalProperties).toBe(false);
    expectStrictObjectSchema(request, ["route"]);
    expect(request.properties.route).toMatchObject({ type: "string", enum: expectedRoutes });
    expect(validateAgainstSchema(success, request, "page-view request")).toEqual([]);
    expect(validateAgainstSchema({ route: "/science/chapter-one" }, request, "non-allowlisted page-view route"))
      .not.toEqual([]);
    expect(validateAgainstSchema({ route: "/science", unexpected: true }, request, "page-view request with extra property"))
      .not.toEqual([]);
    expect(operation.responses["204"].description).toMatch(/recorded.+response body is empty/i);
    expect(operation.responses["204"].content).toBeUndefined();
    expect(operation.responses["400"].$ref).toBe("#/components/responses/BadRequest");
    expect(operation.responses["413"].$ref).toBe("#/components/responses/PayloadTooLarge");
    expect(operation.responses["503"].$ref).toBe("#/components/responses/ServiceUnavailable");
    expect(operation.description).toMatch(/exact current public route allowlist/i);
    expect(operation.description).toMatch(/No query string, fragment, normalized alias/i);
    expect(operation.description).toMatch(/Invalid JSON.+BAD_REQUEST.+oversized body.+PAYLOAD_TOO_LARGE.+persistence failure.+SERVICE_UNAVAILABLE/i);
    expect(operation.description).toMatch(/limited to 1024 bytes/i);

    for (const [fixtureName, expectedStatus, expectedCode] of [
      ["invalidJson", 400, "BAD_REQUEST"],
      ["routeOutsideAllowlist", 400, "BAD_REQUEST"],
      ["bodyTooLarge", 413, "PAYLOAD_TOO_LARGE"],
      ["telemetryUnavailable", 503, "SERVICE_UNAVAILABLE"],
    ] as const) {
      const fixture = errors[fixtureName];
      expect(fixture.status).toBe(expectedStatus);
      expect(validateAgainstSchema(fixture.response, contract.components.schemas.ErrorEnvelope, `${fixtureName} response`))
        .toEqual([]);
      expect(fixture.response.error.code).toBe(expectedCode);
      expect(operation.responses[String(expectedStatus)]).toBeDefined();
    }
    expect(errors.routeOutsideAllowlist.request.route).not.toBe(request.properties.route.enum[0]);
    expect(errors.bodyTooLarge.response.error.message).toMatch(/1024 bytes/i);
    expect(errors.telemetryUnavailable.response.error.message).toMatch(/record page view/i);
  });

  it("defines trust-gated server rendering for indexed MDX", () => {
    const operation = getOperation("/public-mdx", "get");
    const fixture = loadFixture("public-mdx") as any;
    const responseSchema = contract.components.schemas.PublicMdxRenderResponse as Record<string, any>;
    const queryParameters = operation.parameters.map((item: Record<string, any>) => resolveReference(item.$ref));

    expect(operation.operationId).toBe("renderIndexedPublicMdx");
    expect(operation["x-required-scopes"]).toEqual(["read:notes"]);
    expect(queryParameters.map((item: Record<string, any>) => [item.name, item.in, item.required]))
      .toEqual([["owner", "query", true], ["repo", "query", true], ["path", "query", true]]);
    expect(operation.description).toMatch(/exact case-sensitive tuple.+before fetching source/i);
    expect(operation.description).toMatch(/global mdx-rendering feature flag.+mdxStyledRendering/i);
    expect(operation.description).toMatch(/TRUSTED_MDX_REPOSITORIES allowlist/i);
    expect(operation.description).toMatch(/MDX imports and exports are rejected/i);
    expect(operation.description).toMatch(/Responses are no-store/i);
    expect(operation.responses["200"].content["application/json"].schema.$ref)
      .toBe("#/components/schemas/PublicMdxRenderResponse");
    expect(operation.responses["200"].headers["Cache-Control"].schema.const).toBe("no-store");
    expect(operation.responses["204"].content).toBeUndefined();
    expect(operation.responses["204"].headers["Cache-Control"].schema.const).toBe("no-store");
    expect(operation.responses["403"].$ref).toBe("#/components/responses/Forbidden");
    expect(operation.responses["422"].$ref).toBe("#/components/responses/UnprocessableEntity");
    expect(responseSchema.additionalProperties).toBe(false);
    expect(responseSchema.properties.source.maxLength).toBe(2 * 1024 * 1024);
    expect(responseSchema.properties.html.maxLength).toBe(8 * 1024 * 1024);
    expect(validateAgainstSchema(fixture, responseSchema, "public-mdx render fixture")).toEqual([]);
    expect(createHash("sha1")
      .update(`blob ${Buffer.byteLength(fixture.source)}\0`)
      .update(fixture.source)
      .digest("hex")).toBe(fixture.fileSha);
    expect(validateAgainstSchema({ ...fixture, unexpected: true }, responseSchema, "public-mdx fixture with extra field"))
      .not.toEqual([]);
    expect(JSON.stringify(fixture)).not.toMatch(/api[_-]?key|secret|credential/i);
  });

  it("uses a stable error envelope and shared conditional-cache validators", () => {
    const schemas = contract.components.schemas;
    expect(schemas.ErrorEnvelope.required).toContain("error");
    expect(schemas.APIError.required).toEqual(expect.arrayContaining(["code", "message", "requestId"]));
    expect(schemas.APIError.properties.requestId).toMatchObject({ type: "string", format: "uuid" });

    for (const [pathname, item] of Object.entries(contract.paths) as [string, Record<string, any>][]) {
      for (const [method, operation] of Object.entries(item)) {
        if (!["get", "post", "put", "patch", "delete"].includes(method)) continue;
        for (const [status, response] of Object.entries(operation.responses as Record<string, any>)) {
          if (!/^[45]\d\d$/.test(status)) continue;
          const resolvedResponse = response.$ref ? resolveReference(response.$ref) as Record<string, any> : response;
          expect(
            resolvedResponse.content?.["application/json"]?.schema?.$ref,
            `${method.toUpperCase()} ${pathname} ${status}`,
          ).toBe("#/components/schemas/ErrorEnvelope");
        }
      }
    }

    const notModified = resolveReference("#/components/responses/NotModified") as Record<string, any>;
    expect(notModified.content).toBeUndefined();
    expect(notModified.headers).toEqual(expect.objectContaining({
      ETag: expect.any(Object),
      "Cache-Control": expect.any(Object),
    }));

    for (const pathname of [
      "/catalog",
      "/notes/{id}",
      "/bundles/{id}",
      "/chapter-bundles/{id}",
      "/desmos/{kind}",
      "/media/{path}",
      "/version",
    ]) {
      const operation = getOperation(pathname, "get");
      expect(operation.parameters).toContainEqual({ $ref: "#/components/parameters/IfNoneMatch" });
      expect(operation.responses["304"].$ref).toBe("#/components/responses/NotModified");
      expect(operation.responses["200"].headers.ETag.$ref).toBe("#/components/headers/ETag");
      const cacheControl = operation.responses["200"].headers["Cache-Control"];
      if (pathname === "/desmos/{kind}") {
        expect(cacheControl.schema.example).toMatch(/^public, max-age=300,/);
      } else {
        expect(cacheControl.$ref).toMatch(/^#\/components\/headers\/(Public|Immutable)CacheControl$/);
      }
    }

    for (const pathname of ["/me/progress", "/me/settings"]) {
      const operation = getOperation(pathname, "put");
      expect(operation.parameters).toContainEqual({ $ref: "#/components/parameters/IfMatch" });
      expect(operation.responses["428"].$ref).toBe("#/components/responses/PreconditionRequired");
      expect(operation.responses["412"].$ref).toBe("#/components/responses/PreconditionFailed");
      expect(operation.responses["200"].headers.ETag.$ref).toBe("#/components/headers/ETag");
      expect(operation.responses["200"].headers["Cache-Control"].$ref).toBe("#/components/headers/PrivateCacheControl");
    }
  });
});

describe("canonical API fixtures", () => {
  it.each(Object.entries(fixtureSchemas))("validates %s against schema %s", (fixtureName, schemaName) => {
    const fixture = loadFixture(fixtureName);
    const schema = contract.components.schemas[schemaName] as Record<string, any>;
    const issues = validateAgainstSchema(fixture, schema, fixtureName);
    expect(issues, issues.join("\n")).toEqual([]);
  });

  it("keeps sample note, catalog, bundle, and feature-flag data internally consistent and synthetic", () => {
    const catalog = loadFixture("catalog") as any;
    const note = loadFixture("note") as any;
    const bundle = loadFixture("bundle") as any;
    const flags = loadFixture("feature-flags") as any;
    const chapter = catalog.items.find((item: any) => item.id === note.id);

    expect(chapter).toBeDefined();
    expect(chapter.contentSha256).toBe(note.contentSha256);
    expect(chapter.bundleId).toBe(bundle.id);
    expect(bundle.manifestEntry.sourceSha256).toBe(note.contentSha256);
    expect(bundle.manifestEntry.bundleSha256).toBe(bundle.bundleSha256);
    expect(catalog.flags.minimumClientVersion).toBe(flags.minimumClientVersion);
    expect(note.content).toMatch(/synthetic/i);
    expect(catalog.items[0].id).toMatch(/^sample-/);
    expect((loadFixture("me") as any).id).toMatch(/^synthetic-/);
    expect((loadFixture("audit-event") as any).items[0].actorId).toMatch(/^synthetic-/);
  });

  it("keeps note IDs opaque while allowing media catalog paths", () => {
    const catalog = loadFixture("catalog") as any;
    const note = loadFixture("note") as any;
    const chapter = catalog.items.find((item: any) => item.kind === "chapter" && item.id === note.id);
    const noteIdSchema = (resolveReference("#/components/parameters/NoteId") as any).schema as Record<string, any>;
    const catalogEntrySchema = resolveReference("#/components/schemas/CatalogEntry") as Record<string, any>;
    const mediaPathSchema = (resolveReference("#/components/parameters/MediaPath") as any).schema as Record<string, any>;
    const mediaEntry = { ...chapter, id: "media/sample-diagram.png", kind: "media" };

    expect(chapter).toBeDefined();
    expect(validateAgainstSchema(chapter.id, noteIdSchema, "catalog chapter id")).toEqual([]);
    expect(validateAgainstSchema(note.id, noteIdSchema, "note fixture id")).toEqual([]);
    expect(validateAgainstSchema(chapter, catalogEntrySchema, "catalog chapter")).toEqual([]);
    expect(chapter.id).toBe(note.id);
    expect(chapter.id).toBe("sample-note");
    expect(chapter.id).not.toContain("/");

    expect(validateAgainstSchema(mediaEntry, catalogEntrySchema, "catalog media entry")).toEqual([]);
    expect(validateAgainstSchema(mediaEntry.id, mediaPathSchema, "catalog media path")).toEqual([]);
    expect(
      validateAgainstSchema({ ...chapter, id: "sample-mathematics/chapter-one" }, catalogEntrySchema, "slash-bearing chapter"),
    ).not.toEqual([]);
  });

  it("adds the typed schema-v3 chapter endpoint without changing the compiled bundle contract", () => {
    const operation = getOperation("/chapter-bundles/{id}", "get");
    const chapterDocument = loadFixture("chapter-bundle-v3") as any;
    const chapterSchema = contract.components.schemas.ChapterBundleV3 as Record<string, any>;
    const chapterParameter = resolveReference("#/components/parameters/BundleId") as any;

    expect(operation["x-required-scopes"]).toEqual(["read:notes"]);
    expect(operation.parameters).toContainEqual({ $ref: "#/components/parameters/BundleId" });
    expect(operation.parameters).toContainEqual({ $ref: "#/components/parameters/IfNoneMatch" });
    expect(operation.responses["200"].content["application/json"].schema.$ref)
      .toBe("#/components/schemas/ChapterBundleDocument");
    expect(operation.responses["200"].headers["Cache-Control"].$ref)
      .toBe("#/components/headers/ImmutableCacheControl");
    expect(operation.description).toMatch(/separate from the existing \/bundles\/\{id\} compiled-JavaScript contract/i);
    expect(operation.description).toMatch(/RFC 8785/);
    expect(chapterParameter.schema.pattern).not.toContain("/");
    expect(chapterDocument.id).toBe(chapterDocument.bundle.id);
    expect(chapterDocument.manifestSha256).toBe(sha256(canonicalJson(chapterDocument.manifestEntry)));
    expect(chapterDocument.bundleSha256).toBe(sha256(canonicalJson(chapterDocument.bundle)));
    expect(chapterSchema.additionalProperties).toBe(false);
    expect(chapterSchema.properties.schemaVersion.const).toBe(3);

    const paragraph = {
      type: "paragraph",
      children: [{ type: "text", value: "Synthetic paragraph" }],
    };
    const withParagraph = structuredClone(chapterDocument);
    withParagraph.bundle.notes.tree = [paragraph];
    expect(validateAgainstSchema(withParagraph, contract.components.schemas.ChapterBundleDocument, "chapter"))
      .toEqual([]);

    const withUnknownNodeProperty = structuredClone(withParagraph);
    withUnknownNodeProperty.bundle.notes.tree[0].extra = "not in schema";
    expect(validateAgainstSchema(withUnknownNodeProperty, contract.components.schemas.ChapterBundleDocument, "chapter"))
      .not.toEqual([]);

    const wrongVersion = structuredClone(chapterDocument);
    wrongVersion.bundle.schemaVersion = 2;
    expect(validateAgainstSchema(wrongVersion, contract.components.schemas.ChapterBundleDocument, "chapter"))
      .not.toEqual([]);

    // The existing endpoint retains its distinct compiled-JavaScript document.
    expect(getOperation("/bundles/{id}", "get").responses["200"].content["application/json"].schema.$ref)
      .toBe("#/components/schemas/BundleDocument");
  });

  it("defines the Desmos proxy response as a bounded, hashed public script without credentials", () => {
    const operation = getOperation("/desmos/{kind}", "get");
    const fixture = loadFixture("desmos-script") as any;
    const responseSchema = contract.components.schemas.DesmosScriptDocument as Record<string, any>;
    const kindParameter = operation.parameters.find((parameter: any) => parameter.name === "kind");
    const cacheControl = operation.responses["200"].headers["Cache-Control"];

    expect(operation["x-required-scopes"]).toEqual(["read:notes"]);
    expect(kindParameter).toMatchObject({
      in: "path",
      required: true,
      schema: { type: "string", enum: ["2d", "3d"] },
    });
    expect(operation.responses["200"].content["application/json"].schema.$ref)
      .toBe("#/components/schemas/DesmosScriptDocument");
    expect(operation.parameters).toContainEqual({ $ref: "#/components/parameters/IfNoneMatch" });
    expect(cacheControl.description).toMatch(/300 seconds/);
    expect(operation.description).toMatch(/server-side.+never included in the response/i);
    expect(operation.description).toMatch(/shared API client.+verifies scriptSha256/i);
    expect(responseSchema.additionalProperties).toBe(false);
    expect(responseSchema.properties.script.maxLength).toBe(5 * 1024 * 1024);
    expect(fixture.scriptSha256).toBe(sha256(fixture.script));
    expect(fixture).not.toHaveProperty("apiKey");
    expect(JSON.stringify(fixture)).not.toMatch(/api[_-]?key|secret|credential/i);
  });

  it("contains no email-address or private-key material in synthetic fixtures", () => {
    const serialized = Object.keys(fixtureSchemas)
      .map((fixtureName) => readFileSync(path.join(apiDirectory, "fixtures", `${fixtureName}.json`), "utf8"))
      .join("\n");
    expect(serialized).not.toMatch(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    expect(serialized).not.toMatch(/"(?:privateKey|secretKey|accessToken|refreshToken)"\s*:/i);
  });
});
