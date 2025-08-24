const Role = require("../models/Role")
const Permission = require("../models/Permission")
const Workspace = require("../models/Workspace")
const Project = require("../models/Project")

// Get user's effective permissions in a workspace
const getUserWorkspacePermissions = async (userId, workspaceId) => {
  try {
    const workspace = await Workspace.findOne({
      _id: workspaceId,
      $or: [{ owner: userId }, { "members.user": userId }],
      isActive: true,
    }).populate("members.role")

    if (!workspace) return []

    // Workspace owner has all permissions
    if (workspace.owner.toString() === userId.toString()) {
      return await Permission.find()
    }

    // Get user's role permissions
    const member = workspace.members.find((m) => m.user.toString() === userId.toString())
    if (!member) return []

    const role = await Role.findById(member.role).populate("permissions")
    return role ? role.permissions : []
  } catch (error) {
    console.error("Get user workspace permissions error:", error)
    return []
  }
}

// Get user's effective permissions in a project
const getUserProjectPermissions = async (userId, projectId) => {
  try {
    const project = await Project.findById(projectId).populate("workspace").populate("members.role")
    if (!project) return []

    // Check workspace access
    const workspace = await Workspace.findOne({
      _id: project.workspace._id,
      $or: [{ owner: userId }, { "members.user": userId }],
      isActive: true,
    }).populate("members.role")

    if (!workspace) return []

    // Workspace or project owner has all permissions
    if (workspace.owner.toString() === userId.toString() || project.owner.toString() === userId.toString()) {
      return await Permission.find()
    }

    // Check project-level role first
    const projectMember = project.members.find((m) => m.user.toString() === userId.toString())
    if (projectMember) {
      const role = await Role.findById(projectMember.role).populate("permissions")
      return role ? role.permissions : []
    }

    // Fall back to workspace role
    const workspaceMember = workspace.members.find((m) => m.user.toString() === userId.toString())
    if (workspaceMember) {
      const role = await Role.findById(workspaceMember.role).populate("permissions")
      return role ? role.permissions : []
    }

    return []
  } catch (error) {
    console.error("Get user project permissions error:", error)
    return []
  }
}

// Check if user can perform action
const canUserPerformAction = async (userId, resource, action, contextId = null, contextType = null) => {
  try {
    let permissions = []

    if (contextType === "workspace") {
      permissions = await getUserWorkspacePermissions(userId, contextId)
    } else if (contextType === "project") {
      permissions = await getUserProjectPermissions(userId, contextId)
    }

    return permissions.some((permission) => {
      return (
        (permission.resource === resource && permission.action === action) ||
        (permission.resource === resource && permission.action === "manage")
      )
    })
  } catch (error) {
    console.error("Can user perform action error:", error)
    return false
  }
}

// Get user's role in workspace
const getUserWorkspaceRole = async (userId, workspaceId) => {
  try {
    const workspace = await Workspace.findOne({
      _id: workspaceId,
      $or: [{ owner: userId }, { "members.user": userId }],
      isActive: true,
    }).populate("members.role")

    if (!workspace) return null

    if (workspace.owner.toString() === userId.toString()) {
      return await Role.findOne({ name: "Owner", isSystem: true })
    }

    const member = workspace.members.find((m) => m.user.toString() === userId.toString())
    return member ? await Role.findById(member.role) : null
  } catch (error) {
    console.error("Get user workspace role error:", error)
    return null
  }
}

// Get user's role in project
const getUserProjectRole = async (userId, projectId) => {
  try {
    const project = await Project.findById(projectId).populate("members.role")
    if (!project) return null

    if (project.owner.toString() === userId.toString()) {
      return await Role.findOne({ name: "Project Admin", isSystem: true })
    }

    const member = project.members.find((m) => m.user.toString() === userId.toString())
    if (member) {
      return await Role.findById(member.role)
    }

    // Fall back to workspace role
    return await getUserWorkspaceRole(userId, project.workspace)
  } catch (error) {
    console.error("Get user project role error:", error)
    return null
  }
}

module.exports = {
  getUserWorkspacePermissions,
  getUserProjectPermissions,
  canUserPerformAction,
  getUserWorkspaceRole,
  getUserProjectRole,
}
