const express = require("express")
const mongoose = require("mongoose")
const Project = require("../models/Project")
const Workspace = require("../models/Workspace")
const User = require("../models/User")
const Role = require("../models/Role")
const { authenticate } = require("../middleware/auth")
const { successResponse, errorResponse, paginatedResponse } = require("../utils/response")
const {
  validateCreateProject,
  validateUpdateProject,
  validateProjectId,
  validateAddProjectMember,
  validateUpdateProjectMemberRole,
  validateProjectPagination,
} = require("../middleware/projectValidation")

const router = express.Router()

// Apply authentication to all routes
router.use(authenticate)

// Helper function to check if user has access to workspace
const checkWorkspaceAccess = async (workspaceId, userId) => {
  const workspace = await Workspace.findOne({
    _id: workspaceId,
    $or: [{ owner: userId }, { "members.user": userId }],
    isActive: true,
  })
  return workspace
}

// Helper function to check if user has access to project
const checkProjectAccess = async (projectId, userId) => {
  const project = await Project.findOne({
    _id: projectId,
    isActive: true,
  }).populate("workspace")

  if (!project) return null

  const hasWorkspaceAccess = await checkWorkspaceAccess(project.workspace._id, userId)
  return hasWorkspaceAccess ? project : null
}

// @route   GET /api/projects
// @desc    Get all projects for the authenticated user
// @access  Private
router.get("/", validateProjectPagination, async (req, res) => {
  try {
    const page = Number.parseInt(req.query.page) || 1
    const limit = Number.parseInt(req.query.limit) || 10
    const search = req.query.search || ""
    const status = req.query.status
    const priority = req.query.priority
    const workspaceId = req.query.workspaceId
    const skip = (page - 1) * limit

    // Get user's accessible workspaces
    const userWorkspaces = await Workspace.find({
      $or: [{ owner: req.user._id }, { "members.user": req.user._id }],
      isActive: true,
    }).distinct("_id")

    // Build search query
    const searchQuery = {
      workspace: { $in: userWorkspaces },
      isActive: true,
    }

    if (workspaceId) {
      // Verify user has access to the specific workspace
      const hasAccess = await checkWorkspaceAccess(workspaceId, req.user._id)
      if (!hasAccess) {
        return errorResponse(res, "Access denied to workspace", 403)
      }
      searchQuery.workspace = workspaceId
    }

    if (search) {
      searchQuery.$or = [
        { name: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
        { tags: { $in: [new RegExp(search, "i")] } },
      ]
    }

    if (status) {
      searchQuery.status = status
    }

    if (priority) {
      searchQuery.priority = priority
    }

    const projects = await Project.find(searchQuery)
      .populate("workspace", "name")
      .populate("owner", "name email avatar")
      .populate("members.user", "name email avatar")
      .populate("members.role", "name description")
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)

    const total = await Project.countDocuments(searchQuery)

    const pagination = {
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      totalItems: total,
      itemsPerPage: limit,
      hasNextPage: page < Math.ceil(total / limit),
      hasPrevPage: page > 1,
    }

    return paginatedResponse(res, "Projects retrieved successfully", projects, pagination)
  } catch (error) {
    console.error("Get projects error:", error)
    return errorResponse(res, "Server error while fetching projects")
  }
})

// @route   GET /api/projects/:id
// @desc    Get a specific project
// @access  Private
router.get("/:id", validateProjectId, async (req, res) => {
  try {
    const project = await checkProjectAccess(req.params.id, req.user._id)

    if (!project) {
      return errorResponse(res, "Project not found or access denied", 404)
    }

    await project.populate("workspace", "name description")
    await project.populate("owner", "name email avatar")
    await project.populate("members.user", "name email avatar")
    await project.populate("members.role", "name description permissions")

    return successResponse(res, "Project retrieved successfully", { project })
  } catch (error) {
    console.error("Get project error:", error)
    return errorResponse(res, "Server error while fetching project")
  }
})

// @route   POST /api/projects
// @desc    Create a new project
// @access  Private
router.post("/", validateCreateProject, async (req, res) => {
  try {
    const { name, description, workspaceId, status, priority, startDate, endDate, tags } = req.body

    // Check workspace access
    const workspace = await checkWorkspaceAccess(workspaceId, req.user._id)
    if (!workspace) {
      return errorResponse(res, "Workspace not found or access denied", 404)
    }

    // Check if project name already exists in workspace
    const existingProject = await Project.findOne({
      name,
      workspace: workspaceId,
      isActive: true,
    })

    if (existingProject) {
      return errorResponse(res, "Project with this name already exists in workspace", 400)
    }

    // Validate date range
    if (startDate && endDate && new Date(startDate) > new Date(endDate)) {
      return errorResponse(res, "Start date cannot be after end date", 400)
    }

    // Get default project member role
    const memberRole = await Role.findOne({ name: "Project Member", isSystem: true })
    if (!memberRole) {
      return errorResponse(res, "System roles not initialized", 500)
    }

    // Create project
    const project = new Project({
      name,
      description,
      workspace: workspaceId,
      owner: req.user._id,
      members: [
        {
          user: req.user._id,
          role: memberRole._id,
          joinedAt: new Date(),
        },
      ],
      status: status || "planning",
      priority: priority || "medium",
      startDate: startDate ? new Date(startDate) : null,
      endDate: endDate ? new Date(endDate) : null,
      tags: tags || [],
    })

    await project.save()

    // Populate the created project
    await project.populate("workspace", "name")
    await project.populate("owner", "name email avatar")
    await project.populate("members.user", "name email avatar")
    await project.populate("members.role", "name description")

    return successResponse(res, "Project created successfully", { project }, 201)
  } catch (error) {
    console.error("Create project error:", error)
    return errorResponse(res, "Server error while creating project")
  }
})

// @route   PUT /api/projects/:id
// @desc    Update a project
// @access  Private
router.put("/:id", validateUpdateProject, async (req, res) => {
  try {
    const { name, description, status, priority, startDate, endDate, tags } = req.body

    const project = await checkProjectAccess(req.params.id, req.user._id)
    if (!project) {
      return errorResponse(res, "Project not found or access denied", 404)
    }

    // Check if user is project owner or has admin role in workspace
    const workspace = await Workspace.findById(project.workspace)
    const isOwner = project.owner.toString() === req.user._id.toString()
    const isWorkspaceOwner = workspace.owner.toString() === req.user._id.toString()

    if (!isOwner && !isWorkspaceOwner) {
      return errorResponse(res, "Permission denied. Only project owner or workspace owner can update project", 403)
    }

    // Check if new name conflicts with existing project in workspace
    if (name && name !== project.name) {
      const existingProject = await Project.findOne({
        name,
        workspace: project.workspace,
        isActive: true,
        _id: { $ne: req.params.id },
      })

      if (existingProject) {
        return errorResponse(res, "Project with this name already exists in workspace", 400)
      }
    }

    // Validate date range
    const newStartDate = startDate ? new Date(startDate) : project.startDate
    const newEndDate = endDate ? new Date(endDate) : project.endDate

    if (newStartDate && newEndDate && newStartDate > newEndDate) {
      return errorResponse(res, "Start date cannot be after end date", 400)
    }

    // Update project
    const updatedProject = await Project.findByIdAndUpdate(
      req.params.id,
      {
        ...(name && { name }),
        ...(description !== undefined && { description }),
        ...(status && { status }),
        ...(priority && { priority }),
        ...(startDate !== undefined && { startDate: startDate ? new Date(startDate) : null }),
        ...(endDate !== undefined && { endDate: endDate ? new Date(endDate) : null }),
        ...(tags && { tags }),
      },
      { new: true, runValidators: true },
    )
      .populate("workspace", "name")
      .populate("owner", "name email avatar")
      .populate("members.user", "name email avatar")
      .populate("members.role", "name description")

    return successResponse(res, "Project updated successfully", { project: updatedProject })
  } catch (error) {
    console.error("Update project error:", error)
    return errorResponse(res, "Server error while updating project")
  }
})

// @route   DELETE /api/projects/:id
// @desc    Delete a project (soft delete)
// @access  Private
router.delete("/:id", validateProjectId, async (req, res) => {
  try {
    const project = await checkProjectAccess(req.params.id, req.user._id)
    if (!project) {
      return errorResponse(res, "Project not found or access denied", 404)
    }

    // Check if user is project owner or workspace owner
    const workspace = await Workspace.findById(project.workspace)
    const isOwner = project.owner.toString() === req.user._id.toString()
    const isWorkspaceOwner = workspace.owner.toString() === req.user._id.toString()

    if (!isOwner && !isWorkspaceOwner) {
      return errorResponse(res, "Permission denied. Only project owner or workspace owner can delete project", 403)
    }

    // Soft delete
    project.isActive = false
    await project.save()

    return successResponse(res, "Project deleted successfully")
  } catch (error) {
    console.error("Delete project error:", error)
    return errorResponse(res, "Server error while deleting project")
  }
})

// @route   POST /api/projects/:id/members
// @desc    Add member to project
// @access  Private
router.post("/:id/members", validateAddProjectMember, async (req, res) => {
  try {
    const { userId, roleId } = req.body

    const project = await checkProjectAccess(req.params.id, req.user._id)
    if (!project) {
      return errorResponse(res, "Project not found or access denied", 404)
    }

    // Check if user is project owner or workspace owner
    const workspace = await Workspace.findById(project.workspace)
    const isOwner = project.owner.toString() === req.user._id.toString()
    const isWorkspaceOwner = workspace.owner.toString() === req.user._id.toString()

    if (!isOwner && !isWorkspaceOwner) {
      return errorResponse(res, "Permission denied", 403)
    }

    // Check if user to add is a workspace member
    const isWorkspaceMember = workspace.members.some((member) => member.user.toString() === userId)
    if (!isWorkspaceMember) {
      return errorResponse(res, "User must be a workspace member first", 400)
    }

    // Check if user is already a project member
    const existingMember = project.members.find((member) => member.user.toString() === userId)
    if (existingMember) {
      return errorResponse(res, "User is already a project member", 400)
    }

    // Verify role exists
    const role = await Role.findOne({
      _id: roleId,
      $or: [{ workspace: project.workspace }, { isSystem: true }],
    })

    if (!role) {
      return errorResponse(res, "Invalid role", 400)
    }

    // Add member to project
    project.members.push({
      user: userId,
      role: roleId,
      joinedAt: new Date(),
    })

    await project.save()

    // Populate the new member data
    await project.populate("members.user", "name email avatar")
    await project.populate("members.role", "name description")

    const newMember = project.members[project.members.length - 1]

    return successResponse(res, "Member added to project successfully", { member: newMember }, 201)
  } catch (error) {
    console.error("Add project member error:", error)
    return errorResponse(res, "Server error while adding project member")
  }
})

// @route   PUT /api/projects/:id/members/:memberId/role
// @desc    Update project member role
// @access  Private
router.put("/:id/members/:memberId/role", validateUpdateProjectMemberRole, async (req, res) => {
  try {
    const { roleId } = req.body

    const project = await checkProjectAccess(req.params.id, req.user._id)
    if (!project) {
      return errorResponse(res, "Project not found or access denied", 404)
    }

    // Check permissions
    const workspace = await Workspace.findById(project.workspace)
    const isOwner = project.owner.toString() === req.user._id.toString()
    const isWorkspaceOwner = workspace.owner.toString() === req.user._id.toString()

    if (!isOwner && !isWorkspaceOwner) {
      return errorResponse(res, "Permission denied", 403)
    }

    // Find member
    const memberIndex = project.members.findIndex((member) => member._id.toString() === req.params.memberId)
    if (memberIndex === -1) {
      return errorResponse(res, "Member not found", 404)
    }

    // Verify role exists
    const role = await Role.findOne({
      _id: roleId,
      $or: [{ workspace: project.workspace }, { isSystem: true }],
    })

    if (!role) {
      return errorResponse(res, "Invalid role", 400)
    }

    // Update member role
    project.members[memberIndex].role = roleId
    await project.save()

    // Populate updated data
    await project.populate("members.user", "name email avatar")
    await project.populate("members.role", "name description")

    const updatedMember = project.members[memberIndex]

    return successResponse(res, "Project member role updated successfully", { member: updatedMember })
  } catch (error) {
    console.error("Update project member role error:", error)
    return errorResponse(res, "Server error while updating project member role")
  }
})

// @route   DELETE /api/projects/:id/members/:memberId
// @desc    Remove member from project
// @access  Private
router.delete("/:id/members/:memberId", validateProjectId, async (req, res) => {
  try {
    const project = await checkProjectAccess(req.params.id, req.user._id)
    if (!project) {
      return errorResponse(res, "Project not found or access denied", 404)
    }

    // Check permissions
    const workspace = await Workspace.findById(project.workspace)
    const isOwner = project.owner.toString() === req.user._id.toString()
    const isWorkspaceOwner = workspace.owner.toString() === req.user._id.toString()

    if (!isOwner && !isWorkspaceOwner) {
      return errorResponse(res, "Permission denied", 403)
    }

    // Find member
    const memberIndex = project.members.findIndex((member) => member._id.toString() === req.params.memberId)
    if (memberIndex === -1) {
      return errorResponse(res, "Member not found", 404)
    }

    // Prevent removing project owner
    if (project.members[memberIndex].user.toString() === project.owner.toString()) {
      return errorResponse(res, "Cannot remove project owner", 400)
    }

    // Remove member
    project.members.splice(memberIndex, 1)
    await project.save()

    return successResponse(res, "Member removed from project successfully")
  } catch (error) {
    console.error("Remove project member error:", error)
    return errorResponse(res, "Server error while removing project member")
  }
})

// @route   GET /api/projects/:id/stats
// @desc    Get project statistics
// @access  Private
router.get("/:id/stats", validateProjectId, async (req, res) => {
  try {
    const project = await checkProjectAccess(req.params.id, req.user._id)
    if (!project) {
      return errorResponse(res, "Project not found or access denied", 404)
    }

    // Get task statistics
    const Task = require("../models/Task")
    const taskStats = await Task.aggregate([
      { $match: { project: new mongoose.Types.ObjectId(req.params.id) } },
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
        },
      },
    ])

    const totalTasks = await Task.countDocuments({ project: req.params.id })
    const overdueTasks = await Task.countDocuments({
      project: req.params.id,
      dueDate: { $lt: new Date() },
      status: { $ne: "done" },
    })

    const stats = {
      membersCount: project.members.length,
      totalTasks,
      overdueTasks,
      tasksByStatus: taskStats.reduce((acc, stat) => {
        acc[stat._id] = stat.count
        return acc
      }, {}),
      createdAt: project.createdAt,
      status: project.status,
      priority: project.priority,
    }

    return successResponse(res, "Project statistics retrieved successfully", { stats })
  } catch (error) {
    console.error("Get project stats error:", error)
    return errorResponse(res, "Server error while fetching project statistics")
  }
})

module.exports = router
