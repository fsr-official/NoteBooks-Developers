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
      const expectedBearer = pathname.startsWith("/admin/")
        ? "AdminBearer"
        : pathname === "/me" || pathname.startsWith("/me/")
          ? "UserBearer"
          : null;
      for (const [method, operation] of Object.entries(contract.paths[pathname] as Record<string, any>)) {
        if (["get", "post", "put", "patch", "delete"].includes(method)) {
          const security = operation.security ?? contract.security;
          if (expectedBearer === null) {
            expect(security.some((requirement: Record<string, unknown>) => Object.hasOwn(requirement, "UserBearer") || Object.hasOwn(requirement, "AdminBearer"))).toBe(false);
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
