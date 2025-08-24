const express = require("express")
const mongoose = require("mongoose")
const Workspace = require("../models/Workspace")
const User = require("../models/User")
const Role = require("../models/Role")
const { authenticate } = require("../middleware/auth")
const { successResponse, errorResponse, paginatedResponse } = require("../utils/response")
const {
  validateCreateWorkspace,
  validateUpdateWorkspace,
  validateWorkspaceId,
  validatePagination,
} = require("../middleware/workspaceValidation")

const router = express.Router()

// Apply authentication to all routes
router.use(authenticate)

// @route   GET /api/workspaces
// @desc    Get all workspaces for the authenticated user
// @access  Private
router.get("/", validatePagination, async (req, res) => {
  try {
    const page = Number.parseInt(req.query.page) || 1
    const limit = Number.parseInt(req.query.limit) || 10
    const search = req.query.search || ""
    const skip = (page - 1) * limit

    // Build search query
    const searchQuery = {
      $or: [{ owner: req.user._id }, { "members.user": req.user._id }],
      isActive: true,
    }

    if (search) {
      searchQuery.$and = [
        {
          $or: [{ name: { $regex: search, $options: "i" } }, { description: { $regex: search, $options: "i" } }],
        },
      ]
    }

    const workspaces = await Workspace.find(searchQuery)
      .populate("owner", "name email avatar")
      .populate("members.user", "name email avatar")
      .populate("members.role", "name description")
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)

    const total = await Workspace.countDocuments(searchQuery)

    const pagination = {
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      totalItems: total,
      itemsPerPage: limit,
      hasNextPage: page < Math.ceil(total / limit),
      hasPrevPage: page > 1,
    }

    return paginatedResponse(res, "Workspaces retrieved successfully", workspaces, pagination)
  } catch (error) {
    console.error("Get workspaces error:", error)
    return errorResponse(res, "Server error while fetching workspaces")
  }
})

// @route   GET /api/workspaces/:id
// @desc    Get a specific workspace
// @access  Private
router.get("/:id", validateWorkspaceId, async (req, res) => {
  try {
    const workspace = await Workspace.findOne({
      _id: req.params.id,
      $or: [{ owner: req.user._id }, { "members.user": req.user._id }],
      isActive: true,
    })
      .populate("owner", "name email avatar")
      .populate("members.user", "name email avatar")
      .populate("members.role", "name description permissions")
      .populate("members.invitedBy", "name email")

    if (!workspace) {
      return errorResponse(res, "Workspace not found or access denied", 404)
    }

    return successResponse(res, "Workspace retrieved successfully", { workspace })
  } catch (error) {
    console.error("Get workspace error:", error)
    return errorResponse(res, "Server error while fetching workspace")
  }
})

// @route   POST /api/workspaces
// @desc    Create a new workspace
// @access  Private
router.post("/", validateCreateWorkspace, async (req, res) => {
  try {
    const { name, description, settings } = req.body

    // Check if workspace name already exists for this user
    const existingWorkspace = await Workspace.findOne({
      name,
      owner: req.user._id,
      isActive: true,
    })

    if (existingWorkspace) {
      return errorResponse(res, "Workspace with this name already exists", 400)
    }

    // Get default owner role (we'll create this in the RBAC task)
    const ownerRole = await Role.findOne({ name: "Owner", isSystem: true })
    if (!ownerRole) {
      return errorResponse(res, "System roles not initialized", 500)
    }

    // Create workspace
    const workspace = new Workspace({
      name,
      description,
      owner: req.user._id,
      members: [
        {
          user: req.user._id,
          role: ownerRole._id,
          joinedAt: new Date(),
        },
      ],
      settings: {
        isPublic: settings?.isPublic || false,
        allowMemberInvites: settings?.allowMemberInvites || true,
      },
    })

    await workspace.save()

    // Populate the created workspace
    await workspace.populate("owner", "name email avatar")
    await workspace.populate("members.user", "name email avatar")
    await workspace.populate("members.role", "name description")

    return successResponse(res, "Workspace created successfully", { workspace }, 201)
  } catch (error) {
    console.error("Create workspace error:", error)
    return errorResponse(res, "Server error while creating workspace")
  }
})

// @route   PUT /api/workspaces/:id
// @desc    Update a workspace
// @access  Private
router.put("/:id", validateUpdateWorkspace, async (req, res) => {
  try {
    const { name, description, settings } = req.body

    // Find workspace and check ownership
    const workspace = await Workspace.findOne({
      _id: req.params.id,
      owner: req.user._id,
      isActive: true,
    })

    if (!workspace) {
      return errorResponse(res, "Workspace not found or access denied", 404)
    }

    // Check if new name conflicts with existing workspace
    if (name && name !== workspace.name) {
      const existingWorkspace = await Workspace.findOne({
        name,
        owner: req.user._id,
        isActive: true,
        _id: { $ne: req.params.id },
      })

      if (existingWorkspace) {
        return errorResponse(res, "Workspace with this name already exists", 400)
      }
    }

    // Update workspace
    const updatedWorkspace = await Workspace.findByIdAndUpdate(
      req.params.id,
      {
        ...(name && { name }),
        ...(description !== undefined && { description }),
        ...(settings && { settings: { ...workspace.settings, ...settings } }),
      },
      { new: true, runValidators: true },
    )
      .populate("owner", "name email avatar")
      .populate("members.user", "name email avatar")
      .populate("members.role", "name description")

    return successResponse(res, "Workspace updated successfully", { workspace: updatedWorkspace })
  } catch (error) {
    console.error("Update workspace error:", error)
    return errorResponse(res, "Server error while updating workspace")
  }
})

// @route   DELETE /api/workspaces/:id
// @desc    Delete a workspace (soft delete)
// @access  Private
router.delete("/:id", validateWorkspaceId, async (req, res) => {
  try {
    // Find workspace and check ownership
    const workspace = await Workspace.findOne({
      _id: req.params.id,
      owner: req.user._id,
      isActive: true,
    })

    if (!workspace) {
      return errorResponse(res, "Workspace not found or access denied", 404)
    }

    // Soft delete
    workspace.isActive = false
    await workspace.save()

    return successResponse(res, "Workspace deleted successfully")
  } catch (error) {
    console.error("Delete workspace error:", error)
    return errorResponse(res, "Server error while deleting workspace")
  }
})

// @route   GET /api/workspaces/:id/stats
// @desc    Get workspace statistics
// @access  Private
router.get("/:id/stats", validateWorkspaceId, async (req, res) => {
  try {
    const workspace = await Workspace.findOne({
      _id: req.params.id,
      $or: [{ owner: req.user._id }, { "members.user": req.user._id }],
      isActive: true,
    })

    if (!workspace) {
      return errorResponse(res, "Workspace not found or access denied", 404)
    }

    // Get projects count
    const Project = require("../models/Project")
    const projectsCount = await Project.countDocuments({
      workspace: req.params.id,
      isActive: true,
    })

    // Get tasks count
    const Task = require("../models/Task")
    const tasksCount = await Task.countDocuments({
      project: {
        $in: await Project.find({ workspace: req.params.id, isActive: true }).distinct("_id"),
      },
    })

    const stats = {
      membersCount: workspace.members.length,
      projectsCount,
      tasksCount,
      createdAt: workspace.createdAt,
    }

    return successResponse(res, "Workspace statistics retrieved successfully", { stats })
  } catch (error) {
    console.error("Get workspace stats error:", error)
    return errorResponse(res, "Server error while fetching workspace statistics")
  }
})

module.exports = router


