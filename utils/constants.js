// System roles and permissions
const SYSTEM_ROLES = {
  WORKSPACE_OWNER: "workspace-owner",
  WORKSPACE_ADMIN: "workspace-admin",
  WORKSPACE_MEMBER: "workspace-member",
  WORKSPACE_VIEWER: "workspace-viewer",
  PROJECT_ADMIN: "project-admin",
  PROJECT_MEMBER: "project-member",
  PROJECT_VIEWER: "project-viewer",
}

const PERMISSIONS = {
  // Workspace permissions
  WORKSPACE_MANAGE: "workspace:manage",
  WORKSPACE_READ: "workspace:read",
  WORKSPACE_UPDATE: "workspace:update",
  WORKSPACE_DELETE: "workspace:delete",

  // Project permissions
  PROJECT_CREATE: "project:create",
  PROJECT_READ: "project:read",
  PROJECT_UPDATE: "project:update",
  PROJECT_DELETE: "project:delete",
  PROJECT_MANAGE: "project:manage",

  // Task permissions
  TASK_CREATE: "task:create",
  TASK_READ: "task:read",
  TASK_UPDATE: "task:update",
  TASK_DELETE: "task:delete",
  TASK_MANAGE: "task:manage",

  // Member permissions
  MEMBER_CREATE: "member:create",
  MEMBER_READ: "member:read",
  MEMBER_UPDATE: "member:update",
  MEMBER_DELETE: "member:delete",
  MEMBER_MANAGE: "member:manage",

  // Role permissions
  ROLE_CREATE: "role:create",
  ROLE_READ: "role:read",
  ROLE_UPDATE: "role:update",
  ROLE_DELETE: "role:delete",
  ROLE_MANAGE: "role:manage",
}

const TASK_STATUS = {
  TODO: "todo",
  IN_PROGRESS: "in-progress",
  DONE: "done",
}

const PROJECT_STATUS = {
  PLANNING: "planning",
  ACTIVE: "active",
  ON_HOLD: "on-hold",
  COMPLETED: "completed",
  CANCELLED: "cancelled",
}

const PRIORITY_LEVELS = {
  LOW: "low",
  MEDIUM: "medium",
  HIGH: "high",
  URGENT: "urgent",
}

module.exports = {
  SYSTEM_ROLES,
  PERMISSIONS,
  TASK_STATUS,
  PROJECT_STATUS,
  PRIORITY_LEVELS,
}
