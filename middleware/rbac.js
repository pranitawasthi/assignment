const Role = require("../models/Role")
const Permission = require("../models/Permission")
const Workspace = require("../models/Workspace")
const Project = require("../models/Project")
const { PERMISSIONS } = require("../utils/constants")

// Check if user has specific permission in workspace
const checkWorkspacePermission = (requiredPermission) => {
  return async (req, res, next) => {
    try {
      const workspaceId = req.params.id || req.params.workspaceId || req.body.workspaceId

      if (!workspaceId) {
        return res.status(400).json({
          success: false,
          message: "Workspace ID is required",
        })
      }

      // Find workspace and user's role
      const workspace = await Workspace.findOne({
        _id: workspaceId,
        $or: [{ owner: req.user._id }, { "members.user": req.user._id }],
        isActive: true,
      }).populate("members.role")

      if (!workspace) {
        return res.status(404).json({
          success: false,
          message: "Workspace not found or access denied",
        })
      }

      // Check if user is workspace owner (has all permissions)
      if (workspace.owner.toString() === req.user._id.toString()) {
        req.workspace = workspace
        return next()
      }

      // Find user's role in workspace
      const userMember = workspace.members.find((member) => member.user.toString() === req.user._id.toString())

      if (!userMember) {
        return res.status(403).json({
          success: false,
          message: "Access denied. Not a workspace member",
        })
      }

      // Get role with permissions
      const role = await Role.findById(userMember.role).populate("permissions")

      if (!role) {
        return res.status(403).json({
          success: false,
          message: "Invalid role assigned",
        })
      }

      // Check if role has required permission
      const hasPermission = role.permissions.some((permission) => {
        const permissionString = `${permission.resource}:${permission.action}`
        return permissionString === requiredPermission || permission.action === "manage"
      })

      if (!hasPermission) {
        return res.status(403).json({
          success: false,
          message: "Insufficient permissions",
        })
      }

      req.workspace = workspace
      req.userRole = role
      next()
    } catch (error) {
      console.error("Workspace permission check error:", error)
      res.status(500).json({
        success: false,
        message: "Server error during permission check",
      })
    }
  }
}

// Check if user has specific permission in project
const checkProjectPermission = (requiredPermission) => {
  return async (req, res, next) => {
    try {
      const projectId = req.params.id || req.params.projectId || req.body.projectId

      if (!projectId) {
        return res.status(400).json({
          success: false,
          message: "Project ID is required",
        })
      }

      // Find project
      const project = await Project.findOne({
        _id: projectId,
        isActive: true,
      })
        .populate("workspace")
        .populate("members.role")

      if (!project) {
        return res.status(404).json({
          success: false,
          message: "Project not found",
        })
      }

      // Check workspace access first
      const workspace = await Workspace.findOne({
        _id: project.workspace._id,
        $or: [{ owner: req.user._id }, { "members.user": req.user._id }],
        isActive: true,
      }).populate("members.role")

      if (!workspace) {
        return res.status(403).json({
          success: false,
          message: "Access denied to workspace",
        })
      }

      // Check if user is workspace owner (has all permissions)
      if (workspace.owner.toString() === req.user._id.toString()) {
        req.project = project
        req.workspace = workspace
        return next()
      }

      // Check if user is project owner
      if (project.owner.toString() === req.user._id.toString()) {
        req.project = project
        req.workspace = workspace
        return next()
      }

      // Find user's role in project (project-level role takes precedence)
      let userRole = null
      const projectMember = project.members.find((member) => member.user.toString() === req.user._id.toString())

      if (projectMember) {
        userRole = await Role.findById(projectMember.role).populate("permissions")
      } else {
        // Fall back to workspace role
        const workspaceMember = workspace.members.find((member) => member.user.toString() === req.user._id.toString())
        if (workspaceMember) {
          userRole = await Role.findById(workspaceMember.role).populate("permissions")
        }
      }

      if (!userRole) {
        return res.status(403).json({
          success: false,
          message: "No role assigned",
        })
      }

      // Check if role has required permission
      const hasPermission = userRole.permissions.some((permission) => {
        const permissionString = `${permission.resource}:${permission.action}`
        return permissionString === requiredPermission || permission.action === "manage"
      })

      if (!hasPermission) {
        return res.status(403).json({
          success: false,
          message: "Insufficient permissions",
        })
      }

      req.project = project
      req.workspace = workspace
      req.userRole = userRole
      next()
    } catch (error) {
      console.error("Project permission check error:", error)
      res.status(500).json({
        success: false,
        message: "Server error during permission check",
      })
    }
  }
}

// Check if user can perform action on task
const checkTaskPermission = (requiredPermission) => {
  return async (req, res, next) => {
    try {
      const taskId = req.params.id || req.params.taskId

      if (!taskId) {
        return res.status(400).json({
          success: false,
          message: "Task ID is required",
        })
      }

      const Task = require("../models/Task")
      const task = await Task.findById(taskId).populate("project")

      if (!task) {
        return res.status(404).json({
          success: false,
          message: "Task not found",
        })
      }

      // Use project permission check as base
      req.params.projectId = task.project._id
      const projectPermissionCheck = checkProjectPermission(requiredPermission)

      // Add task-specific logic after project check
      projectPermissionCheck(req, res, (err) => {
        if (err) return next(err)

        // Additional task-specific permissions
        const isTaskCreator = task.createdBy.toString() === req.user._id.toString()
        const isAssignee = task.assignedTo && task.assignedTo.toString() === req.user._id.toString()

        // Task creators and assignees can update their tasks
        if (requiredPermission === PERMISSIONS.TASK_UPDATE && (isTaskCreator || isAssignee)) {
          req.task = task
          return next()
        }

        // Task creators can delete their tasks
        if (requiredPermission === PERMISSIONS.TASK_DELETE && isTaskCreator) {
          req.task = task
          return next()
        }

        req.task = task
        next()
      })
    } catch (error) {
      console.error("Task permission check error:", error)
      res.status(500).json({
        success: false,
        message: "Server error during permission check",
      })
    }
  }
}

// Utility function to check if user has permission
const hasPermission = async (userId, resource, action, contextId = null, contextType = null) => {
  try {
    let userRole = null

    if (contextType === "workspace") {
      const workspace = await Workspace.findOne({
        _id: contextId,
        $or: [{ owner: userId }, { "members.user": userId }],
        isActive: true,
      }).populate("members.role")

      if (!workspace) return false

      // Workspace owner has all permissions
      if (workspace.owner.toString() === userId.toString()) return true

      const member = workspace.members.find((m) => m.user.toString() === userId.toString())
      if (member) {
        userRole = await Role.findById(member.role).populate("permissions")
      }
    } else if (contextType === "project") {
      const project = await Project.findById(contextId).populate("workspace").populate("members.role")
      if (!project) return false

      // Check workspace access
      const workspace = await Workspace.findOne({
        _id: project.workspace._id,
        $or: [{ owner: userId }, { "members.user": userId }],
        isActive: true,
      }).populate("members.role")

      if (!workspace) return false

      // Workspace or project owner has all permissions
      if (workspace.owner.toString() === userId.toString() || project.owner.toString() === userId.toString()) {
        return true
      }

      // Check project-level role first
      const projectMember = project.members.find((m) => m.user.toString() === userId.toString())
      if (projectMember) {
        userRole = await Role.findById(projectMember.role).populate("permissions")
      } else {
        // Fall back to workspace role
        const workspaceMember = workspace.members.find((m) => m.user.toString() === userId.toString())
        if (workspaceMember) {
          userRole = await Role.findById(workspaceMember.role).populate("permissions")
        }
      }
    }

    if (!userRole) return false

    // Check permissions
    return userRole.permissions.some((permission) => {
      return (
        (permission.resource === resource && permission.action === action) ||
        (permission.resource === resource && permission.action === "manage")
      )
    })
  } catch (error) {
    console.error("Permission check error:", error)
    return false
  }
}

module.exports = {
  checkWorkspacePermission,
  checkProjectPermission,
  checkTaskPermission,
  hasPermission,
}
