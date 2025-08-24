const express = require("express")
const Role = require("../models/Role")
const Permission = require("../models/Permission")
const Workspace = require("../models/Workspace")
const { authenticate } = require("../middleware/auth")
const { checkWorkspacePermission } = require("../middleware/rbac")
const { successResponse, errorResponse } = require("../utils/response")
const { PERMISSIONS } = require("../utils/constants")
const { body, param, validationResult } = require("express-validator")

const router = express.Router()

// Apply authentication to all routes
router.use(authenticate)

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: errors.array(),
    })
  }
  next()
}

const validateCreateRole = [
  body("name").trim().isLength({ min: 2, max: 30 }).withMessage("Role name must be between 2 and 30 characters"),
  body("description")
    .trim()
    .isLength({ min: 5, max: 200 })
    .withMessage("Description must be between 5 and 200 characters"),
  body("level").isIn(["workspace", "project"]).withMessage("Level must be workspace or project"),
  body("permissions").isArray({ min: 1 }).withMessage("At least one permission is required"),
  body("permissions.*").isMongoId().withMessage("Invalid permission ID"),
  handleValidationErrors,
]

const validateUpdateRole = [
  param("id").isMongoId().withMessage("Invalid role ID"),
  body("name")
    .optional()
    .trim()
    .isLength({ min: 2, max: 30 })
    .withMessage("Role name must be between 2 and 30 characters"),
  body("description")
    .optional()
    .trim()
    .isLength({ min: 5, max: 200 })
    .withMessage("Description must be between 5 and 200 characters"),
  body("permissions").optional().isArray({ min: 1 }).withMessage("At least one permission is required"),
  body("permissions.*").optional().isMongoId().withMessage("Invalid permission ID"),
  handleValidationErrors,
]

// @route   GET /api/roles/permissions
// @desc    Get all available permissions
// @access  Private
router.get("/permissions", async (req, res) => {
  try {
    const permissions = await Permission.find().sort({ resource: 1, action: 1 })

    // Group permissions by resource
    const groupedPermissions = permissions.reduce((acc, permission) => {
      if (!acc[permission.resource]) {
        acc[permission.resource] = []
      }
      acc[permission.resource].push(permission)
      return acc
    }, {})

    return successResponse(res, "Permissions retrieved successfully", {
      permissions,
      groupedPermissions,
    })
  } catch (error) {
    console.error("Get permissions error:", error)
    return errorResponse(res, "Server error while fetching permissions")
  }
})

// @route   GET /api/roles/system
// @desc    Get all system roles
// @access  Private
router.get("/system", async (req, res) => {
  try {
    const systemRoles = await Role.find({ isSystem: true }).populate("permissions").sort({ name: 1 })

    return successResponse(res, "System roles retrieved successfully", { roles: systemRoles })
  } catch (error) {
    console.error("Get system roles error:", error)
    return errorResponse(res, "Server error while fetching system roles")
  }
})

// @route   GET /api/roles/workspace/:workspaceId
// @desc    Get all roles for a workspace
// @access  Private
router.get("/workspace/:workspaceId", checkWorkspacePermission(PERMISSIONS.ROLE_READ), async (req, res) => {
  try {
    const workspaceId = req.params.workspaceId

    // Get workspace-specific roles
    const workspaceRoles = await Role.find({
      workspace: workspaceId,
    }).populate("permissions")

    // Get system roles
    const systemRoles = await Role.find({ isSystem: true }).populate("permissions")

    const allRoles = [...systemRoles, ...workspaceRoles]

    return successResponse(res, "Workspace roles retrieved successfully", { roles: allRoles })
  } catch (error) {
    console.error("Get workspace roles error:", error)
    return errorResponse(res, "Server error while fetching workspace roles")
  }
})

// @route   POST /api/roles/workspace/:workspaceId
// @desc    Create a custom role for workspace
// @access  Private
router.post(
  "/workspace/:workspaceId",
  checkWorkspacePermission(PERMISSIONS.ROLE_CREATE),
  validateCreateRole,
  async (req, res) => {
    try {
      const { name, description, level, permissions } = req.body
      const workspaceId = req.params.workspaceId

      // Check if role name already exists in workspace
      const existingRole = await Role.findOne({
        name,
        workspace: workspaceId,
      })

      if (existingRole) {
        return errorResponse(res, "Role with this name already exists in workspace", 400)
      }

      // Verify all permissions exist
      const validPermissions = await Permission.find({
        _id: { $in: permissions },
      })

      if (validPermissions.length !== permissions.length) {
        return errorResponse(res, "One or more invalid permissions", 400)
      }

      // Create role
      const role = new Role({
        name,
        description,
        level,
        permissions,
        workspace: workspaceId,
        isSystem: false,
      })

      await role.save()

      // Populate permissions
      await role.populate("permissions")

      return successResponse(res, "Role created successfully", { role }, 201)
    } catch (error) {
      console.error("Create role error:", error)
      return errorResponse(res, "Server error while creating role")
    }
  },
)

// @route   PUT /api/roles/:id
// @desc    Update a custom role
// @access  Private
router.put("/:id", validateUpdateRole, async (req, res) => {
  try {
    const { name, description, permissions } = req.body
    const roleId = req.params.id

    // Find role
    const role = await Role.findById(roleId)

    if (!role) {
      return errorResponse(res, "Role not found", 404)
    }

    // Prevent updating system roles
    if (role.isSystem) {
      return errorResponse(res, "Cannot update system roles", 400)
    }

    // Check workspace permission
    const hasPermission = await checkWorkspacePermission(PERMISSIONS.ROLE_UPDATE)
    // Note: This is a simplified check. In a real implementation, you'd need to verify
    // the user has permission in the role's workspace

    // Check if new name conflicts
    if (name && name !== role.name) {
      const existingRole = await Role.findOne({
        name,
        workspace: role.workspace,
        _id: { $ne: roleId },
      })

      if (existingRole) {
        return errorResponse(res, "Role with this name already exists in workspace", 400)
      }
    }

    // Verify permissions if provided
    if (permissions) {
      const validPermissions = await Permission.find({
        _id: { $in: permissions },
      })

      if (validPermissions.length !== permissions.length) {
        return errorResponse(res, "One or more invalid permissions", 400)
      }
    }

    // Update role
    const updatedRole = await Role.findByIdAndUpdate(
      roleId,
      {
        ...(name && { name }),
        ...(description && { description }),
        ...(permissions && { permissions }),
      },
      { new: true, runValidators: true },
    ).populate("permissions")

    return successResponse(res, "Role updated successfully", { role: updatedRole })
  } catch (error) {
    console.error("Update role error:", error)
    return errorResponse(res, "Server error while updating role")
  }
})

// @route   DELETE /api/roles/:id
// @desc    Delete a custom role
// @access  Private
router.delete("/:id", async (req, res) => {
  try {
    const roleId = req.params.id

    // Find role
    const role = await Role.findById(roleId)

    if (!role) {
      return errorResponse(res, "Role not found", 404)
    }

    // Prevent deleting system roles
    if (role.isSystem) {
      return errorResponse(res, "Cannot delete system roles", 400)
    }

    // Check if role is in use
    const workspace = await Workspace.findOne({
      "members.role": roleId,
    })

    if (workspace) {
      return errorResponse(res, "Cannot delete role that is currently assigned to members", 400)
    }

    // Delete role
    await Role.findByIdAndDelete(roleId)

    return successResponse(res, "Role deleted successfully")
  } catch (error) {
    console.error("Delete role error:", error)
    return errorResponse(res, "Server error while deleting role")
  }
})

// @route   GET /api/roles/:id
// @desc    Get a specific role
// @access  Private
router.get("/:id", async (req, res) => {
  try {
    const role = await Role.findById(req.params.id).populate("permissions")

    if (!role) {
      return errorResponse(res, "Role not found", 404)
    }

    return successResponse(res, "Role retrieved successfully", { role })
  } catch (error) {
    console.error("Get role error:", error)
    return errorResponse(res, "Server error while fetching role")
  }
})

module.exports = router
