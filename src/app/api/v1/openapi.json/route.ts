import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";

export function GET() {
  const baseUrl = getEnv().NEXT_PUBLIC_APP_URL;

  return NextResponse.json({
    openapi: "3.1.0",
    info: {
      title: "LaunchKit Public API",
      version: "1.0.0",
      description:
        "Tenant-scoped REST API authenticated with organization Bearer API keys.",
    },
    servers: [{ url: `${baseUrl}/api/v1` }],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: "http",
          scheme: "bearer",
          description: "Organization API key (lk_live_...)",
        },
      },
    },
    security: [{ BearerAuth: [] }],
    paths: {
      "/projects": {
        get: {
          summary: "List projects (cursor-paginated)",
          parameters: [
            {
              name: "cursor",
              in: "query",
              schema: { type: "string", format: "uuid" },
            },
            {
              name: "limit",
              in: "query",
              schema: { type: "integer", minimum: 1, maximum: 100 },
            },
          ],
          responses: {
            "200": { description: "Paginated projects list" },
            "401": {
              description: "Missing, invalid, revoked, or expired API key",
            },
            "403": { description: "Insufficient scope or feature not enabled" },
            "429": { description: "Rate limit or monthly quota exceeded" },
          },
        },
        post: {
          summary: "Create project",
          parameters: [
            {
              name: "Idempotency-Key",
              in: "header",
              schema: { type: "string" },
            },
          ],
          responses: {
            "201": { description: "Project created" },
            "400": { description: "Validation error" },
            "403": { description: "Insufficient scope or plan limit reached" },
          },
        },
      },
      "/projects/{id}": {
        get: {
          summary: "Get project by ID",
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              schema: { type: "string", format: "uuid" },
            },
          ],
          responses: {
            "200": { description: "Project details" },
            "404": { description: "Project not found in organization" },
          },
        },
        patch: {
          summary: "Update project by ID",
          responses: {
            "200": { description: "Updated project" },
            "404": { description: "Not found" },
          },
        },
        delete: {
          summary: "Delete project by ID",
          responses: {
            "200": { description: "Deleted project" },
            "404": { description: "Not found" },
          },
        },
      },
    },
  });
}
