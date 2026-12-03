import { z } from "zod";

export const createProjectSchema = z.object({
  organizationId: z.string().uuid(),
  name: z
    .string()
    .trim()
    .min(2, "Project name must be at least 2 characters")
    .max(100, "Project name must be at most 100 characters"),
  description: z.string().trim().max(500).optional(),
});

export const updateProjectSchema = z.object({
  organizationId: z.string().uuid(),
  projectId: z.string().uuid(),
  name: z
    .string()
    .trim()
    .min(2, "Project name must be at least 2 characters")
    .max(100),
  description: z.string().trim().max(500).optional(),
  status: z.enum(["active", "archived"]),
});

export const deleteProjectSchema = z.object({
  organizationId: z.string().uuid(),
  projectId: z.string().uuid(),
});

export const listProjectsQuerySchema = z.object({
  search: z.string().trim().max(100).default(""),
  sort: z.enum(["newest", "oldest", "name"]).default("newest"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});
