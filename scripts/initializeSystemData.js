const mongoose = require("mongoose")
const Permission = require("../models/Permission")
const Role = require("../models/Role")
const { PERMISSIONS, SYSTEM_ROLES } = require("../utils/constants")
require("dotenv").config()

const systemPermissions = [
  // Workspace permissions
  { name: "workspace:manage", description: "Full workspace management", resource: "workspace", action: "manage" },
  { name: "workspace:read", description: "View workspace details", resource: "workspace", action: "read" },
  { name: "workspace:update", description: "Update workspace settings", resource: "workspace", action: "update" },
  { name: "workspace:delete", description: "Delete workspace", resource: "workspace", action: "delete" },

  // Project permissions
  { name: "project:create", description: "Create new projects", resource: "project", action: "create" },
  { name: "project:read", description: "View project details", resource: "project", action: "read" },
  { name: "project:update", description: "Update project details", resource: "project", action: "update" },
  { name: "project:delete", description: "Delete projects", resource: "project", action: "delete" },
  { name: "project:manage", description: "Full project management", resource: "project", action: "manage" },

  // Task permissions
  { name: "task:create", description: "Create new tasks", resource: "task", action: "create" },
  { name: "task:read", description: "View task details", resource: "task", action: "read" },
  { name: "task:update", description: "Update task details", resource: "task", action: "update" },
  { name: "task:delete", description: "Delete tasks", resource: "task", action: "delete" },
  { name: "task:manage", description: "Full task management", resource: "task", action: "manage" },

  // Member permissions
  { name: "member:create", description: "Invite new members", resource: "member", action: "create" },
  { name: "member:read", description: "View member details", resource: "member", action: "read" },
  { name: "member:update", description: "Update member roles", resource: "member", action: "update" },
  { name: "member:delete", description: "Remove members", resource: "member", action: "delete" },
  { name: "member:manage", description: "Full member management", resource: "member", action: "manage" },

  // Role permissions
  { name: "role:create", description: "Create custom roles", resource: "role", action: "create" },
  { name: "role:read", description: "View role details", resource: "role", action: "read" },
  { name: "role:update", description: "Update custom roles", resource: "role", action: "update" },
  { name: "role:delete", description: "Delete custom roles", resource: "role", action: "delete" },
  { name: "role:manage", description: "Full role management", resource: "role", action: "manage" },
]

const systemRoles = [
  {
    name: "Owner",
    description: "Full access to workspace and all projects",
    level: "workspace",
    permissions: ["workspace:manage", "project:manage", "task:manage", "member:manage", "role:manage"],
  },
  {
    name: "Admin",
    description: "Manage projects, tasks, and members",
    level: "workspace",
    permissions: ["workspace:read", "workspace:update", "project:manage", "task:manage", "member:manage", "role:read"],
  },
  {
    name: "Member",
    description: "Create and manage own tasks",
    level: "workspace",
    permissions: ["workspace:read", "project:read", "task:create", "task:read", "task:update", "member:read"],
  },
  {
    name: "Viewer",
    description: "Read-only access",
    level: "workspace",
    permissions: ["workspace:read", "project:read", "task:read", "member:read"],
  },
  {
    name: "Project Admin",
    description: "Full access to specific project",
    level: "project",
    permissions: ["project:manage", "task:manage", "member:read"],
  },
  {
    name: "Project Member",
    description: "Create and manage tasks in project",
    level: "project",
    permissions: ["project:read", "task:create", "task:read", "task:update", "member:read"],
  },
  {
    name: "Project Viewer",
    description: "Read-only access to project",
    level: "project",
    permissions: ["project:read", "task:read", "member:read"],
  },
]

const initializeSystemData = async () => {
  try {
    console.log("Connecting to MongoDB...")
    await mongoose.connect(process.env.MONGODB_URI || "mongodb://localhost:27017/project-management")

    console.log("Initializing system permissions...")

    // Create permissions
    for (const permissionData of systemPermissions) {
      const existingPermission = await Permission.findOne({ name: permissionData.name })
      if (!existingPermission) {
        await Permission.create(permissionData)
        console.log(`Created permission: ${permissionData.name}`)
      }
    }

    console.log("Initializing system roles...")

    // Create roles
    for (const roleData of systemRoles) {
      const existingRole = await Role.findOne({ name: roleData.name, isSystem: true })
      if (!existingRole) {
        // Get permission IDs
        const permissions = await Permission.find({
          name: { $in: roleData.permissions },
        })

        const role = await Role.create({
          name: roleData.name,
          description: roleData.description,
          level: roleData.level,
          permissions: permissions.map((p) => p._id),
          isSystem: true,
        })

        console.log(`Created role: ${roleData.name}`)
      }
    }

    console.log("System data initialization completed successfully!")
  } catch (error) {
    console.error("Error initializing system data:", error)
  } finally {
    await mongoose.connection.close()
  }
}

// Run if called directly
if (require.main === module) {
  initializeSystemData()
}

module.exports = initializeSystemData
